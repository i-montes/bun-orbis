import { checkOllamaHealth, OllamaError } from '../providers/ollama/provider'
import { agentManager } from '../agent/index'
import { generateId, getConfig } from '@orbis/shared'

// ── Tipos del request ─────────────────────────────────────────────────────────

interface ChatRequest {
  messages: Array<{ role: string; content: string }>
  sessionId?: string
  stream?: boolean
  think?: boolean
  model?: string
}

// ── Handler principal ─────────────────────────────────────────────────────────

export const POST = async ({
  request,
}: {
  request: Request;
}): Promise<Response> => {
  // 1. Parsear body
  let body: ChatRequest
  try {
    body = await request.json() as ChatRequest
  } catch {
    return jsonError('Body JSON inválido', 400)
  }

  const configModel = getConfig().chat?.model
  const { messages, think = true, model = configModel } = body
  const sessionId = body.sessionId ?? generateId()

  // 2. Validación básica
  if (!Array.isArray(messages) || messages.length === 0) {
    return jsonError('messages debe ser un array no vacío', 400)
  }

  const lastMsg = messages.at(-1)
  if (!lastMsg || lastMsg.role !== 'user' || !lastMsg.content.trim()) {
    return jsonError('El último mensaje debe ser del usuario con contenido', 400)
  }

  // 3. Health check de Ollama (dev only)
  if (process.env.NODE_ENV !== 'production') {
    const healthy = await checkOllamaHealth(model)
    if (!healthy) {
      return jsonError('Ollama no está disponible o el modelo no existe', 503)
    }
  }

  // 4. Delegar al agente — siempre streaming SSE
  try {
    const { stream, sessionId: activeSessionId } = agentManager.handle(
      sessionId,
      lastMsg.content,
      { think, model },
    )

    return new Response(stream, {
      headers: {
        'Content-Type':  'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection':    'keep-alive',
        'X-Session-Id':  activeSessionId,
        ...corsHeaders(),
      },
    })
  } catch (err) {
    if (err instanceof OllamaError) {
      return jsonError(err.message, err.statusCode)
    }
    console.error('[/api/chat] Error inesperado:', err)
    return jsonError('Error interno del servidor', 500)
  }
}

// ── Utilidades ────────────────────────────────────────────────────────────────

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders() },
  })
}

function corsHeaders(): Record<string, string> {
  return process.env.NODE_ENV === 'development'
    ? {
        'Access-Control-Allow-Origin':  '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      }
    : {}
}

// Preflight CORS
export const OPTIONS = () =>
  new Response(null, { status: 204, headers: corsHeaders() })
