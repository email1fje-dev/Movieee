export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    ok: true,
    service: "movieee-web",
    timestamp: new Date().toISOString(),
  });
}
