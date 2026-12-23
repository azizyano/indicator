import { checkArchive, getArchive } from "@/lib/data/archive";

export const dynamic = "force-dynamic";
export async function GET() {
  const health = checkArchive(await getArchive());
  return Response.json(health, {
    status: health.status === "current" ? 200 : 503,
    headers: {
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
