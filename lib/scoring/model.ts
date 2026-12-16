import {
  anomaly,
  clamp,
  mean,
  momentum,
  percentile,
  round,
  sd,
} from "../indicators/math";
import { narrative, type Cluster } from "../indicators/news";
export const version = "sc-0.1.0-shadow";
export const names = [
  "S&P 500",
  "Nasdaq",
  "Gold",
  "Dollar",
  "Bitcoin",
  "Bonds",
  "Cyber",
  "Quantum",
];
export const weights = [0.25, 0.2, 0.2, 0.15, 0.1, 0.1];
export const labels = [
  "Market stress",
  "Breaking news",
  "Cross-market anomalies",
  "Technology disruption",
  "Geopolitical risk",
  "Liquidity stress",
];
export const bands = [
  "Low observed stress",
  "Stable",
  "Caution",
  "Elevated stress",
  "Extreme observed stress",
];
export const band = (s: number | null) =>
  s === null ? "Unavailable" : bands[Math.min(4, Math.floor(s / 20))];
export type Nullable = number | null;
export function index(values: Nullable[], w = weights) {
  if (
    w.length !== 6 ||
    values.length !== 6 ||
    w.some((x) => !Number.isFinite(x) || x < 0) ||
    Math.abs(w.reduce((a, b) => a + b) - 1) > 1e-7
  )
    throw Error("Invalid model");
  const valid = values.map(
    (v) => v !== null && Number.isFinite(v) && v >= 0 && v <= 100,
  );
  const coverage = Math.round(
    100 * w.reduce((s, x, i) => s + (valid[i] ? x : 0), 0),
  );
  const score = valid.every(Boolean)
    ? round(w.reduce((s, x, i) => s + x * values[i]!, 0))
    : null;
  return { score, coverage, classification: band(score) };
}
export function confidence(
  coverage: number,
  reliability: number,
  freshness: number,
  corroboration: number,
  agreement: Nullable,
  performance: Nullable,
) {
  return round(
    coverage *
      (0.35 * reliability +
        0.3 * freshness +
        0.15 * corroboration +
        0.1 * (agreement ?? 0) +
        0.1 * (performance ?? 0)),
  );
}
export type Day = {
  time: string;
  prices: number[];
  stories: Cluster[];
  funding: number;
};
export function calculate(days: Day[]) {
  const returns: number[][] = [],
    raw: number[] = [],
    scores: number[] = [];
  const series: Point[] = [];
  let prior = "";
  let last: ReturnType<typeof anomaly> = null;
  for (const [i, d] of days.entries()) {
    if (
      d.time <= prior ||
      d.prices.length !== names.length ||
      d.prices.some((x) => !Number.isFinite(x) || x <= 0)
    )
      throw Error("Invalid market panel");
    if (i && Date.parse(d.time) - Date.parse(prior) > 5 * 864e5)
      throw Error("Incomplete trading calendar");
    prior = d.time;
    if (!i) continue;
    returns.push(
      d.prices.map((p, j) => 100 * Math.log(p / days[i - 1].prices[j])),
    );
    const m = anomaly(returns.slice(-81), names);
    if (!m) continue;
    const news = narrative(
      d.stories,
      days.slice(i - 30, i).map((r) => r.stories),
    )!;
    const unusual = m.raw + 0.012 * news.score;
    raw.push(unusual);
    if (raw.length < 61) continue;
    const surprise = round(percentile(unusual, raw.slice(-253, -1)));
    const sector = (topic: string) =>
      clamp(
        d.stories
          .filter((e) => e.topic === topic)
          .reduce((s, e) => s + e.severity, 0) / 2,
      );
    const stress = clamp(
      25 +
        25 * Math.max(0, m.volatility - 1) -
        12 * mean(m.z.slice(0, 2)) +
        5 * m.distance,
    );
    const factors = [
      stress,
      news.score,
      surprise,
      sector("Technology"),
      sector("Geopolitics"),
      d.funding,
    ].map(round);
    const result = index(factors);
    if (result.score === null) throw Error("Incomplete inputs");
    scores.push(result.score);
    const move = momentum(scores);
    if (!move) continue;
    const vol = sd(returns.slice(-20).map((r) => r[0]));
    series.push({
      ...result,
      time: d.time,
      surprise,
      momentum: move,
      narrative: factors[1],
      confidence: confidence(
        result.coverage,
        0.95,
        1,
        Math.min(1, news.independent / 5),
        null,
        null,
      ),
      factors,
      prices: d.prices,
      volatility: round(vol * Math.sqrt(252)),
      shift: m.pairs[0],
    });
    last = m;
  }
  return { series, pairs: last?.pairs ?? [], matrix: last?.matrix ?? [] };
}
export type Point = {
  time: string;
  calculatedAt?: string;
  modelVersion?: string;
  score: Nullable;
  classification: string;
  coverage: number;
  confidence: number;
  surprise: Nullable;
  narrative: Nullable;
  momentum: ReturnType<typeof momentum>;
  factors: Nullable[];
  prices: number[];
  volatility: Nullable;
  shift: import("../indicators/math").Pair | null;
};
export function empty(time: string, coverage = 0): Point {
  return {
    time,
    ...index(Array(6).fill(null)),
    coverage,
    confidence: 0,
    surprise: null,
    narrative: null,
    momentum: null,
    factors: Array(6).fill(null),
    prices: [],
    volatility: null,
    shift: null,
  };
}
