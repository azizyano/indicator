import { read } from "@/lib/data/read";
export const dynamic = "force-dynamic";
export async function GET() {
  const { mode, database, freshness, calculated } = await read();
  const ok = database !== "unavailable";
  return Response.json(
    {
      status: ok
        ? mode === "live" && freshness !== "fresh"
          ? "degraded"
          : "ok"
        : "unavailable",
      mode,
      database,
      freshness,
      calculated,
    },
    {
      status: ok ? 200 : 503,
      headers: {
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      },
    },
  );
}
