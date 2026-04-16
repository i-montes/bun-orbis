import { readdir, readFile, stat } from 'node:fs/promises'
import { resolve, relative, join } from 'node:path'
import { homedir } from 'node:os'
import { createLogger } from '@orbis/shared'
import type { ToolResult } from '../../types'
import { runDiagnostics } from './diagnostics'

const logger = createLogger('tools:lsp')
const HOME   = homedir()

// ── lsp ───────────────────────────────────────────────────────────────────────

export async function handleLsp(args: Record<string, unknown>): Promise<ToolResult> {
  const action = String(args.action ?? '').toLowerCase()

  switch (action) {
    case 'diagnostics': {
      const rawPath = String(args.path ?? '').trim()
      if (!rawPath) return { ok: false, error: 'path es requerido para la acción "diagnostics".' }

      const base     = String(args._cwd ?? HOME)
      const filePath = resolve(base, rawPath)
      if (!filePath.startsWith(HOME)) {
        return { ok: false, error: `Acceso denegado: la ruta debe estar dentro de ${HOME}` }
      }

      const result = await runDiagnostics(filePath)
      return { ok: true, output: result }
    }

    case 'references': {
      const symbol = String(args.symbol ?? '').trim()
      if (!symbol) return { ok: false, error: 'symbol es requerido para la acción "references".' }

      const rawPath    = String(args.path ?? '.').trim()
      const globFilter = args.glob ? String(args.glob).trim() : '**/*.{ts,tsx}'
      const base       = String(args._cwd ?? HOME)
      const searchRoot = resolve(base, rawPath)

      if (!searchRoot.startsWith(HOME)) {
        return { ok: false, error: `Acceso denegado: la ruta debe estar dentro de ${HOME}` }
      }

      const matches = await findReferences(symbol, searchRoot, globFilter)
      logger.info(`lsp references "${symbol}": ${matches.length} usos`)

      return {
        ok: true,
        output: {
          symbol,
          count:   matches.length,
          results: matches.join('\n') || '(sin referencias)',
        },
      }
    }

    default:
      return { ok: false, error: `Acción desconocida: "${action}". Opciones: diagnostics, references.` }
  }
}

// ── References (grep con word-boundary) ──────────────────────────────────────

interface RefMatch {
  file: string
  line: number
  content: string
}

async function findReferences(symbol: string, root: string, globFilter: string): Promise<string[]> {
  // Construye un regex que detecta el símbolo como identificador completo
  // (no como parte de otro identificador)
  const escaped = symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re      = new RegExp(`(?<![\\w$])${escaped}(?![\\w$])`)
  const fileRe  = globToRegex(globFilter)

  const matches: RefMatch[] = []
  await walkRefs(root, root, fileRe, re, matches, 100)

  return matches.map(m => `${m.file}:${m.line}\t${m.content.trim()}`)
}

async function walkRefs(
  dir:     string,
  base:    string,
  fileRe:  RegExp,
  textRe:  RegExp,
  out:     RefMatch[],
  limit:   number,
): Promise<void> {
  if (out.length >= limit) return

  let entries: string[]
  try { entries = await readdir(dir) } catch { return }

  for (const entry of entries) {
    if (out.length >= limit) break
    if (entry.startsWith('.')) continue

    const full    = join(dir, entry)
    const relPath = relative(base, full)

    let isDir = false
    try { isDir = (await stat(full)).isDirectory() } catch { continue }

    if (isDir) {
      if (['node_modules', '.git', 'dist', '.next', 'build'].includes(entry)) continue
      await walkRefs(full, base, fileRe, textRe, out, limit)
    } else if (fileRe.test(relPath)) {
      let content: string
      try { content = await readFile(full, 'utf-8') } catch { continue }
      if (content.slice(0, 512).includes('\0')) continue

      const lines = content.split('\n')
      for (let i = 0; i < lines.length && out.length < limit; i++) {
        if (textRe.test(lines[i]!)) {
          out.push({ file: relPath, line: i + 1, content: lines[i]! })
        }
      }
    }
  }
}

// Glob → RegExp (igual que en search/handlers.ts)
function globToRegex(pattern: string): RegExp {
  let src = ''
  let i   = 0
  while (i < pattern.length) {
    const ch = pattern[i]!
    if (ch === '*' && pattern[i + 1] === '*') {
      src += '.*'; i += 2
      if (pattern[i] === '/') i++
      continue
    }
    if (ch === '*') { src += '[^/]*'; i++; continue }
    if (ch === '?') { src += '[^/]';  i++; continue }
    if (ch === '{') {
      const close = pattern.indexOf('}', i)
      if (close !== -1) {
        src += `(?:${pattern.slice(i + 1, close).split(',').map(s => s.replace(/[.+^${}()|[\]\\]/g, '\\$&')).join('|')})`
        i = close + 1; continue
      }
    }
    src += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&')
    i++
  }
  return new RegExp(`^${src}$`)
}
