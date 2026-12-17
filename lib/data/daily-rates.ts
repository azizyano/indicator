import "server-only";
import { unstable_cache } from "next/cache";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { z } from "zod";

const day = 86_400_000;
const hour = 3_600;
const treasury = (year: number) =>
  "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value=" +
  year;

type Rate = { date: string; value: number };
export type DailyRates = {
  rows: Rate[];
  checkedAt: string | null;
  status: "ok" | "stale" | "unavailable";
  source: string;
};

// Keep dates with a missing tenor so a prior yield cannot masquerade as the latest.
function parseYear(xml: string, year: number, checkedAt: string) {
  if (
    xml.length > 4_000_000 ||
    /<!DOCTYPE|<!ENTITY/i.test(xml) ||
    XMLValidator.validate(xml) !== true
  )
    throw Error("Invalid Treasury feed");
  const { feed } = new XMLParser({
    removeNSPrefix: true,
    parseTagValue: false,
    processEntities: false,
  }).parse(xml);
  const entries = feed?.entry ?? [];
  const dates = new Map<string, number | null>();
  const timestamp = z.iso.datetime({ local: true });
  for (const item of Array.isArray(entries) ? entries : [entries]) {
    const row = item?.content?.properties;
    const rawDate = row?.NEW_DATE;
    if (
      !timestamp.safeParse(rawDate).success ||
      !rawDate.startsWith(year + "-")
    )
      continue;
    const date = rawDate.slice(0, 10) + "T00:00:00.000Z";
    if (date > checkedAt) continue;
    const raw = row.BC_10YEAR;
    const value =
      typeof raw === "string" && /^-?\d+(?:\.\d+)?$/.test(raw)
        ? Number(raw)
        : NaN;
    const valid = value >= -10 && value <= 100;
    const conflict = dates.has(date) && dates.get(date) !== value;
    dates.set(date, valid && !conflict ? value : null);
  }
  return Array.from(dates, ([date, value]) => ({ date, value }));
}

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
  { revalidate: hour },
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
