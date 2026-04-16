import { POST, OPTIONS } from './chat'
import { agentManager } from './agent/index'
import { memor } from './tools/index'
import { getConfig } from '@orbis/shared'
import { resolveAnswers } from './agent/questions'

// Iniciar el gestor de sesiones (limpieza periódica)
agentManager.start()

const corsHeaders = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })
}

const server = Bun.serve({
  port: 3000,
  idleTimeout: 255,
  routes: {
    '/': () => new Response('Orbis Core Server is running', { status: 200 }),
    '/api/chat': {
      POST:    (req: Request) => POST({ request: req }),
      OPTIONS: OPTIONS,
    },
    '/api/sessions': {
      OPTIONS: () => new Response(null, { status: 204, headers: corsHeaders }),
      GET: () => {
        try {
          const sessions = memor.getAllSessions()
          return json(sessions)
        } catch (err: any) {
          return json({ error: err.message }, 500)
        }
      },
    },
    '/api/model': {
      OPTIONS: () => new Response(null, { status: 204, headers: corsHeaders }),
      GET: async () => {
        try {
          const model = getConfig().chat?.model ?? 'unknown'
          const ollamaUrl = process.env.OLLAMA_URL ?? 'http://localhost:11434'
          const res = await fetch(`${ollamaUrl}/api/show`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ model }),
          })
          let contextLength: number | null = null
          if (res.ok) {
            const data = await res.json() as { model_info?: Record<string, unknown> }
            const key = Object.keys(data.model_info ?? {}).find(k => k.includes('context_length'))
            if (key) contextLength = data.model_info![key] as number
          }
          return json({ model, contextLength })
        } catch (err: any) {
          return json({ error: err.message }, 500)
        }
      },
    },
    '/api/sessions/:id': {
      OPTIONS: () => new Response(null, { status: 204, headers: corsHeaders }),
      DELETE: (req: Request) => {
        const id = new URL(req.url).pathname.split('/').at(-1)!
        try {
          agentManager.delete(id)
          return json({ ok: true })
        } catch (err: any) {
          return json({ error: err.message }, 500)
        }
      },
    },
    '/api/sessions/:id/answers': {
      OPTIONS: () => new Response(null, { status: 204, headers: corsHeaders }),
      POST: async (req: Request) => {
        const parts = new URL(req.url).pathname.split('/')
        const id    = parts[parts.length - 2]!
        try {
          const body    = await req.json() as { answers: Record<string, string[]> }
          const ok      = resolveAnswers(id, body.answers ?? {})
          if (!ok) return json({ error: 'No hay preguntas pendientes para esta sesión.' }, 404)
          return json({ ok: true })
        } catch (err: any) {
          return json({ error: err.message }, 500)
        }
      },
    },
    '/api/sessions/:id/messages': {
      OPTIONS: () => new Response(null, { status: 204, headers: corsHeaders }),
      GET: (req: Request) => {
        const parts = new URL(req.url).pathname.split('/')
        const id = parts[parts.length - 2]!
        try {
          const messages = memor.getSessionMessages(id)
          return json(messages)
        } catch (err: any) {
          return json({ error: err.message }, 500)
        }
      },
    },
  },
})

console.log(`Listening on http://localhost:${server.port}`)

// Limpiar al apagar el proceso
process.on('SIGINT',  () => { agentManager.stop(); process.exit(0) })
process.on('SIGTERM', () => { agentManager.stop(); process.exit(0) })
