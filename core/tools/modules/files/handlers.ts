import { readFile, writeFile, mkdir, access } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { homedir } from 'node:os'
import { createLogger } from '@orbis/shared'
import type { ToolResult } from '../../types'
import { runDiagnostics } from '../lsp/diagnostics'

const logger = createLogger('tools:files')

const DEFAULT_LIMIT  = 200
const MAX_LIMIT      = 2000
const HOME           = homedir()

// ── Helpers ───────────────────────────────────────────────────────────────────

function resolvePath(raw: string, base: string = HOME): { path: string; error?: string } {
  const resolved = resolve(base, raw)
  if (!resolved.startsWith(HOME)) {
    return { path: resolved, error: `Acceso denegado: la ruta debe estar dentro de ${HOME}` }
  }
  return { path: resolved }
}

function addLineNumbers(lines: string[], startLine: number): string {
  return lines
    .map((line, i) => `${String(startLine + i + 1).padStart(4, ' ')}\t${line}`)
    .join('\n')
}

// ── read_file ─────────────────────────────────────────────────────────────────

export async function handleReadFile(args: Record<string, unknown>): Promise<ToolResult> {
  const rawPath = String(args.path ?? '').trim()
  if (!rawPath) return { ok: false, error: 'path es requerido.' }

  const offset = typeof args.offset === 'number' ? Math.max(0, Math.floor(args.offset)) : 0
  const limit  = typeof args.limit  === 'number'
    ? Math.min(MAX_LIMIT, Math.max(1, Math.floor(args.limit)))
    : DEFAULT_LIMIT

  const base = String(args._cwd ?? HOME)
  const { path: filePath, error: pathError } = resolvePath(rawPath, base)
  if (pathError) return { ok: false, error: pathError }

  try {
    const raw   = await readFile(filePath, 'utf-8')
    const lines = raw.split('\n')
    const total = lines.length

    const slice     = lines.slice(offset, offset + limit)
    const content   = addLineNumbers(slice, offset)
    const truncated = offset + limit < total

    logger.info(`read_file: ${filePath} (líneas ${offset + 1}–${offset + slice.length} de ${total})`)

    return {
      ok: true,
      output: {
        path:      filePath,
        content,
        totalLines: total,
        shownLines: slice.length,
        offset,
        truncated,
        ...(truncated ? { hint: `Archivo truncado. Usa offset:${offset + limit} para continuar.` } : {}),
      },
    }
  } catch (err: any) {
    if (err.code === 'ENOENT') return { ok: false, error: `Archivo no encontrado: ${filePath}` }
    if (err.code === 'EISDIR') return { ok: false, error: `La ruta es un directorio, no un archivo: ${filePath}` }
    logger.error(`read_file error: ${err.message}`)
    return { ok: false, error: err.message }
  }
}

// ── edit_file ─────────────────────────────────────────────────────────────────

export async function handleEditFile(args: Record<string, unknown>): Promise<ToolResult> {
  const rawPath   = String(args.path       ?? '').trim()
  const oldString = String(args.old_string ?? '')
  const newString = String(args.new_string ?? '')

  if (!rawPath) return { ok: false, error: 'path es requerido.' }

  const base = String(args._cwd ?? HOME)
  const { path: filePath, error: pathError } = resolvePath(rawPath, base)
  if (pathError) return { ok: false, error: pathError }

  // ── Crear archivo nuevo ───────────────────────────────────────────────────
  if (oldString === '') {
    try {
      await mkdir(dirname(filePath), { recursive: true })
      await writeFile(filePath, newString, 'utf-8')
      logger.info(`edit_file: archivo creado → ${filePath}`)
      const lsp = await runDiagnostics(filePath)
      return { ok: true, output: { path: filePath, created: true, linesWritten: newString.split('\n').length, lsp } }
    } catch (err: any) {
      logger.error(`edit_file (create) error: ${err.message}`)
      return { ok: false, error: err.message }
    }
  }

  // ── Editar archivo existente ──────────────────────────────────────────────
  let original: string
  try {
    original = await readFile(filePath, 'utf-8')
  } catch (err: any) {
    if (err.code === 'ENOENT') return { ok: false, error: `Archivo no encontrado: ${filePath}` }
    return { ok: false, error: err.message }
  }

  const occurrences = original.split(oldString).length - 1

  if (occurrences === 0) {
    return {
      ok: false,
      error:
        `old_string no encontrado en el archivo.\n` +
        `Asegúrate de que el texto sea exacto (respeta espacios, indentación y saltos de línea). ` +
        `Usa read_file para verificar el contenido actual antes de editar.`,
    }
  }

  if (occurrences > 1) {
    return {
      ok: false,
      error:
        `old_string aparece ${occurrences} veces en el archivo. ` +
        `Añade más contexto (líneas vecinas) para que sea único.`,
    }
  }

  const updated = original.replace(oldString, newString)

  try {
    await writeFile(filePath, updated, 'utf-8')
    logger.info(`edit_file: ${filePath} modificado`)
    const lsp = await runDiagnostics(filePath)
    return {
      ok: true,
      output: {
        path:    filePath,
        created: false,
        removed: newString === '',
        lsp,
      },
    }
  } catch (err: any) {
    logger.error(`edit_file (write) error: ${err.message}`)
    return { ok: false, error: err.message }
  }
}

// ── write_file ────────────────────────────────────────────────────────────────

export async function handleWriteFile(args: Record<string, unknown>): Promise<ToolResult> {
  const rawPath  = String(args.path    ?? '').trim()
  const content  = String(args.content ?? '')
  const kind     = String(args.type    ?? 'file').toLowerCase()

  if (!rawPath) return { ok: false, error: 'path es requerido.' }
  if (kind !== 'file' && kind !== 'directory') {
    return { ok: false, error: 'type debe ser "file" o "directory".' }
  }

  const base = String(args._cwd ?? HOME)
  const { path: target, error: pathError } = resolvePath(rawPath, base)
  if (pathError) return { ok: false, error: pathError }

  // ── Directorio ────────────────────────────────────────────────────────────
  if (kind === 'directory') {
    try {
      await mkdir(target, { recursive: true })
      logger.info(`write_file: directorio creado → ${target}`)
      return { ok: true, output: { path: target, type: 'directory' } }
    } catch (err: any) {
      logger.error(`write_file (mkdir) error: ${err.message}`)
      return { ok: false, error: err.message }
    }
  }

  // ── Archivo ───────────────────────────────────────────────────────────────
  let overwritten = false
  try { await access(target); overwritten = true } catch { /* no existe */ }

  try {
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, content, 'utf-8')
    logger.info(`write_file: ${overwritten ? 'sobrescrito' : 'creado'} → ${target}`)

    const lsp = await runDiagnostics(target)
    return {
      ok: true,
      output: {
        path:        target,
        type:        'file',
        overwritten,
        linesWritten: content.split('\n').length,
        lsp,
      },
    }
  } catch (err: any) {
    logger.error(`write_file error: ${err.message}`)
    return { ok: false, error: err.message }
  }
}
