import "server-only";
import { unstable_cache } from "next/cache";
import {
  treasury,
  parseYear,
  type Rate,
  type DailyRates,
} from "./treasury-format";

const day = 86_400_000;
const hour = 3_600;
export type { DailyRates } from "./treasury-format";

// Cache the parsed feed together with its retrieval time. Cache failures too so a
// provider outage doesn't turn dashboard requests into repeated network calls.
const loadYear = unstable_cache(
  async (year: number) => {
    try {
      const response = await fetch(treasury(year), {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(5_000),
      });
      if (!response.ok) return null;
      const body = await response.text();
      const checkedAt = new Date().toISOString();
      return { checkedAt, rows: parseYear(body, year, checkedAt) };
    } catch {
      return null;
    }
  },
  ["daily-treasury-10y-v1"],
  { revalidate: hour, tags: ["markets-direct"] },
);

export async function getDailyRates(): Promise<DailyRates> {
  const today = Math.floor(Date.now() / day) * day;
  const first = new Date(today - 364 * day);
  const year = new Date(today).getUTCFullYear();
  const years = [...new Set([first.getUTCFullYear(), year])];
  const feeds = await Promise.allSettled(years.map((y) => loadYear(y)));
  const rows: Rate[] = [];
  let checkedAt: string | null = null;
  let source = treasury(year);
  let incomplete = false;
  let latest = "";
  const since = first.toISOString();
  for (const [i, result] of feeds.entries()) {
    const feed = result.status === "fulfilled" ? result.value : null;
    if (!feed || !feed.rows.length || Date.parse(feed.checkedAt) > Date.now()) {
      incomplete = true;
      continue;
    }
    for (const { date, value } of feed.rows) {
      if (date < since || Date.parse(date) > today) continue;
      if (date > latest) latest = date;
      if (value === null) continue;
      rows.push({ date, value });
      checkedAt = feed.checkedAt;
      source = treasury(years[i]);
    }
  }
  rows.sort((a, b) => a.date.localeCompare(b.date));
  const last = rows.at(-1);
  if (!last || !checkedAt)
    return { rows: [], status: "unavailable", checkedAt: null, source };
  const stale =
    incomplete ||
    last.date !== latest ||
    today - Date.parse(last.date) > 4 * day ||
    Date.now() - Date.parse(checkedAt) > 2 * hour * 1_000;
  return { rows, status: stale ? "stale" : "ok", checkedAt, source };
}
