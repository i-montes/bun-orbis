import { POST, OPTIONS } from './chat'
import { agentManager } from './agent/index'

// Iniciar el gestor de sesiones (limpieza periódica)
agentManager.start()

const server = Bun.serve({
  port: 3000,
  idleTimeout: 255,
  routes: {
    '/': () => new Response('Orbis Core Server is running', { status: 200 }),
    '/api/chat': {
      POST:    (req: Request) => POST({ request: req }),
      OPTIONS: OPTIONS,
    },
  },
})

console.log(`Listening on http://localhost:${server.port}`)

// Limpiar al apagar el proceso
process.on('SIGINT',  () => { agentManager.stop(); process.exit(0) })
process.on('SIGTERM', () => { agentManager.stop(); process.exit(0) })
