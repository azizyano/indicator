import {
  archiveSchema,
  type Archive,
  type CyberEvent,
  type Feed,
  type FeedId,
} from "./archive-format";
import { cyberSources, parseCyber } from "./cyber-providers";
import { urls, stress, currency, releases } from "./market-formats";
import { parseYear, treasury } from "./treasury-format";
import { dayMs, freshness, hourMs } from "./freshness";
import { cyberPoint, decay, emptySignals, knownEvents } from "../scoring/cyber";

export type Download = (url: string) => Promise<string>;
const safeAgent = "SwanClock/2.0 (+https://swanclock-ai.vercel.app/about)";
export async function downloadPublished(url: string) {
  let issue = "Request failed";
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        redirect: "error",
        cache: "no-store",
        headers: { "User-Agent": safeAgent },
        signal: AbortSignal.timeout(6_000),
      });
      if (res.ok && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder("utf-8", { fatal: true });
        let size = 0,
          body = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) return body + decoder.decode();
          size += value.length;
          if (size > 4_000_000) {
            await reader.cancel();
            throw Error("Response exceeded size limit");
          }
          body += decoder.decode(value, { stream: true });
        }
      }
      issue = "HTTP " + res.status;
      if (
        res.status < 500 ||
        (res.status === 503 && res.headers.has("retry-after"))
      )
        break;
    } catch (e) {
      issue =
        e instanceof Error && e.name === "TimeoutError"
          ? "Timed out"
          : "Unable to fetch a valid response";
    }
    if (attempt < 2)
      await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
  }
  throw Error(issue);
}
type Result<T> = { data: T; observedAt: string };
type Row = { date: string };
function mergeRows<T extends Row>(old: T[], incoming: T[], limit: number) {
  return [
    ...new Map([...old, ...incoming].map((row) => [row.date, row])).values(),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-limit);
}
async function treasuryRows(now: string, get: Download) {
  const year = Number(now.slice(0, 4));
  const years = [
    Number(new Date(Date.parse(now) - 370 * dayMs).toISOString().slice(0, 4)),
    year,
  ];
  const sets = await Promise.all(
    [...new Set(years)].map(async (y) =>
      parseYear(await get(treasury(y)), y, now),
    ),
  );
  // A missing latest tenor should preserve the older series and surface a failed check.
  const all = sets
    .flat()
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-400);
  if (!all.length || all.at(-1)?.value === null)
    throw Error("Latest 10-year yield missing");
  const rows = all.flatMap((r) =>
    r.value === null ? [] : [{ ...r, value: r.value }],
  );
  return { observedAt: rows.at(-1)!.date.slice(0, 10), data: { rows } };
}
function eventsMerge(previous: CyberEvent[], next: CyberEvent[], now: string) {
  const old = new Map(previous.map((e) => [e.id, e]));
  const observations = new Map<string, CyberEvent>(
    next.map((e) => [
      e.id,
      { ...e, firstSeen: old.get(e.id)?.firstSeen ?? now },
    ]),
  );
  for (const event of previous) {
    if (!observations.has(event.id)) {
      // Disappearance from a provider's rolling window is not evidence of resolution.
      observations.set(event.id, {
        ...event,
        active: event.active === true ? null : event.active,
      });
    }
  }
  return [...observations.values()]
    .sort((a, b) => b.published.localeCompare(a.published))
    .slice(0, 300);
}
function eventHours(events: CyberEvent[], now: number) {
  const cutoff = now - dayMs;
  const ranges = events
    .filter(
      (e) =>
        e.kind === "outage" && e.began && e.active !== null && e.severity >= 45,
    )
    .map((e) => ({
      operator: e.operator,
      start: Math.max(cutoff, Date.parse(e.began!)),
      end: e.ended ? Math.min(now, Date.parse(e.ended)) : e.active ? now : 0,
    }))
    .filter((e) => e.start < e.end);
  const times = [...new Set(ranges.flatMap((e) => [e.start, e.end]))].sort(
    (a, b) => a - b,
  );
  let overlap = 0;
  for (let i = 1; i < times.length; i++) {
    const operators = new Set(
      ranges
        .filter((e) => e.start <= times[i - 1] && e.end >= times[i])
        .map((e) => e.operator),
    );
    if (operators.size >= 2) overlap += times[i] - times[i - 1];
  }
  return (100 * overlap) / dayMs;
}
export async function refreshArchive(
  previous: Archive | null,
  now: string,
  get: Download = downloadPublished,
) {
  const statusLog: (message: unknown) => void =
    process.env.NODE_ENV === "test"
      ? () => {}
      : (message) => console.log(JSON.stringify(message));
  async function acquire<T>(
    id: FeedId,
    source: string,
    before: Feed<T> | undefined,
    load: () => Promise<Result<T>>,
  ): Promise<Feed<T>> {
    try {
      const result = await load();
      if (
        before?.observedAt &&
        result.observedAt.slice(0, 10) < before.observedAt.slice(0, 10)
      )
        throw Error("Source regressed");
      statusLog({
        event: "provider_checked",
        source: id,
        observedAt: result.observedAt,
        lastSuccessfulFetch: now,
      });
      return {
        source,
        ...result,
        fetchedAt: now,
        lastSuccessfulFetch: now,
        errorMessage: null,
        consecutiveFailures: 0,
      };
    } catch (e) {
      const errorMessage =
        e instanceof Error &&
        /^(HTTP \d+|Timed out|Unable to fetch a valid response|Source regressed)$/.test(
          e.message,
        )
          ? e.message
          : "Source data was unavailable or failed validation";
      const consecutiveFailures = (before?.consecutiveFailures ?? 0) + 1;
      statusLog({
        event: "provider_failure",
        source: id,
        errorMessage,
        consecutiveFailures,
        lastSuccessfulFetch: before?.lastSuccessfulFetch ?? null,
      });
      return {
        source,
        observedAt: before?.observedAt ?? null,
        data: before?.data ?? null,
        lastSuccessfulFetch: before?.lastSuccessfulFetch ?? null,
        fetchedAt: now,
        errorMessage,
        consecutiveFailures,
      };
    }
  }
  const old = previous?.feeds;
  const eventIds = [
    "cloudflare",
    "google",
    "azure",
    "aws",
    "cisa",
    "nist",
  ] as const;
  const [ofr, ecb, rates, fed, ...cyber] = await Promise.all([
    acquire("ofr", urls.ofr, old?.ofr, async () =>
      stress(await get(urls.ofr), now),
    ),
    acquire("ecb", urls.ecb, old?.ecb, async () =>
      currency(await get(urls.ecb), now),
    ),
    acquire("treasury", treasury(Number(now.slice(0, 4))), old?.treasury, () =>
      treasuryRows(now, get),
    ),
    acquire("fed", urls.fed, old?.fed, async () =>
      releases(await get(urls.fed), now),
    ),
    ...eventIds.map((id) =>
      acquire(id, cyberSources[id].url, old?.[id], async () => {
        const latest = parseCyber(id, await get(cyberSources[id].url), now);
        const duplicates =
          latest.data.length - new Set(latest.data.map((row) => row.id)).size;
        if (duplicates)
          statusLog({
            event: "duplicate_event_reports",
            source: id,
            duplicates,
          });
        return {
          ...latest,
          data: eventsMerge(old?.[id]?.data ?? [], latest.data, now),
        };
      }),
    ),
  ] as const);
  if (ofr.data)
    ofr.data = {
      ...ofr.data,
      rows: mergeRows(old?.ofr.data?.rows ?? [], ofr.data.rows, 400),
    };
  if (ecb.data)
    ecb.data = {
      ...ecb.data,
      rows: mergeRows(old?.ecb.data?.rows ?? [], ecb.data.rows, 400),
    };
  if (rates.data)
    rates.data = {
      ...rates.data,
      rows: mergeRows(old?.treasury.data?.rows ?? [], rates.data.rows, 400),
    };
  if (fed.data)
    fed.data = [
      ...new Map(
        [...(old?.fed.data ?? []), ...fed.data].map((r) => [r.url, r]),
      ).values(),
    ]
      .sort((a, b) => b.published.localeCompare(a.published))
      .slice(0, 100);
  const events = Object.fromEntries(
    eventIds.map((id, i) => [id, cyber[i]]),
  ) as Pick<Archive["feeds"], (typeof eventIds)[number]>;
  const signals = emptySignals();
  const at = Date.parse(now);
  const healthy = (id: (typeof eventIds)[number]) =>
    freshness(id, events[id], at).status === "current";
  const stableOps = (["cloudflare", "google"] as const).filter(healthy);
  const observations = knownEvents(
    Object.values(events).flatMap((f) => f.data ?? []),
    at,
  );
  if (stableOps.length === 2) signals.D = eventHours(observations, at);
  if (healthy("nist"))
    signals.Q = Math.min(
      100,
      observations
        .filter((e) => e.kind === "pqc")
        .reduce((total, e) => total + decay(e, at), 0),
    );
  if (healthy("cisa"))
    signals.G = Math.min(
      100,
      observations
        .filter((e) => e.kind === "directive")
        .reduce((total, e) => total + decay(e, at), 0),
    );
  const history = previous?.cyber ?? [];
  const point = cyberPoint(
    now,
    signals,
    {
      Q: { fresh: healthy("nist"), reliability: 0.9, sources: 1 },
      G: { fresh: healthy("cisa"), reliability: 0.9, sources: 1 },
      D: {
        fresh: stableOps.length === 2,
        reliability: 0.95,
        sources: stableOps.length,
      },
    },
    observations,
    history,
  );
  const days = new Map<string, typeof point>();
  const recent = new Map<number, typeof point>();
  for (const p of [...history, point]) {
    const time = Date.parse(p.time);
    if (at - time < 48 * hourMs) recent.set(Math.floor(time / hourMs), p);
    else days.set(p.time.slice(0, 10), p);
  }
  const next = archiveSchema.parse({
    version: 1,
    publishedAt: now,
    feeds: { ofr, ecb, treasury: rates, fed, ...events },
    cyber: [...[...days.values()].slice(-400), ...recent.values()],
  });
  for (const [id, feed] of Object.entries(next.feeds)) {
    const health = freshness(id, feed, at);
    if (health.status === "stale")
      statusLog({
        event: "source_stale",
        source: id,
        observedAt: health.observedAt,
        expected: health.expectedObservation,
      });
  }
  return next;
}
