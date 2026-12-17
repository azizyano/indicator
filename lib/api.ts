import { z } from "zod";
import { read, type Dataset } from "./data/read";
import registry from "./data/registry.json";
import { labels, weights, bands, version, type Point } from "./scoring/model";
import { round } from "./indicators/math";
import { allow } from "./security/guard";
export const paths = [
  "indicators/latest",
  "indicators/history",
  "risk-factors",
  "anomalies",
  "events",
  "hypotheses",
  "sources/status",
  "methodology",
];
export function drivers(p: Point) {
  return labels.map((name, i) => ({
    name,
    weight: weights[i],
    value: p.factors[i],
    points: p.factors[i] === null ? null : round(weights[i] * p.factors[i]!),
  }));
}
export function indicator(p: Point, data: Dataset, historical = false) {
  return {
    score: p.score,
    status: p.score === null ? "unavailable" : "available",
    observedAt: p.time || null,
    calculatedAt: historical
      ? p.calculatedAt || p.time || null
      : data.calculated,
    modelVersion: p.modelVersion ?? version,
    classification: p.classification,
    confidence: p.confidence,
    coverage: p.coverage,
    drivers: drivers(p),
    freshness:
      historical && data.mode === "live" ? "historical" : data.freshness,
    mode:
      data.mode === "simulated"
        ? "simulated"
        : historical
          ? "historical"
          : "live",
    surprise: p.surprise,
    momentum: p.momentum,
    narrative: p.narrative,
  };
}
const query = z
  .strictObject({
    limit: z.coerce.number().int().min(1).max(100).default(30),
    offset: z.coerce.number().int().min(0).max(100000).default(0),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to);
export const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control":
    "public, max-age=60, s-maxage=300, stale-while-revalidate=60",
};
export const options = () => new Response(null, { status: 204, headers });
export async function api(request: Request, path: string, load = read) {
  const error = (status: number, message: string) =>
    Response.json(
      { error: message },
      { status, headers: { ...headers, "Cache-Control": "no-store" } },
    );
  if (!allow(request)) return error(429, "Rate limit exceeded");
  if (!paths.includes(path)) return error(404, "Unknown endpoint");
  const q = query.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!q.success) return error(400, "Invalid query");
  const { from, to, limit, offset } = q.data;
  const d = await load();
  const within = (time: string) =>
    (!from || time.slice(0, 10) >= from) && (!to || time.slice(0, 10) <= to);
  const table: Record<string, unknown> = {
    "indicators/latest": indicator(d.point, d),
    "indicators/history": d.series
      .filter((p) => within(p.time))
      .reverse()
      .map((p) => indicator(p, d, true)),
    "risk-factors": drivers(d.point),
    anomalies: {
      scope: d.mode === "live" ? "US Treasury curve" : "simulated global panel",
      observedAt: d.curve?.time ?? d.point.time,
      curve: d.curve,
      pairs: d.pairs,
    },
    events: d.events.filter((e) => within(e.published)),
    hypotheses: d.reviews,
    "sources/status": registry.map((r) => ({
      ...r,
      ...d.sources.find((s) => s.id === r.id),
    })),
    methodology: {
      version,
      labels,
      weights,
      bands,
      status: "shadow",
      documentation: "/methodology",
    },
  };
  const rows = table[path],
    paged = Array.isArray(rows);
  // Don't let a cached response from yesterday outlive the UTC rollover.
  const beforeRollover = Date.now() % 86_400_000 >= 86_400_000 - 360_000;
  return Response.json(
    {
      meta: {
        version,
        mode: d.mode,
        freshness: d.freshness,
        calculatedAt: d.calculated,
        ...(paged ? { offset, limit, total: rows.length } : {}),
      },
      data: paged ? rows.slice(offset, offset + limit) : rows,
    },
    {
      headers: beforeRollover
        ? { ...headers, "Cache-Control": "no-store" }
        : headers,
    },
  );
}
