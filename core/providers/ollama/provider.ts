const OLLAMA_BASE_URL = process.env.OLLAMA_URL ?? 'http://localhost:11434'
const DEFAULT_MODEL   = process.env.OLLAMA_MODEL ?? 'gemma4:e4b'

// ── Tipos de herramientas (tool use) ──────────────────────────────────────────

export interface OllamaToolFunction {
  name: string
  description: string
  parameters: {
    type: 'object'
    properties: Record<string, {
      type: string
      description?: string
      enum?: string[]
      items?: { type: string }
      properties?: Record<string, any>
      required?: string[]
    }>
    required?: string[]
  }
}

export interface OllamaTool {
  type: 'function'
  function: OllamaToolFunction
}

export interface OllamaToolCall {
  function: {
    name: string
    arguments: Record<string, unknown>
  }
}

// ── Tipos de mensajes ──────────────────────────────────────────────────────────

export interface OllamaMessage {
  role: 'user' | 'assistant' | 'system' | 'tool'
  content: string
  tool_calls?: OllamaToolCall[]
}

export interface OllamaRequestOptions {
  model?: string
  messages: OllamaMessage[]
  think?: boolean
  stream?: boolean
  temperature?: number
  tools?: OllamaTool[]
  format?: 'json' | Record<string, unknown>
}

/** Respuesta cuando stream: false */
export interface OllamaResponse {
  model: string
  message: {
    role: 'assistant'
    content: string
    thinking?: string
    tool_calls?: OllamaToolCall[]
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
    tool_calls?: OllamaToolCall[]
  }
  done: boolean
  total_duration?: number
  eval_count?: number
  prompt_eval_count?: number
}

// ── Funciones del provider ─────────────────────────────────────────────────────

/**
 * Llama a Ollama sin streaming. Devuelve la respuesta completa.
 */
export async function ollamaChat(
  options: OllamaRequestOptions
): Promise<OllamaResponse> {
  const body = {
    model:    options.model ?? DEFAULT_MODEL,
    messages: options.messages,
    think:    options.think ?? false,
    stream:   false,
    ...(options.format ? { format: options.format } : {}),
    ...(options.tools?.length ? { tools: options.tools } : {}),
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
 * El chunk final (done: true) puede contener tool_calls si el modelo invoca herramientas.
 */
export async function* ollamaChatStream(
  options: OllamaRequestOptions
): AsyncGenerator<OllamaStreamChunk> {
  const body = {
    model:    options.model ?? DEFAULT_MODEL,
    messages: options.messages,
    think:    options.think ?? false,
    stream:   true,
    ...(options.format ? { format: options.format } : {}),
    ...(options.tools?.length ? { tools: options.tools } : {}),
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

    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''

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
    return data.models.some(m => m.name === model || m.name.startsWith(model.split(':')[0]!))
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
