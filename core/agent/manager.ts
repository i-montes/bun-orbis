import { createLogger } from '@orbis/shared'
import { AgentSession, DEFAULT_INACTIVITY } from './session'
import { memor } from '../tools/index'
import type { AgentSessionConfig } from './types'

const logger = createLogger('agent:manager')

const CLEANUP_INTERVAL = 10 * 60 * 1000  // cada 10 minutos

// ── AgentManager ──────────────────────────────────────────────────────────────

/**
 * Singleton que gestiona el ciclo de vida de las sesiones de agente.
 *
 * - Crea sesiones on-demand por sessionId.
 * - Limpia sesiones inactivas cada 10 minutos.
 * - Expone `handle()` como punto de entrada desde el HTTP handler.
 */
class AgentManager {
  private sessions = new Map<string, AgentSession>()
  private cleanupTimer: ReturnType<typeof setInterval> | null = null

  start(): void {
    if (this.cleanupTimer) return
    this.cleanupTimer = setInterval(() => this.cleanup(), CLEANUP_INTERVAL)
    logger.info('AgentManager iniciado.')
  }

  stop(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer)
      this.cleanupTimer = null
    }
    this.sessions.clear()
    logger.info('AgentManager detenido.')
  }

  /**
   * Punto de entrada principal desde el HTTP handler.
   * Devuelve el ReadableStream SSE y el sessionId activo.
   */
  handle(
    sessionId: string,
    userMessage: string,
    config: AgentSessionConfig = {},
  ): { stream: ReadableStream<Uint8Array>; sessionId: string } {
    const session = this.getOrCreate(sessionId)
    const stream  = session.send(userMessage, config)
    return { stream, sessionId: session.id }
  }

  getOrCreate(id: string): AgentSession {
    let session = this.sessions.get(id)
    if (!session) {
      const row = memor.getSession(id)
      const isNew = !row
      session = new AgentSession(id, isNew)
      if (row) {
        session.loadHistory()
      }
      this.sessions.set(id, session)
    }
    return session
  }

  get(id: string): AgentSession | undefined {
    return this.sessions.get(id)
  }

  delete(id: string): void {
    this.sessions.delete(id)
    try { memor.deleteSession(id) } catch { /* ignorar si no existe */ }
    logger.info(`Sesión eliminada: ${id}`)
  }

  get size(): number {
    return this.sessions.size
  }

  private cleanup(): void {
    const now      = Date.now()
    let   removed  = 0

    for (const [id, session] of this.sessions) {
      if (now - session.lastActiveAt > DEFAULT_INACTIVITY) {
        this.sessions.delete(id)
        removed++
      }
    }

    if (removed > 0) {
      logger.info(`Limpieza: ${removed} sesion(es) inactivas eliminadas. Activas: ${this.sessions.size}`)
    }
  }
}

export const agentManager = new AgentManager()
