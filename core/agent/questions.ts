import { createLogger } from '@orbis/shared'

const logger = createLogger('agent:questions')

const DEFAULT_TIMEOUT = 10 * 60 * 1000   // 10 minutos

interface Pending {
  resolve: (answers: Record<string, string[]>) => void
  reject:  (err: Error) => void
  timer:   ReturnType<typeof setTimeout>
}

const pending = new Map<string, Pending>()

/**
 * Bloquea la ejecución del agente hasta que el usuario envíe sus respuestas
 * o se supere el tiempo límite.
 */
export function waitForAnswers(
  sessionId: string,
  timeoutMs: number = DEFAULT_TIMEOUT,
): Promise<Record<string, string[]>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(sessionId)
      logger.warn(`Timeout esperando respuestas para sesión ${sessionId}`)
      reject(new Error('Timeout: el usuario no respondió a tiempo.'))
    }, timeoutMs)

    pending.set(sessionId, { resolve, reject, timer })
    logger.info(`Esperando respuestas del usuario para sesión ${sessionId}`)
  })
}

/**
 * Llamado desde el endpoint HTTP cuando el usuario envía sus respuestas.
 * Returns true si había una sesión esperando, false si no.
 */
export function resolveAnswers(
  sessionId: string,
  answers: Record<string, string[]>,
): boolean {
  const p = pending.get(sessionId)
  if (!p) return false

  clearTimeout(p.timer)
  pending.delete(sessionId)
  p.resolve(answers)
  logger.info(`Respuestas recibidas para sesión ${sessionId}`)
  return true
}

export function hasPending(sessionId: string): boolean {
  return pending.has(sessionId)
}
