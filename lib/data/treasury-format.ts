import { XMLParser, XMLValidator } from "fast-xml-parser";
import { z } from "zod";

export const treasury = (year: number) =>
  "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value=" +
  year;

export type Rate = { date: string; value: number };
export type DailyRates = {
  rows: Rate[];
  checkedAt: string | null;
  status: "ok" | "stale" | "unavailable";
  source: string;
};

// Keep dates with a missing tenor so a prior yield cannot masquerade as the latest.
export function parseYear(xml: string, year: number, checkedAt: string) {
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
