/**
 * Todos los eventos que el agente puede emitir al cliente via SSE.
 * El frontend puede renderizar cada tipo de forma distinta.
 */
export type AgentEvent =
  | { type: 'memory';      count: number }
  | { type: 'routing';     tools: string[] }
  | { type: 'thinking';    delta: string }
  | { type: 'content';     delta: string }
  | { type: 'tool_call';   name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; name: string; ok: boolean; output?: unknown; error?: string }
  | { type: 'done';        model: string; durationMs?: number; evalTokens?: number; promptTokens?: number }
  | { type: 'error';       message: string }

export interface AgentSessionConfig {
  think?: boolean
  model?: string
  maxIterations?: number
  inactivityMs?: number
}
