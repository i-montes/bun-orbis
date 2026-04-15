const server = Bun.serve({
  port: 3002,
  routes: {
    "/api/chat": async (req) => { return new Response("hello") }
  }
});
console.log(server.port);
