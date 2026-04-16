import { exec } from 'node:child_process'
import { homedir } from 'node:os'
import { createLogger } from '@orbis/shared'
import type { ToolResult } from '../../types'

const logger      = createLogger('tools:bash')
const HOME        = homedir()
const DEFAULT_TIMEOUT = 30_000
const MAX_TIMEOUT     = 120_000
const MAX_OUTPUT      = 20_000   // chars — para no saturar el contexto

export async function handleBash(args: Record<string, unknown>): Promise<ToolResult> {
  const command = String(args.command ?? '').trim()
  if (!command) return { ok: false, error: 'command es requerido.' }

  const cwd     = String(args._cwd ?? HOME)
  const timeout = typeof args.timeout === 'number'
    ? Math.min(MAX_TIMEOUT, Math.max(1000, args.timeout))
    : DEFAULT_TIMEOUT

  logger.info(`bash: ${command.slice(0, 120)} (cwd: ${cwd})`)

  return new Promise<ToolResult>(resolve => {
    const child = exec(
      command,
      { cwd, timeout, maxBuffer: 10 * 1024 * 1024, shell: '/bin/bash' },
      (error, stdout, stderr) => {
        const outTrunc = truncate(stdout, MAX_OUTPUT)
        const errTrunc = truncate(stderr, MAX_OUTPUT / 2)
        const exitCode = error?.code ?? (error ? 1 : 0)
        const timedOut = (error as any)?.killed === true || (error as any)?.signal === 'SIGTERM'

        if (timedOut) {
          logger.warn(`bash: timeout (${timeout}ms) — ${command.slice(0, 80)}`)
          resolve({
            ok: false,
            error: `Timeout: el comando superó ${timeout}ms.\nSalida parcial:\n${outTrunc}`,
          })
          return
        }

        logger.info(`bash: exit ${exitCode}`)
        resolve({
          ok: exitCode === 0,
          output: {
            exitCode,
            stdout:    outTrunc || null,
            stderr:    errTrunc || null,
            truncated: stdout.length > MAX_OUTPUT || stderr.length > MAX_OUTPUT / 2,
          },
          ...(exitCode !== 0 ? {
            error: `El comando terminó con código ${exitCode}.${errTrunc ? `\n${errTrunc}` : ''}`,
          } : {}),
        })
      },
    )

    // Si el proceso no se pudo iniciar
    child.on('error', err => {
      logger.error(`bash spawn error: ${err.message}`)
      resolve({ ok: false, error: err.message })
    })
  })
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s
  const half = Math.floor(max / 2)
  return `${s.slice(0, half)}\n... [salida truncada: ${s.length} chars] ...\n${s.slice(-half)}`
}
