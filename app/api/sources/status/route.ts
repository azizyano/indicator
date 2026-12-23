import { checkArchive, getArchive } from "@/lib/data/archive";
import { getMarkets } from "@/lib/data/markets";
import { readCyber } from "@/lib/data/cyber-read";
import { read } from "@/lib/data/read";
import { allow } from "@/lib/security/guard";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const headers = {
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
  };
  if (!allow(request))
    return Response.json(
      { error: "Rate limit exceeded" },
      { status: 429, headers },
    );
  const [archive, markets, cyber, model] = await Promise.all([
    getArchive(),
    getMarkets(),
    readCyber(),
    read(),
  ]);
  return Response.json(
    {
      publication: checkArchive(archive),
      sources: [
        ...Object.entries(markets).map(([id, feed]) => ({
          id,
          ...feed.health,
        })),
        ...cyber.sources,
      ],
      swanclock: {
        status: model.mode === "simulated" ? "simulated" : model.freshness,
        observedAt: model.point.time || null,
        fetchedAt: null,
        lastSuccessfulFetch: null,
        expectedNextUpdate: null,
        errorMessage: null,
        consecutiveFailures: 0,
        dataQuality: model.mode === "simulated" ? "simulated" : model.freshness,
      },
    },
    { headers },
  );
}
