import { test, expect, vi } from "vitest";
import { anomaly, robust, percentile, momentum } from "../lib/indicators/math";
import { index, confidence, band, calculate } from "../lib/scoring/model";
import { cluster, narrative, type Story } from "../lib/indicators/news";
import { fixtures, generate } from "../lib/data/demo";
import { demo, stale } from "../lib/data/read";
import { parse } from "../lib/data/providers";
import { review, validate } from "../lib/ai/review";
import { api, paths } from "../lib/api";
import { external, authorized, allow } from "../lib/security/guard";
import { POST as ingest } from "../app/api/ingest/route";
import { POST as telegram } from "../app/api/telegram/route";
import { alert } from "../integrations/telegram";
const a: Story = {
  source: "fed",
  id: "1",
  url: "https://www.federalreserve.gov/a",
  title: "Board discusses bank funding pressure",
  published: "2026-01-01",
  available: "2026-01-02",
  region: "US",
  topic: "Economy",
  severity: 40,
  kind: "official",
};
const valid = {
  hypothesis: "Funding pressure possible",
  support: [{ id: a.id, url: a.url, quote: a.title }],
  contradict: [],
  eventIds: [a.id],
  implications: "Unknown",
  alternatives: "Routine announcement",
  gaps: "Missing market confirmation",
  confidence: "medium",
  status: "unverified",
};
test("zero is distinct from missing and stale", () => {
  expect(index([0, 0, 0, 0, 0, 0]).score).toBe(0);
  expect(index([null, 0, 0, 0, 0, 0])).toMatchObject({
    score: null,
    coverage: 75,
  });
  expect(index([100, 100, 100, 100, 100, 100]).score).toBe(100);
  expect(stale("2026-01-01", Date.parse("2026-01-06"))).toBe(true);
  expect(stale("2026-01-01", Date.parse("2026-01-02"))).toBe(false);
  expect(band(80)).toContain("Extreme");
  expect(() => index(Array(6).fill(1), Array(6).fill(0.25))).toThrow();
});
test("fixed scenario reproduces the shared snapshot, including normal and abnormal conditions", () => {
  const r = generate();
  expect(r.series).toEqual(demo().series);
  const avg = r.series.reduce((s, p) => s + p.score!, 0) / r.series.length;
  expect(avg).toBeGreaterThan(20);
  expect(avg).toBeLessThan(60);
  const days = fixtures();
  days[1].prices[0] = 0;
  expect(() => calculate(days)).toThrow();
});
test("correlation reversal raises the anomaly statistic and percentile", () => {
  const normal = Array.from({ length: 200 }, (_, i) => [
    Math.sin(i),
    Math.sin(i) + 0.15 * Math.cos(i),
  ]);
  const raw = (a: number[][]) => anomaly(a, ["x", "y"])!.raw;
  const history = Array.from({ length: 100 }, (_, i) =>
    raw(normal.slice(i, i + 81)),
  );
  const unusual = normal.map(([x, y], i) => [x, i >= 180 ? -y : y]);
  expect(raw(unusual)).toBeGreaterThan(raw(normal));
  expect(percentile(raw(unusual), history)).toBeGreaterThan(
    percentile(raw(normal), history),
  );
  expect(anomaly([[1, 2]], ["a", "b"])).toBeNull();
  expect(robust(9, [1, 1, 1])).toBe(10);
});
test("momentum smoothing and persistence", () => {
  expect(momentum(Array.from({ length: 25 }, (_, i) => 50 + i))).toMatchObject({
    velocity: 1,
    acceleration: 0,
    persistence: 15,
    medium: 20,
  });
});
test("syndication, publication time and social uncertainty", () => {
  const groups = cluster(
    [
      a,
      { ...a, id: "2", source: "syndicator" },
      { ...a, id: "3", available: "2027" },
    ],
    "2026-01-03",
  );
  expect(groups).toHaveLength(1);
  expect(groups[0].copies).toBe(2);
  const history = Array(30).fill([]);
  expect(narrative(groups, history)).toEqual(
    narrative([{ ...a, copies: 1, contradiction: false }], history),
  );
  expect(
    narrative([{ ...groups[0], kind: "social" }], history)?.independent,
  ).toBe(0);
});
test("structured citations reject unsupported quotes, unknown ids and social claims", () => {
  expect(validate(valid, [a]).confidence).toBe("low");
  for (const v of [
    { ...valid, eventIds: ["missing"] },
    { ...valid, status: "verified" },
    {
      ...valid,
      support: [{ ...valid.support[0], url: "https://fake.invalid/" }],
    },
    {
      ...valid,
      support: [{ ...valid.support[0], quote: "fabricated funding event" }],
    },
  ])
    expect(() => validate(v, [a])).toThrow();
  expect(() => validate(valid, [{ ...a, kind: "social" }])).toThrow();
});
test("challenger veto and disagreement penalty", async () => {
  const call = vi
    .fn()
    .mockResolvedValueOnce(valid)
    .mockResolvedValueOnce({ ...valid, status: "rejected" });
  expect((await review([a], call)).result.status).toBe("rejected");
  expect(confidence(100, 1, 1, 1, 0, 1)).toBeLessThan(
    confidence(100, 1, 1, 1, 1, 1),
  );
});
test("XML missing values, URL policy and ingestion security", async () => {
  const v = parse(
    "treasury",
    "<feed><entry><content><properties><NEW_DATE>2025-01-01T00:00:00</NEW_DATE><BC_2YEAR>0</BC_2YEAR><BC_5YEAR/></properties></content></entry></feed>",
    "2026",
    "https://home.treasury.gov",
  );
  expect(v.observations.map((o) => o.value)).toEqual([0]);
  expect(() => parse("fed", "<!DOCTYPE xml><rss/>", "2026", "")).toThrow();
  expect(() =>
    parse(
      "fed",
      "<rss><channel><item><title>Headline</title><link>javascript:bad</link><pubDate>2025-01-01</pubDate></item></channel></rss>",
      "2026",
      "",
    ),
  ).toThrow();
  expect(external("https://x@www.nist.gov/", ["www.nist.gov"])).toBeNull();
  expect(authorized("x", "x")).toBe(false);
  expect(authorized("z".repeat(32), "z".repeat(32))).toBe(true);
  const req = new Request("https://app.test/");
  expect((await ingest(req)).status).toBe(401);
  expect((await telegram(req)).status).toBe(401);
});
test("v1 reads, list pagination, bad input and CORS", async () => {
  const call = (path: string, q = "") =>
    api(new Request("https://app.test/?" + q), path, async () => demo());
  for (const path of paths) {
    const r = await call(path);
    expect(r.status).toBe(200);
    expect(r.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect((await r.json()).meta.mode).toBe("simulated");
  }
  const d = await (await call("indicators/history", "limit=2&offset=1")).json();
  expect(d.data).toHaveLength(2);
  for (const field of [
    "classification",
    "mode",
    "observedAt",
    "calculatedAt",
    "score",
    "coverage",
    "drivers",
    "confidence",
    "modelVersion",
    "freshness",
  ])
    expect(d.data[0]).toHaveProperty(field);
  expect((await call("events", "limit=101")).status).toBe(400);
  expect((await call("events", "from=2026-02-31")).status).toBe(400);
  expect((await call("unknown")).status).toBe(404);
  expect(allow(new Request("https://app.test/"), 1)).toBe(false);
});
test("synthetic alerts suppressed, crossing detectable on explicit live input", () => {
  const d = demo();
  expect(alert(d)).toBeUndefined();
  expect(alert({ ...d, mode: "live", freshness: "fresh" })).toContain(
    "crossed",
  );
});
