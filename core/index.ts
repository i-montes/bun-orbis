import { POST, OPTIONS } from "./chat";

const server = Bun.serve({
  port: 3000,
  idleTimeout: 255,
  routes: {
    "/": () => new Response("Orbis Core Server is running", { status: 200 }),
    "/api/chat": {
      POST: (req: Request) => POST({ request: req }),
      OPTIONS: OPTIONS,
    },
  },
});

console.log(`Listening on http://localhost:${server.port}`);
