import { XMLParser } from "fast-xml-parser";
import { createHash } from "node:crypto";
import { z } from "zod";
import registry from "./registry.json";
import { external } from "../security/guard";
import type { Story } from "../indicators/news";
import type { markets } from "../../db/schema";
export type Observation = typeof markets.$inferInsert;
export type Batch = { stories: Story[]; observations: Observation[] };
export type Provider = {
  id: string;
  fetch: (now: string, year?: number) => Promise<Batch>;
};
const sources = {
  treasury:
    "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value=",
  fed: "https://www.federalreserve.gov/feeds/press_all.xml",
  nist: "https://www.nist.gov/news-events/news/rss.xml",
};
type Id = keyof typeof sources;
export const tenors = ["2Y", "5Y", "10Y", "30Y"];
const asArray = <T>(v: T | T[]) => (Array.isArray(v) ? v : [v]);
export function parse(id: Id, raw: string, now: string, url: string): Batch {
  if (raw.length > 4000000 || /<!DOCTYPE|<!ENTITY/i.test(raw))
    throw Error("Invalid document");
  const xml = new XMLParser({
    removeNSPrefix: true,
    parseTagValue: false,
    processEntities: false,
  }).parse(raw);
  const result: Batch = { stories: [], observations: [] };
  if (id === "treasury") {
    for (const entry of asArray(xml.feed?.entry ?? [])) {
      const row = entry.content?.properties;
      if (!row || !/^\d{4}-\d\d-\d\dT/.test(row.NEW_DATE)) continue;
      const observed = new Date(
        row.NEW_DATE.slice(0, 10) + "T00:00:00Z",
      ).toISOString();
      if (observed > now) continue;
      for (const asset of tenors) {
        const value = row["BC_" + asset.replace("Y", "YEAR")];
        if (
          typeof value !== "string" ||
          !value.trim() ||
          !z.coerce.number().min(-10).max(100).safeParse(value).success
        )
          continue;
        result.observations.push({
          source: id,
          url,
          asset,
          observed,
          published: null,
          available: now,
          ingested: now,
          region: "US",
          category: "Government yield",
          quality: "date-only",
          unit: "percent",
          currency: "USD",
          value: Number(value),
          provenance: {
            series: "Treasury par yield",
            revision: "retrieval vintage",
          },
        });
      }
    }
  } else {
    for (const item of asArray(xml.rss?.channel?.item ?? [])) {
      const link =
        typeof item.link === "string" &&
        external(item.link, [new URL(sources[id]).hostname]);
      if (
        !link ||
        typeof item.title !== "string" ||
        !item.title.trim() ||
        !Number.isFinite(Date.parse(item.pubDate))
      )
        continue;
      const published = new Date(item.pubDate).toISOString();
      if (published > now) continue;
      const title = item.title.slice(0, 320).replace(/&amp;/g, "&");
      const topic = /quantum/i.test(title)
        ? "Quantum"
        : /cyber|security|cryptogra/i.test(title)
          ? "Cybersecurity"
          : /artificial intelligence|\bAI\b/i.test(title)
            ? "Technology"
            : id === "fed"
              ? "Economy"
              : "Science";
      result.stories.push({
        id: createHash("sha256")
          .update(link + title)
          .digest("hex"),
        source: id,
        url: link,
        title,
        published,
        available: now,
        region: "US",
        topic,
        kind: "official",
        severity: /emergency|systemic|disruption|failure/i.test(title)
          ? 80
          : 15,
      });
    }
  }
  if (!result.stories.length && !result.observations.length)
    throw Error("Empty provider");
  return result;
}
const cache = new Map<string, { until: number; body: string }>();
const failures = new Map<string, number>();
async function download(url: string) {
  const saved = cache.get(url);
  if (saved && saved.until > Date.now()) return saved.body;
  if ((failures.get(url) ?? 0) > Date.now()) throw Error("Circuit open");
  for (let i = 0; i < 2; i++) {
    try {
      const response = await fetch(url, {
        redirect: "error",
        signal: AbortSignal.timeout(9000),
        cache: "no-store",
      });
      if (response.status === 429) {
        failures.set(
          url,
          Date.now() +
            Math.max(
              3600000,
              Number(response.headers.get("retry-after")) * 1000 || 0,
            ),
        );
        break;
      }
      if (response.status >= 400 && response.status < 500) break;
      if (!response.ok) throw Error("Upstream error");
      const body = await response.text();
      cache.set(url, { until: Date.now() + 3600000, body });
      return body;
    } catch {
      if (!i) await new Promise((r) => setTimeout(r, 1200));
    }
  }
  if (!failures.has(url) || failures.get(url)! < Date.now())
    failures.set(url, Date.now() + 3600000);
  throw Error("Feed unavailable");
}
export const adapters: Provider[] = registry
  .filter((r) => r.status === "integrated")
  .map((r) => {
    const id = r.id as Id;
    return {
      id,
      async fetch(now, year = new Date(now).getUTCFullYear()) {
        const url =
          sources[id] +
          (id === "treasury"
            ? z.number().int().min(1990).max(2100).parse(year)
            : "");
        const xml = await download(url);
        return parse(id, xml, new Date().toISOString(), url);
      },
    };
  });
