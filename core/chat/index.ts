import {
  chatComplete,
  chatStream,
  type FrontMessage,
} from "../providers/ollama/service";
import { checkOllamaHealth, OllamaError } from "../providers/ollama/provider";

// ── Tipos del request ─────────────────────────────────────────────────────────

interface ChatRequest {
  messages: FrontMessage[];
  stream?: boolean;
  think?: boolean;
  model?: string;
}

// ── Handler principal (Astro API route con Bun runtime) ───────────────────────

export const POST = async ({
  request,
}: {
  request: Request;
}): Promise<Response> => {
  // 1. Parsear body
  let body: ChatRequest;
  try {
    body = await request.json();
  } catch {
    return jsonError("Body JSON inválido", 400);
  }

  const { messages, stream = true, think = true, model } = body;

  // 2. Validación básica
  if (!Array.isArray(messages) || messages.length === 0) {
    return jsonError("messages debe ser un array no vacío", 400);
  }

  const lastMsg = messages.at(-1);
  if (!lastMsg || lastMsg.role !== "user" || !lastMsg.content.trim()) {
    return jsonError(
      "El último mensaje debe ser del usuario con contenido",
      400,
    );
  }

  // 3. Health check de Ollama (opcional en producción, útil en dev)
  if (process.env.NODE_ENV !== "production") {
    const healthy = await checkOllamaHealth(model);
    if (!healthy) {
      return jsonError("Ollama no está disponible o el modelo no existe", 503);
    }
  }

  // 4. Delegar al servicio
  try {
    if (stream) {
      return sseResponse(messages, { think, model });
    } else {
      return completeResponse(messages, { think, model });
    }
  } catch (err) {
    if (err instanceof OllamaError) {
      return jsonError(err.message, err.statusCode);
    }
    console.error("[/api/chat] Error inesperado:", err);
    return jsonError("Error interno del servidor", 500);
  }
};

// ── Respuesta completa (sin streaming) ───────────────────────────────────────

async function completeResponse(
  messages: FrontMessage[],
  options: { think?: boolean; model?: string },
): Promise<Response> {
  const result = await chatComplete(messages, options);

  return new Response(
    JSON.stringify({
      content: result.content,
      thinking: result.thinking,
      model: result.model,
      durationMs: result.durationMs,
    }),
    {
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders(),
      },
    },
  );
}

// ── Respuesta SSE (streaming) ──────────────────────────────────────────────────
//
// El front consume este stream con:
//   const es = new EventSource('/api/chat')  ← no aplica porque es POST
//   — usar fetch() + ReadableStream en el cliente —
//
// Formato de cada línea SSE:
//   data: {"type":"thinking","delta":"..."}
//   data: {"type":"content","delta":"..."}
//   data: {"type":"done","model":"..."}
//   data: [DONE]   ← señal de cierre para el cliente

function sseResponse(
  messages: FrontMessage[],
  options: { think?: boolean; model?: string },
): Response {
  const encoder = new TextEncoder();

  const readable = new ReadableStream({
    async start(controller) {
      const enqueue = (data: object) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      try {
        for await (const event of chatStream(messages, options)) {
          enqueue(event);
          if (event.type === "done" || event.type === "error") break;
        }
      } catch (err) {
        enqueue({
          type: "error",
          message: err instanceof Error ? err.message : "Stream error",
        });
      } finally {
        // Señal estándar de cierre
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      ...corsHeaders(),
    },
  });
}

// ── Utilidades ────────────────────────────────────────────────────────────────

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders() },
  });
}

function corsHeaders(): Record<string, string> {
  return process.env.NODE_ENV === "development"
    ? {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      }
    : {};
}

// Preflight CORS
export const OPTIONS = () =>
  new Response(null, { status: 204, headers: corsHeaders() });
