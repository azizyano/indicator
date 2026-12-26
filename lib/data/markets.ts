import "server-only";
import { unstable_cache } from "next/cache";
import { getDailyRates } from "./daily-rates";
import { getArchive } from "./archive";
import { freshness } from "./freshness";
import type { Archive } from "./archive-format";
import { urls, stress, currency, releases, type Feed } from "./market-formats";

const day = 86_400_000;

// Each feed has its own cache entry. A timeout or invalid response only affects
// that source, and a provider outage cannot trigger a new fetch on every visit.
function provider<T>(
  id: Feed,
  maxDays: number,
  hours: number,
  decode: (raw: string, now: string) => { observedAt: string; data: T },
) {
  const source = urls[id];
  const load = unstable_cache(
    async () => {
      try {
        const response = await fetch(source, {
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(6000),
        });
        if (!response.ok || !response.body) throw Error("Feed unavailable");
        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8", { fatal: true });
        let raw = "",
          size = 0;
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 2_000_000) {
            await reader.cancel();
            throw Error("Oversized feed");
          }
          raw += decoder.decode(value, { stream: true });
        }
        const checkedAt = new Date().toISOString();
        return { ...decode(raw + decoder.decode(), checkedAt), checkedAt };
      } catch {
        return null;
      }
    },
    ["markets-direct-v2", id, source],
    { revalidate: Math.min(900, hours * 3600), tags: ["markets-direct"] },
  );
  return async () => {
    const result = await load().catch(() => null);
    const now = Date.now();
    if (!result || Date.parse(result.checkedAt) > now)
      return {
        source,
        status: "unavailable" as const,
        observedAt: null,
        checkedAt: null,
        data: null,
      };
    const stale =
      Math.floor(now / day) - Math.floor(Date.parse(result.observedAt) / day) >
        maxDays || now - Date.parse(result.checkedAt) > 2 * hours * 3600_000;
    return {
      ...result,
      source,
      status: stale ? ("stale" as const) : ("ok" as const),
    };
  };
}
const directStress = provider("ofr", 6, 6, stress);
const directCurrency = provider("ecb", 4, 1, currency);
const directReleases = provider("fed", 7, 1, releases);
type MarketId = "ofr" | "ecb" | "treasury" | "fed";
function published<K extends MarketId>(id: K, feed: Archive["feeds"][K]) {
  const health = freshness(id, feed);
  const status =
    health.status === "stale"
      ? ("stale" as const)
      : health.status === "unavailable"
        ? ("unavailable" as const)
        : ("ok" as const);
  return {
    ...feed,
    health,
    status,
    checkedAt: feed.lastSuccessfulFetch,
    delivery: "archive" as const,
  };
}
function directHealth<
  T extends {
    source: string;
    observedAt: string | null;
    checkedAt: string | null;
    status: "ok" | "stale" | "unavailable";
  },
>(id: MarketId, result: T) {
  return {
    ...result,
    delivery: "direct" as const,
    health: freshness(id, {
      source: result.source,
      observedAt: result.observedAt,
      fetchedAt: result.checkedAt,
      lastSuccessfulFetch: result.checkedAt,
      errorMessage:
        result.status === "ok" ? null : "Direct source check incomplete",
      consecutiveFailures: 0,
    }),
  };
}
type PublishedMarket<T> = {
  observedAt: string | null;
  checkedAt: string | null;
  data: T | null;
  status: "ok" | "stale" | "unavailable";
  health: ReturnType<typeof freshness>;
};

async function readMarket<
  T,
  A extends PublishedMarket<T>,
  D extends PublishedMarket<T>,
>(archived: A | null, readDirect: () => Promise<D>): Promise<A | D> {
  if (archived?.data && archived.status === "ok") return archived;
  const direct = await readDirect();
  if (!archived?.data) return direct.data ? direct : (archived ?? direct);
  if (!direct.data || !direct.observedAt) return archived;
  const ahead =
    Date.parse(direct.observedAt) - Date.parse(archived.observedAt ?? "");
  if (ahead > 0) return direct;
  if (
    ahead === 0 &&
    direct.health.dataQuality === "published" &&
    Date.parse(direct.checkedAt ?? "") > Date.parse(archived.checkedAt ?? "")
  )
    return direct;
  return archived;
}
export async function getStress() {
  const archive = await getArchive();
  const result = await readMarket(
    archive ? published("ofr", archive.feeds.ofr) : null,
    async () => directHealth("ofr", await directStress()),
  );
  if (result.status === "stale")
    return {
      ...result,
      data: result.data ? { ...result.data, rank: null } : null,
    };
  return result;
}
export async function getCurrency() {
  const archive = await getArchive();
  return readMarket(
    archive ? published("ecb", archive.feeds.ecb) : null,
    async () => directHealth("ecb", await directCurrency()),
  );
}
export async function getReleases() {
  const archive = await getArchive();
  return readMarket(
    archive ? published("fed", archive.feeds.fed) : null,
    async () => directHealth("fed", await directReleases()),
  );
}
export async function getTreasury() {
  const archive = await getArchive();
  return readMarket(
    archive ? published("treasury", archive.feeds.treasury) : null,
    readTreasuryDirect,
  );
}
async function readTreasuryDirect() {
  const { rows, ...rates } = await getDailyRates();
  return directHealth("treasury", {
    ...rates,
    observedAt: rows.at(-1)?.date.slice(0, 10) ?? null,
    data: rows.length ? { rows } : null,
  });
}

export async function getMarkets() {
  const [ofr, ecb, fed, treasury] = await Promise.all([
    getStress(),
    getCurrency(),
    getReleases(),
    getTreasury(),
  ]);
  return { ofr, ecb, treasury, fed };
}
