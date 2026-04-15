export async function GET({ request }: { request: Request }) {
  return new Response(JSON.stringify({ response: "test" }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}