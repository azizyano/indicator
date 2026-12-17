import { desc } from "drizzle-orm";
import { database, type DB } from "../../db/client";
import * as tables from "../../db/schema";
import { empty, type Point } from "../scoring/model";
import { env } from "../security/env";
import type { Pair } from "../indicators/math";
import type { Cluster } from "../indicators/news";
import type { Review } from "../ai/review";
import registry from "./registry.json";
import reference from "./scenario.json";
import { generate } from "./demo";
export type Health = {
  id: string;
  state: string;
  observed: string | null;
  success: string | null;
};
export type RecordSet = {
  point: Point;
  events: Cluster[];
  reviews: Review[];
  pairs: Pair[];
  matrix: number[][];
  curve: { score: number; time: string } | null;
};
export type Dataset = RecordSet & {
  mode: "simulated" | "live";
  series: Point[];
  calculated: string | null;
  freshness: "simulated" | "stale" | "fresh" | "unavailable";
  sources: Health[];
  database: "ok" | "unavailable" | "unused";
};
export const stale = (time: string, now: number, days = 4) =>
  !Number.isFinite(Date.parse(time)) ||
  Date.parse(time) > now ||
  now - Date.parse(time) > days * 864e5;
export function demo(
  scenario: typeof reference | ReturnType<typeof generate> = reference,
): Dataset {
  const series = scenario.series as Point[];
  return {
    mode: "simulated",
    series,
    point: series.at(-1)!,
    calculated: series.at(-1)!.time,
    events: scenario.events as Cluster[],
    pairs: scenario.pairs,
    matrix: scenario.matrix,
    curve: null,
    reviews: [],
    freshness: "simulated",
    database: "unused",
    sources: registry
      .filter((r) => r.status === "integrated")
      .map((r) => ({
        id: r.id,
        state: "inactive in demo",
        success: null,
        observed: null,
      })),
  };
}
// Reuse one deterministic calculation per UTC day on each server instance.
// Never roll the seed forward relative to the request date.
let cachedDemo: { day: number; data: Dataset } | undefined;
export function dailyDemo(now = Date.now()): Dataset {
  const day = Math.floor(now / 86_400_000);
  if (cachedDemo?.day !== day)
    cachedDemo = { day, data: demo(generate(day * 86_400_000)) };
  return cachedDemo.data;
}

export async function readLive(db: DB, now = Date.now()): Promise<Dataset> {
  const rows = await db
    .select()
    .from(tables.snapshots)
    .orderBy(desc(tables.snapshots.calculated))
    .limit(400);
  const providers = await db.select().from(tables.providers);
  const sources = providers.map(({ id, state, observed, success }) => ({
    id,
    state:
      state === "ok" &&
      observed &&
      stale(observed, now, id === "treasury" ? 4 : 7)
        ? "stale"
        : (state ?? "pending"),
    observed,
    success,
  }));
  if (!rows.length) return { ...unavailable(), database: "ok", sources };
  const data = rows[0].data as RecordSet;
  const old =
    !data.point.time ||
    stale(data.point.time, now) ||
    stale(rows[0].calculated, now, 1);
  return {
    ...data,
    mode: "live",
    point: old ? empty(data.point.time) : data.point,
    series: rows.reverse().map((r) => ({
      ...(r.data as RecordSet).point,
      calculatedAt: new Date(r.calculated).toISOString(),
      modelVersion: r.version,
    })),
    calculated: new Date(rows.at(-1)!.calculated).toISOString(),
    database: "ok",
    sources,
    freshness: old
      ? "stale"
      : data.point.score === null
        ? "unavailable"
        : "fresh",
  };
}
function unavailable(): Dataset {
  return {
    mode: "live",
    point: empty(""),
    series: [],
    events: [],
    reviews: [],
    pairs: [],
    matrix: [],
    curve: null,
    calculated: null,
    database: "unavailable",
    sources: [],
    freshness: "unavailable",
  };
}
export async function read(): Promise<Dataset> {
  if (env().SWAN_MODE === "demo") return dailyDemo();
  try {
    return await readLive(database());
  } catch {
    return unavailable();
  }
}
