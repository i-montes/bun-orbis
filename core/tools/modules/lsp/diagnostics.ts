import { exec } from 'node:child_process'
import { stat } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { homedir } from 'node:os'
import { promisify } from 'node:util'
import { createLogger } from '@orbis/shared'

const execAsync = promisify(exec)
const logger    = createLogger('tools:lsp')
const HOME      = homedir()

// ── Tipos ──────────────────────────────────────────────────────────────────────

export interface Diagnostic {
  file:     string
  line:     number
  col:      number
  severity: 'error' | 'warning'
  code:     string
  message:  string
}

export interface DiagnosticsResult {
  clean:        boolean
  errorCount:   number
  warningCount: number
  errors:       string[]   // formatted lines
  warnings:     string[]
  skipped?:     boolean
  skipReason?:  string
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const TS_EXTS = new Set(['ts', 'tsx', 'mts', 'cts'])

function fileExt(path: string): string {
  return path.split('.').pop()?.toLowerCase() ?? ''
}

async function findUp(startDir: string, filename: string): Promise<string | null> {
  let dir = startDir
  while (dir.startsWith(HOME)) {
    const candidate = join(dir, filename)
    try {
      await stat(candidate)
      return candidate
    } catch { /* not found here */ }
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return null
}

function parseTscOutput(output: string, projectRoot: string): Diagnostic[] {
  const result: Diagnostic[] = []

  for (const line of output.split('\n')) {
    // Format: /abs/path/file.ts(10,5): error TS2322: message
    const m = line.match(/^(.+?)\((\d+),(\d+)\):\s+(error|warning)\s+(TS\d+):\s+(.+)$/)
    if (!m) continue
    result.push({
      file:     relative(projectRoot, m[1]!.trim()),
      line:     parseInt(m[2]!),
      col:      parseInt(m[3]!),
      severity: m[4] as 'error' | 'warning',
      code:     m[5]!,
      message:  m[6]!.trim(),
    })
  }

  return result
}

function formatDiag(d: Diagnostic): string {
  return `${d.file}:${d.line}:${d.col}  [${d.code}]  ${d.message}`
}

// ── Función principal exportada ───────────────────────────────────────────────

export async function runDiagnostics(filePath: string): Promise<DiagnosticsResult> {
  const ext = fileExt(filePath)

  if (!TS_EXTS.has(ext)) {
    return { clean: true, errorCount: 0, warningCount: 0, errors: [], warnings: [], skipped: true, skipReason: `No hay LSP para archivos .${ext}` }
  }

  const tsconfig = await findUp(dirname(filePath), 'tsconfig.json')

  let cwd: string
  let cmd: string

  if (tsconfig) {
    cwd = dirname(tsconfig)
    cmd = `tsc --noEmit -p "${tsconfig}" 2>&1 || true`
  } else {
    cwd = dirname(filePath)
    cmd = `tsc --noEmit "${filePath}" 2>&1 || true`
  }

  try {
    const { stdout } = await execAsync(cmd, { cwd, timeout: 30_000 })
    const all = parseTscOutput(stdout, cwd)

    if (all.length === 0) {
      return { clean: true, errorCount: 0, warningCount: 0, errors: [], warnings: [] }
    }

    // Errores del archivo editado primero, luego el resto
    const relEdited = relative(cwd, filePath)
    const inFile  = all.filter(d => d.file === relEdited)
    const others  = all.filter(d => d.file !== relEdited).slice(0, 10)  // máx 10 externos
    const sorted  = [...inFile, ...others].slice(0, 30)                 // tope global

    const errors   = sorted.filter(d => d.severity === 'error')
    const warnings = sorted.filter(d => d.severity === 'warning')

    logger.info(`lsp diagnostics: ${errors.length} errores, ${warnings.length} avisos en ${filePath}`)

    return {
      clean:        false,
      errorCount:   errors.length,
      warningCount: warnings.length,
      errors:       errors.map(formatDiag),
      warnings:     warnings.map(formatDiag),
    }
  } catch (err: any) {
    logger.warn(`tsc falló inesperadamente: ${err.message}`)
    return { clean: true, errorCount: 0, warningCount: 0, errors: [], warnings: [], skipped: true, skipReason: `Error al ejecutar tsc: ${err.message}` }
  }
}
