import { readdir, readFile, stat } from 'node:fs/promises'
import { resolve, relative, join } from 'node:path'
import { homedir } from 'node:os'
import { createLogger } from '@orbis/shared'
import type { ToolResult } from '../../types'

const logger = createLogger('tools:search')
const HOME   = homedir()

// ── Glob ──────────────────────────────────────────────────────────────────────

/**
 * Convierte un patrón glob a una RegExp.
 * Soporta: * (segmento), ** (recursivo), ? (carácter), {a,b} (alternativas), [abc] (rangos).
 */
function globToRegex(pattern: string): RegExp {
  let src = ''
  let i   = 0

  while (i < pattern.length) {
    const ch = pattern[i]!

    if (ch === '\\') {
      src += '\\' + (pattern[i + 1] ?? '')
      i += 2
      continue
    }

    if (ch === '*' && pattern[i + 1] === '*') {
      // ** — cualquier ruta (incluye separadores)
      src += '.*'
      i += 2
      if (pattern[i] === '/') i++ // consumir / siguiente si existe
      continue
    }

    if (ch === '*') {
      src += '[^/]*'
      i++
      continue
    }

    if (ch === '?') {
      src += '[^/]'
      i++
      continue
    }

    if (ch === '{') {
      const close = pattern.indexOf('}', i)
      if (close !== -1) {
        const alts = pattern.slice(i + 1, close).split(',').map(escapeRegex)
        src += `(?:${alts.join('|')})`
        i = close + 1
        continue
      }
    }

    if (ch === '[') {
      const close = pattern.indexOf(']', i)
      if (close !== -1) {
        src += pattern.slice(i, close + 1)
        i = close + 1
        continue
      }
    }

    src += escapeRegex(ch)
    i++
  }

  return new RegExp(`^${src}$`)
}

function escapeRegex(s: string): string {
  return s.replace(/[.+^${}()|[\]\\]/g, '\\$&')
}

async function walkDir(dir: string, results: string[], re: RegExp, base: string, limit: number): Promise<void> {
  if (results.length >= limit) return

  let entries: string[]
  try {
    entries = await readdir(dir)
  } catch {
    return
  }

  for (const entry of entries) {
    if (results.length >= limit) break
    if (entry.startsWith('.') && entry !== '.env') continue  // saltar ocultos excepto .env

    const full    = join(dir, entry)
    const relPath = relative(base, full)

    let isDir = false
    try {
      isDir = (await stat(full)).isDirectory()
    } catch {
      continue
    }

    if (isDir) {
      // Saltar directorios ruidosos
      if (['node_modules', '.git', 'dist', '.next', 'build', '__pycache__'].includes(entry)) continue
      await walkDir(full, results, re, base, limit)
    } else if (re.test(relPath)) {
      results.push(relPath)
    }
  }
}

export async function handleGlob(args: Record<string, unknown>): Promise<ToolResult> {
  const pattern = String(args.pattern ?? '').trim()
  if (!pattern) return { ok: false, error: 'pattern es requerido.' }

  const base  = String(args._cwd ?? HOME)
  const cwd   = resolve(base, String(args.cwd ?? '.'))
  const limit = typeof args.limit === 'number' ? Math.min(500, Math.max(1, args.limit)) : 100

  if (!cwd.startsWith(HOME)) {
    return { ok: false, error: `Acceso denegado: la ruta debe estar dentro de ${HOME}` }
  }

  let statResult
  try {
    statResult = await stat(cwd)
  } catch {
    return { ok: false, error: `Directorio no encontrado: ${cwd}` }
  }
  if (!statResult.isDirectory()) return { ok: false, error: `La ruta no es un directorio: ${cwd}` }

  const re      = globToRegex(pattern)
  const matches: string[] = []

  await walkDir(cwd, matches, re, cwd, limit)

  logger.info(`glob "${pattern}" en ${cwd}: ${matches.length} resultados`)

  return {
    ok: true,
    output: {
      pattern,
      cwd,
      count:     matches.length,
      truncated: matches.length >= limit,
      files:     matches,
    },
  }
}

// ── Grep ──────────────────────────────────────────────────────────────────────

interface GrepMatch {
  file:    string
  line:    number
  content: string
  context?: { before: string[]; after: string[] }
}

