import { read } from "@/lib/data/read";
import {
  checkArchive,
  getArchive,
  usesPublishedArchive,
} from "@/lib/data/archive";
export const dynamic = "force-dynamic";
export async function GET() {
  const [{ mode, database, freshness, calculated }, archive] =
    await Promise.all([read(), getArchive()]);
  const ok = database !== "unavailable";
  const publication = usesPublishedArchive() ? checkArchive(archive) : null;
  return Response.json(
    {
      status: ok
        ? (mode === "live" && freshness !== "fresh") ||
          (publication && publication.status !== "current")
          ? "degraded"
          : "ok"
        : "unavailable",
      mode,
      database,
      freshness,
      calculated,
      publication,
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
