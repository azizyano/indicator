import "server-only";
import { unstable_cache } from "next/cache";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { z } from "zod";
import { percentile, round } from "../indicators/math";
import { getDailyRates } from "./daily-rates";
import { parse } from "./providers";

const day = 86_400_000;
const urls = {
  ofr: "https://www.financialresearch.gov/financial-stress-index/data/fsi.csv",
  ecb: "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml",
  fed: "https://www.federalreserve.gov/feeds/press_all.xml",
};
type Feed = keyof typeof urls;
const decimal = /^-?\d+(?:\.\d+)?$/;
const dateOnly = z.iso.date();
const categories = [
  "Credit",
  "Equity valuation",
  "Safe assets",
  "Funding",
  "Volatility",
];
const regions = [
  "United States",
  "Other advanced economies",
  "Emerging markets",
];
const header = ["Date", "OFR FSI", ...categories, ...regions].join(",");

function stress(raw: string, now: string) {
  const [columns, ...lines] = raw.trim().split(/\r?\n/);
  if (columns !== header) throw Error("Unknown OFR columns");
  const rows: { date: string; value: number }[] = [];
  let latest: number[] = [];
  const since = new Date(Date.parse(now) - 410 * day)
    .toISOString()
    .slice(0, 10);
  for (const line of lines) {
    const date = line.slice(0, 10);
    if (!dateOnly.safeParse(date).success) throw Error("Invalid OFR date");
    if (date < since || date > now.slice(0, 10)) continue;
    const fields = line.split(",");
    if (
      fields.length !== 10 ||
      fields[0] !== date ||
      date <= (rows.at(-1)?.date ?? "")
    )
      throw Error("Invalid OFR sequence");
    latest = fields.slice(1).map((v) => {
      if (!decimal.test(v) || !Number.isFinite(Number(v)))
        throw Error("Invalid OFR value");
      return Number(v);
    });
    rows.push({ date, value: latest[0] });
  }
  const last = rows.at(-1);
  if (!last) throw Error("Missing current OFR data");
  const history = rows.slice(-253, -1).map((r) => r.value);
  const rank =
    history.length === 252 ? round(percentile(last.value, history)) : null;
  const start = Date.parse(last.date) - 364 * day;
  return {
    observedAt: last.date,
    data: {
      rows: rows.filter((r) => Date.parse(r.date) >= start),
      rank,
      categories: categories.map((name, i) => ({ name, value: latest[i + 1] })),
      regions: regions.map((name, i) => ({ name, value: latest[i + 6] })),
    },
  };
}

function currency(raw: string, now: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(raw) || XMLValidator.validate(raw) !== true)
    throw Error("Invalid ECB feed");
  const xml = new XMLParser({
    ignoreAttributes: false,
    removeNSPrefix: true,
    processEntities: false,
    isArray: (name, path) => name === "Cube" && path !== "Envelope.Cube",
  }).parse(raw);
  type Entry = {
    "@_time": string;
    Cube: { "@_currency": string; "@_rate": string }[];
  };
  const entries: Entry[] = xml.Envelope.Cube.Cube;
  const rows: { date: string; USD: string; GBP: string; JPY: string }[] = [];
  const dates = new Set<string>();
  for (const entry of entries) {
    const date = dateOnly.parse(entry["@_time"]);
    if (date > now.slice(0, 10)) continue;
    if (dates.has(date)) throw Error("Duplicate ECB date");
    dates.add(date);
    function quote(symbol: string) {
      const matches = entry.Cube.filter((v) => v["@_currency"] === symbol);
      const value = matches[0]?.["@_rate"];
      if (
        matches.length !== 1 ||
        !decimal.test(value) ||
        !Number.isFinite(+value) ||
        +value <= 0
      )
        throw Error("Invalid ECB rate");
      return value;
    }
    rows.push({
      date,
      USD: quote("USD"),
      GBP: quote("GBP"),
      JPY: quote("JPY"),
    });
  }
  rows.sort((a, b) => a.date.localeCompare(b.date));
  const last = rows.at(-1);
  if (!last) throw Error("Missing ECB rates");
  return { observedAt: last.date, data: { base: "EUR", rows } };
}

function releases(raw: string, now: string) {
  const data = parse("fed", raw, now, urls.fed)
    .stories.sort((a, b) => b.published.localeCompare(a.published))
    .slice(0, 5)
    .map(({ title, url, published }) => ({ title, url, published }));
  return { observedAt: data[0].published, data };
}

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
    ["markets-v1", id, source],
    { revalidate: hours * 3600 },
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
const loadStress = provider("ofr", 6, 6, stress);
export async function getStress() {
  const result = await loadStress();
  if (result.status === "stale")
    return { ...result, data: { ...result.data, rank: null } };
  return result;
}
export const getCurrency = provider("ecb", 4, 1, currency);
export const getReleases = provider("fed", 7, 1, releases);

export async function getMarkets() {
  const [ofr, ecb, fed, { rows, ...rates }] = await Promise.all([
    getStress(),
    getCurrency(),
    getReleases(),
    getDailyRates(),
  ]);
  const treasury = {
    ...rates,
    observedAt: rows.at(-1)?.date.slice(0, 10) ?? null,
    data: rows.length ? { rows } : null,
  };
  return { ofr, ecb, treasury, fed };
}
