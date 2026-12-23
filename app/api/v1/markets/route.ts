import { headers, options } from "@/lib/api";
import { getMarkets } from "@/lib/data/markets";
import { allow } from "@/lib/security/guard";
import { getArchive, checkArchive } from "@/lib/data/archive";

export const dynamic = "force-dynamic";
export const OPTIONS = options;

export async function GET(request: Request) {
  const invalid = !!new URL(request.url).search;
  if (!allow(request) || invalid) {
    return Response.json(
      {
        error: invalid
          ? "This snapshot takes no query parameters"
          : "Rate limit exceeded",
      },
      {
        status: invalid ? 400 : 429,
        headers: { ...headers, "Cache-Control": "no-store" },
      },
    );
  }
  const [data, archive] = await Promise.all([getMarkets(), getArchive()]);
  const sources = Object.values(data);
  const status = sources.every((s) => s.status === "unavailable")
    ? "unavailable"
    : sources.every((s) => s.status === "ok")
      ? "ok"
      : "partial";
  return Response.json(
    {
      meta: {
        mode: "published",
        status,
        publication: checkArchive(archive),
        units: {
          ofr: "OFR Financial Stress Index points. Rank is the SwanClock percentile over 252 preceding observations.",
          ecb: "ECB reference rates per EUR, as published by the European Central Bank",
          treasury: "US Treasury 10-year par yield, percent",
          fed: "Federal Reserve Board release titles and publication times",
        },
      },
      data,
    },
    {
      status: status === "unavailable" ? 503 : 200,
      headers: { ...headers, "Cache-Control": "no-store" },
    },
  );
}
