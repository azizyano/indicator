import { desc, eq, gte, lt, sql } from "drizzle-orm";
import type { DB } from "../db/client";
import * as t from "../db/schema";
import {
  adapters,
  tenors,
  type Provider,
  type Observation,
} from "../lib/data/providers";
import registry from "../lib/data/registry.json";
import { cluster, type Story } from "../lib/indicators/news";
import { anomaly, percentile, round } from "../lib/indicators/math";
import { empty, version } from "../lib/scoring/model";
import { completion, review, type Review } from "../lib/ai/review";
import { env } from "../lib/security/env";
import type { RecordSet } from "../lib/data/read";
function curve(rows: Observation[]) {
  const map = new Map<string, Map<string, number>>();
  for (const r of rows) {
    const date = new Date(r.observed).toISOString();
    if (!map.has(date)) map.set(date, new Map());
    map.get(date)!.set(r.asset, r.value);
  }
  const points = [...map]
    .sort(([a], [b]) => a.localeCompare(b))
    .filter(([, m]) => tenors.every((n) => m.has(n)));
  const changes: number[][] = [],
    raw: number[] = [];
  let pairs: RecordSet["pairs"] = [],
    matrix: number[][] = [];
  for (let i = 1; i < points.length; i++) {
    if (Date.parse(points[i][0]) - Date.parse(points[i - 1][0]) > 5 * 864e5) {
      changes.length = raw.length = 0;
      continue;
    }
    changes.push(
      tenors.map(
        (n) => 100 * (points[i][1].get(n)! - points[i - 1][1].get(n)!),
      ),
    );
    const a = anomaly(changes.slice(-81), tenors);
    if (a) {
      raw.push(a.raw);
      pairs = a.pairs;
      matrix = a.matrix;
    }
  }
  return {
    curve:
      raw.length >= 61
        ? {
            score: round(percentile(raw.at(-1)!, raw.slice(-253, -1))),
            time: points.at(-1)![0],
          }
        : null,
    pairs,
    matrix,
  };
}
export async function ingest(
  db: DB,
  now = new Date().toISOString(),
  feeds: Provider[] = adapters,
) {
  const id = String(
    Math.floor(Date.parse(now) / (env().REFRESH_MINUTES * 60000)),
  );
  const claim = await db
    .insert(t.executions)
    .values({ id, started: now, status: "running", data: {} })
    .onConflictDoNothing()
    .returning();
  if (!claim.length) return { status: "duplicate" };
  try {
    const outcomes = await Promise.allSettled(feeds.map((p) => p.fetch(now)));
    if (feeds === adapters) now = new Date().toISOString();
    let success = 0;
    const inserted: Story[] = [];
    await db.transaction(async (tx) => {
      const previous = await tx
        .select()
        .from(t.markets)
        .orderBy(desc(t.markets.available))
        .limit(3500);
      const known = new Map(
        previous
          .reverse()
          .map((r) => [r.asset + new Date(r.observed).toISOString(), r.value]),
      );
      for (const [i, p] of feeds.entries()) {
        const metadata = registry.find(
          (s) => s.id === p.id && s.status === "integrated",
        );
        if (!metadata) throw Error("Provider blocked");
        const out = outcomes[i];
        const batch = out.status === "fulfilled" ? out.value : null;
        const observed = batch
          ? [
              ...batch.observations.map((o) => o.observed),
              ...batch.stories.map((e) => e.published),
            ]
              .sort()
              .at(-1)
          : null;
        const state = {
          checked: now,
          state: observed ? "ok" : "error",
          ...(observed ? { observed, success: now } : {}),
        };
        await tx
          .insert(t.providers)
          .values({ id: p.id, metadata, ...state })
          .onConflictDoUpdate({
            target: t.providers.id,
            set: { ...state, metadata },
          });
        if (!batch || !observed) continue;
        success++;
        const changed = batch.observations.filter(
          (o) => known.get(o.asset + o.observed) !== o.value,
        );
        for (let j = 0; j < changed.length; j += 200)
          await tx
            .insert(t.markets)
            .values(changed.slice(j, j + 200))
            .onConflictDoNothing();
        for (const e of batch.stories) {
          const added = await tx
            .insert(t.news)
            .values({
              id: e.id,
              source: p.id,
              observed: e.published,
              published: e.published,
              ingested: now,
              available: now,
              category: e.topic,
              region: e.region,
              quality: e.kind,
              url: e.url,
              data: e,
            })
            .onConflictDoNothing()
            .returning({ id: t.news.id });
          if (added.length) {
            inserted.push(e);
            if (p.id === "nist")
              await tx.insert(t.science).values({ id: e.id, data: e });
          }
        }
      }
    });
    if (!success) {
      await db
        .update(t.executions)
        .set({ status: "failed" })
        .where(eq(t.executions.id, id));
      return { status: "failed" };
    }
    const recent = await db
      .select()
      .from(t.news)
      .where(
        gte(
          t.news.published,
          new Date(Date.parse(now) - 30 * 864e5).toISOString(),
        ),
      )
      .orderBy(desc(t.news.published))
      .limit(300);
    const events = cluster(
      recent.map((r) => r.data as Story),
      now,
    )
      .sort((a, b) => b.published.localeCompare(a.published))
      .slice(0, 80);
    const market = await db
      .select()
      .from(t.markets)
      .orderBy(desc(t.markets.observed), desc(t.markets.available))
      .limit(1500);
    const latest =
      [events[0]?.published, market[0]?.observed]
        .filter(Boolean)
        .map((d) => new Date(d!).toISOString())
        .sort()
        .at(-1) ?? "";
    const reviews: Review[] = [];
    const significant = events.find(
      (e) =>
        inserted.some((i) => i.id === e.id) &&
        e.severity >= 75 &&
        Date.parse(now) - Date.parse(e.published) < 2 * 864e5,
    );
    let ai = "skipped";
    if (significant && env().AI_PROVIDER !== "off") {
      try {
        const answer = await review(
          [
            significant,
            ...events.filter((e) => e.id !== significant.id).slice(0, 5),
          ],
          completion(db),
        );
        await db.transaction(async (tx) => {
          await tx.insert(t.aiResults).values({ id, data: answer });
          await tx.insert(t.hypotheses).values({ id, data: answer.result });
          for (const position of ["support", "contradict"] as const)
            for (const ref of answer.result[position])
              await tx
                .insert(t.evidence)
                .values({
                  id: id + ref.id,
                  hypothesis: id,
                  event: ref.id,
                  position,
                  data: ref,
                });
        });
        ai = "reviewed";
      } catch {
        ai = "unavailable";
      }
    }
    const saved = await db
      .select()
      .from(t.hypotheses)
      .orderBy(desc(t.hypotheses.id))
      .limit(10);
    for (const r of saved) reviews.push(r.data as Review);
    const record: RecordSet = {
      point: empty(latest),
      events,
      reviews,
      ...curve(market.reverse()),
    };
    const status = success === feeds.length ? "ok" : "partial";
    await db.transaction(async (tx) => {
      for (const e of events)
        await tx
          .insert(t.clusters)
          .values({ id: e.id, data: e })
          .onConflictDoUpdate({ target: t.clusters.id, set: { data: e } });
      await tx
        .insert(t.snapshots)
        .values({ id, calculated: now, version, data: record });
      await tx.insert(t.assessments).values({ id, data: record.point });
      await tx
        .update(t.executions)
        .set({ status, data: { success, ai, inserted: inserted.length } })
        .where(eq(t.executions.id, id));
      await tx
        .delete(t.executions)
        .where(lt(t.executions.started, sql`now()-interval '90 days'`));
      await tx
        .delete(t.updates)
        .where(lt(t.updates.received, sql`now()-interval '7 days'`));
    });
    console.info(JSON.stringify({ worker: id, status, success, ai }));
    return { status, success };
  } catch {
    await db
      .update(t.executions)
      .set({ status: "failed" })
      .where(eq(t.executions.id, id));
    throw Error("Worker failed");
  }
}
