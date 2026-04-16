import type { ToolResult } from '../../types'

// No-op: ask_user es interceptado por AgentSession antes de llegar al registry
export async function handleAskUser(_args: Record<string, unknown>): Promise<ToolResult> {
  return { ok: false, error: 'ask_user debe ser interceptado por AgentSession.' }
}
