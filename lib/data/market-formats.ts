import { XMLParser, XMLValidator } from "fast-xml-parser";
import { z } from "zod";
import { percentile, round } from "../indicators/math";
import { parse } from "./providers";

const day = 86_400_000;
export const urls = {
  ofr: "https://www.financialresearch.gov/financial-stress-index/data/fsi.csv",
  ecb: "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml",
  fed: "https://www.federalreserve.gov/feeds/press_all.xml",
};
export type Feed = keyof typeof urls;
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

export function stress(raw: string, now: string) {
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

export function currency(raw: string, now: string) {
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
  return { observedAt: last.date, data: { base: "EUR" as const, rows } };
}

export function releases(raw: string, now: string) {
  const data = parse("fed", raw, now, urls.fed)
    .stories.sort((a, b) => b.published.localeCompare(a.published))
    .slice(0, 5)
    .map(({ title, url, published }) => ({ title, url, published }));
  return { observedAt: data[0].published, data };
}