async function grepFile(
  filePath:  string,
  relPath:   string,
  re:        RegExp,
  ctx:       number,
  matches:   GrepMatch[],
  limit:     number,
): Promise<void> {
  if (matches.length >= limit) return

  let content: string
  try {
    content = await readFile(filePath, 'utf-8')
  } catch {
    return
  }

  // Saltar archivos binarios (heurística: NUL byte en los primeros 512 bytes)
  if (content.slice(0, 512).includes('\0')) return

  const lines = content.split('\n')

  for (let i = 0; i < lines.length; i++) {
    if (matches.length >= limit) break
    if (!re.test(lines[i]!)) continue

    const match: GrepMatch = { file: relPath, line: i + 1, content: lines[i]! }

    if (ctx > 0) {
      match.context = {
        before: lines.slice(Math.max(0, i - ctx), i),
        after:  lines.slice(i + 1, Math.min(lines.length, i + 1 + ctx)),
      }
    }

    matches.push(match)
  }
}

async function walkForGrep(
  dir:     string,
  base:    string,
  fileRe:  RegExp | null,
  textRe:  RegExp,
  ctx:     number,
  matches: GrepMatch[],
  limit:   number,
): Promise<void> {
  if (matches.length >= limit) return

  let entries: string[]
  try {
    entries = await readdir(dir)
  } catch {
    return
  }

  for (const entry of entries) {
    if (matches.length >= limit) break
    if (entry.startsWith('.') && entry !== '.env') continue

    const full    = join(dir, entry)
    const relPath = relative(base, full)

    let isDir = false
    try {
      isDir = (await stat(full)).isDirectory()
    } catch {
      continue
    }

    if (isDir) {
      if (['node_modules', '.git', 'dist', '.next', 'build', '__pycache__'].includes(entry)) continue
      await walkForGrep(full, base, fileRe, textRe, ctx, matches, limit)
    } else {
      if (fileRe && !fileRe.test(relPath)) continue
      await grepFile(full, relPath, textRe, ctx, matches, limit)
    }
  }
}

export async function handleGrep(args: Record<string, unknown>): Promise<ToolResult> {
  const pattern         = String(args.pattern ?? '').trim()
  if (!pattern) return { ok: false, error: 'pattern es requerido.' }

  const rawPath         = String(args.path ?? '.').trim()
  const globFilter      = args.glob ? String(args.glob).trim() : null
  const caseInsensitive = String(args.case_insensitive ?? 'false') === 'true'
  const ctxLines        = typeof args.context_lines === 'number' ? Math.min(5, Math.max(0, Math.floor(args.context_lines))) : 0
  const limit           = typeof args.limit  === 'number' ? Math.min(200, Math.max(1, args.limit)) : 50

  // Compilar regex de texto
  let textRe: RegExp
  try {
    textRe = new RegExp(pattern, caseInsensitive ? 'i' : '')
  } catch (e: any) {
    return { ok: false, error: `Patrón regex inválido: ${e.message}` }
  }

  const base = String(args._cwd ?? HOME)
  const targetPath = resolve(base, rawPath)

  if (!targetPath.startsWith(HOME)) {
    return { ok: false, error: `Acceso denegado: la ruta debe estar dentro de ${HOME}` }
  }

  // Compilar filtro de archivos
  const fileRe = globFilter ? globToRegex(globFilter) : null

  const matches: GrepMatch[] = []

  let isDir = false
  try {
    isDir = (await stat(targetPath)).isDirectory()
  } catch {
    return { ok: false, error: `Ruta no encontrada: ${targetPath}` }
  }

  if (isDir) {
    await walkForGrep(targetPath, targetPath, fileRe, textRe, ctxLines, matches, limit)
  } else {
    const relPath = relative(base, targetPath)
    await grepFile(targetPath, relPath, textRe, ctxLines, matches, limit)
  }

  logger.info(`grep "${pattern}" en ${targetPath}: ${matches.length} coincidencias`)

  // Formatear salida legible para el modelo
  const formatted = matches.map(m => {
    const prefix = `${m.file}:${m.line}`
    if (m.context) {
      const before = m.context.before.map((l, i) => `  ${m.line - m.context!.before.length + i}\t${l}`).join('\n')
      const after  = m.context.after.map((l, i)  => `  ${m.line + 1 + i}\t${l}`).join('\n')
      const match  = `> ${m.line}\t${m.content}`
      return [prefix, before, match, after].filter(Boolean).join('\n')
    }
    return `${prefix}\t${m.content}`
  }).join('\n')

  return {
    ok: true,
    output: {
      pattern,
      count:     matches.length,
      truncated: matches.length >= limit,
      matches:   formatted || '(sin coincidencias)',
    },
  }
}
