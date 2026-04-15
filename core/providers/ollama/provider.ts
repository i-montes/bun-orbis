const OLLAMA_BASE_URL = process.env.OLLAMA_URL ?? 'http://localhost:11434'
const DEFAULT_MODEL   = process.env.OLLAMA_MODEL ?? 'gemma4:e4b'

// ── Tipos de Ollama ────────────────────────────────────────────────────────────

export interface OllamaMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

export interface OllamaRequestOptions {
  model?: string
  messages: OllamaMessage[]
  think?: boolean
  stream?: boolean
  temperature?: number
  system?: string
}

/** Respuesta cuando stream: false */
export interface OllamaResponse {
  model: string
  message: {
    role: 'assistant'
    content: string
    thinking?: string   // presente cuando think: true
  }
  done: boolean
  done_reason?: string
  total_duration?: number
  eval_count?: number
}

/** Chunk cuando stream: true */
export interface OllamaStreamChunk {
  model: string
  message: {
    role: 'assistant'
    content: string
    thinking?: string
  }
  done: boolean
  eval_count?: number          // tokens generados (solo en el chunk final)
  prompt_eval_count?: number   // tokens del prompt (solo en el chunk final)
}

// ── Funciones del provider ─────────────────────────────────────────────────────

/**
 * Llama a Ollama sin streaming. Devuelve la respuesta completa.
 * Incluye el bloque <think> separado si el modelo lo soporta.
 */
export async function ollamaChat(
  options: OllamaRequestOptions
): Promise<OllamaResponse> {
  const body = {
    model:    options.model ?? DEFAULT_MODEL,
    messages: options.messages,
    think:    options.think ?? false,
    stream:   false,
    ...(options.temperature !== undefined && {
      options: { temperature: options.temperature },
    }),
  }

  const res = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(body),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new OllamaError(`Ollama ${res.status}: ${text}`, res.status)
  }

  return res.json() as Promise<OllamaResponse>
}

/**
 * Llama a Ollama con streaming. Devuelve un AsyncGenerator que emite chunks.
 * Cada chunk puede traer content (respuesta) o thinking (razonamiento).
 */
export async function* ollamaChatStream(
  options: OllamaRequestOptions
): AsyncGenerator<OllamaStreamChunk> {
  const body = {
    model:    options.model ?? DEFAULT_MODEL,
    messages: options.messages,
    think:    options.think ?? false,
    stream:   true,
    ...(options.temperature !== undefined && {
      options: { temperature: options.temperature },
    }),
  }

  const res = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(body),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new OllamaError(`Ollama ${res.status}: ${text}`, res.status)
  }

  if (!res.body) throw new OllamaError('No body en la respuesta de Ollama', 500)

  const reader  = res.body.getReader()
  const decoder = new TextDecoder()
  let   buffer  = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })

    // Ollama separa cada JSON con newline
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''   // la última línea puede estar incompleta

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue
      try {
        const chunk = JSON.parse(trimmed) as OllamaStreamChunk
        yield chunk
        if (chunk.done) return
      } catch {
        // línea malformada — ignorar
      }
    }
  }
}

/** Verifica que Ollama esté corriendo y que el modelo exista */
export async function checkOllamaHealth(model = DEFAULT_MODEL): Promise<boolean> {
  try {
    const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`)
    if (!res.ok) return false
    const data = await res.json() as { models: Array<{ name: string }> }
    return data.models.some(m => m.name === model || m.name.startsWith(model.split(':')[0]))
  } catch {
    return false
  }
}

// ── Error custom ───────────────────────────────────────────────────────────────

export class OllamaError extends Error {
  constructor(message: string, public statusCode: number) {
    super(message)
    this.name = 'OllamaError'
  }
}