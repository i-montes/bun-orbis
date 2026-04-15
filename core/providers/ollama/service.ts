import {
  ollamaChat,
  ollamaChatStream,
  type OllamaMessage,
  type OllamaResponse,
  type OllamaStreamChunk,
} from './provider'

// ── Tipos que vienen del front (espejo de chatStore) ──────────────────────────

export interface FrontMessage {
  role: 'user' | 'orchestrator' | 'agent' | 'system'
  content: string
}

// ── Respuestas que devuelve el servicio al endpoint ───────────────────────────

export interface ChatServiceResponse {
  content: string
  thinking?: string        // bloque de razonamiento si think: true
  model: string
  durationMs?: number
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Convierte los mensajes del front (que incluyen roles como 'orchestrator'
 * y 'agent') al formato plano que entiende Ollama.
 * Los mensajes del sistema y del orquestador se mapean a 'assistant'.
 */
function toOllamaMessages(messages: FrontMessage[]): OllamaMessage[] {
  return messages
    .filter(m => m.content.trim() !== '')
    .map(m => ({
      role: m.role === 'user' ? 'user'
          : m.role === 'system' ? 'system'
          : 'assistant',
      content: m.content,
    }))
}

// ── Funciones del servicio ────────────────────────────────────────────────────

/**
 * Chat sin streaming: espera la respuesta completa.
 * Ideal para agentes especializados que procesan en background.
 */
export async function chatComplete(
  messages: FrontMessage[],
  options?: { model?: string; think?: boolean; temperature?: number }
): Promise<ChatServiceResponse> {
  const ollamaMessages = toOllamaMessages(messages)

  const response: OllamaResponse = await ollamaChat({
    messages:    ollamaMessages,
    think:       options?.think ?? true,
    model:       options?.model,
    temperature: options?.temperature,
  })

  return {
    content:    response.message.content,
    thinking:   response.message.thinking,
    model:      response.model,
    durationMs: response.total_duration
      ? Math.round(response.total_duration / 1_000_000)
      : undefined,
  }
}

/**
 * Chat con streaming: devuelve un AsyncGenerator de chunks.
 * El front los consume via SSE para actualizar la burbuja en tiempo real.
 *
 * Cada chunk emitido tiene la forma:
 *   { type: 'thinking' | 'content' | 'done', delta: string }
 */
export type StreamEvent =
  | { type: 'thinking'; delta: string }
  | { type: 'content';  delta: string }
  | { type: 'done';     model: string; durationMs?: number; evalTokens?: number; promptTokens?: number }
  | { type: 'error';    message: string }

export async function* chatStream(
  messages: FrontMessage[],
  options?: { model?: string; think?: boolean; temperature?: number }
): AsyncGenerator<StreamEvent> {
  const ollamaMessages = toOllamaMessages(messages)

  try {
    const gen = ollamaChatStream({
      messages:    ollamaMessages,
      think:       options?.think ?? true,
      model:       options?.model,
      temperature: options?.temperature,
    })

    for await (const chunk of gen) {
      if (chunk.done) {
        yield {
          type: 'done',
          model: chunk.model,
          evalTokens: chunk.eval_count,
          promptTokens: chunk.prompt_eval_count,
        }
        return
      }

      // Ollama separa thinking y content en campos distintos
      if (chunk.message.thinking) {
        yield { type: 'thinking', delta: chunk.message.thinking }
      }
      if (chunk.message.content) {
        yield { type: 'content', delta: chunk.message.content }
      }
    }
  } catch (err) {
    yield {
      type:    'error',
      message: err instanceof Error ? err.message : 'Error desconocido',
    }
  }
}