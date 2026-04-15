const server = Bun.serve({
  port: 3001,
  routes: {
    "/": () => new Response("Hello!"),
  },
});
console.log(`Listening on ${server.port}`);
