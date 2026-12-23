import { revalidateTag } from "next/cache";
import { allow } from "@/lib/security/guard";
import { getArchive } from "@/lib/data/archive";

let lastCheck = 0;
export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (!allow(request, 3, "published-refresh"))
    return Response.json(
      { status: "limited" },
      { status: 429, headers: { ...headers, "Retry-After": "60" } },
    );
  if (Date.now() - lastCheck > 60_000) {
    lastCheck = Date.now();
    revalidateTag("observations-archive", { expire: 0 });
    revalidateTag("markets-direct", { expire: 0 });
  }
  const archive = await getArchive();
  return Response.json(
    { publishedAt: archive?.publishedAt ?? null },
    { headers },
  );
}
