import {
  componentIds,
  type Component,
  type CyberEvent,
  type CyberSample,
} from "../data/archive-format";
import { clamp, mean, percentile, round } from "../indicators/math";
import { dayMs } from "../data/freshness";

export const csiModel = {
  version: "csi-0.2-research",
  weights: { M: 0.15, I: 0.3, G: 0.2, Q: 0.1, D: 0.25 },
  halfLife: { infrastructure: 4, directive: 10, pqc: 30, outage: 1 },
  normalAlpha: 0.2,
  shockAlpha: 0.65,
  convergenceMax: 8,
  minHistory: 30,
  minCoverage: 60,
};
export const componentNames = {
  M: "Cybersecurity market divergence",
  I: "Infrastructure incident pressure",
  G: "Government emergency activity",
  Q: "Quantum transition pressure",
  D: "Concurrent digital disruptions",
};
type Signals = Record<Component, number | null>;
type Evidence = { fresh: boolean; reliability: number; sources: number };
export const emptySignals = (): Signals => ({
  M: null,
  I: null,
  G: null,
  Q: null,
  D: null,
});
const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return (s[Math.floor(s.length / 2)] + s[Math.floor((s.length - 1) / 2)]) / 2;
};
export function normalize(x: number, ref: number[], sparse: boolean) {
  if (sparse && x === 0) return 0;
  const center = median(ref),
    mad = median(ref.map((v) => Math.abs(v - center)));
  const z = (x - center) / (1.4826 * mad + 0.0001);
  const rank = percentile(x, ref);
  // In a flat reference window the rank remains defined and bounded.
  return round(
    clamp(
      sparse
        ? (rank + clamp(x * 2)) / 2
        : mad === 0
          ? rank
          : (rank + 50 + 15 * Math.max(-3, Math.min(3, z))) / 2,
    ),
  );
}
export function decay(event: CyberEvent, time: number, config = csiModel) {
  const elapsed = (time - Date.parse(event.published)) / dayMs;
  const halfLife = config.halfLife[event.kind];
  if (elapsed < 0 || elapsed > 6 * halfLife) return 0;
  return (
    event.severity *
    event.confidence *
    Math.exp((-Math.LN2 * elapsed) / halfLife)
  );
}
export function knownEvents(events: CyberEvent[], time: number) {
  const known = new Map<string, CyberEvent>();
  for (const event of events) {
    if (
      Date.parse(event.firstSeen ?? event.published) > time ||
      Date.parse(event.published) > time
    )
      continue;
    // Stable provider IDs and official directive IDs are the only equivalence
    // evidence. Titles and coincident outages do not establish a shared cause.
    const key =
      event.kind === "directive" ? event.id : event.source + ":" + event.id;
    const previous = known.get(key);
    if (!previous || previous.confidence < event.confidence)
      known.set(key, event);
  }
  return [...known.values()];
}
export function cyberPoint(
  time: string,
  inputs: Signals,
  evidence: Partial<Record<Component, Evidence>>,
  events: CyberEvent[],
  history: CyberSample[],
  config = csiModel,
): CyberSample {
  const now = Date.parse(time);
  const prior = history
    .filter((r) => r.time < time)
    .sort((a, b) => a.time.localeCompare(b.time));
  const daily = new Map(
    prior
      .filter((r) => r.time.slice(0, 10) !== time.slice(0, 10))
      .map((r) => [r.time.slice(0, 10), r]),
  );
  const priorDays = [...daily.values()].slice(-252);
  const normalized = emptySignals();
  let coverage = 0,
    quality = 0;
  for (const id of componentIds) {
    const value = inputs[id],
      e = evidence[id];
    const samples = priorDays.flatMap((r) =>
      r.signals[id] === null ? [] : [r.signals[id]],
    );
    if (value === null || !Number.isFinite(value) || !e?.fresh) continue;
    const sampleCoverage = Math.min(1, samples.length / config.minHistory);
    quality +=
      config.weights[id] *
      e.reliability *
      (0.2 + 0.8 * sampleCoverage) *
      Math.min(1, 0.75 + 0.125 * e.sources);
    if (samples.length < config.minHistory) continue;
    normalized[id] = normalize(value, samples, id !== "M");
    coverage += 100 * config.weights[id];
  }
  const observed = knownEvents(events, now);
  const confirmed = observed.filter(
    (e) =>
      e.kind === "infrastructure" &&
      e.cause === "confirmed_cyber" &&
      e.confidence >= 0.85 &&
      now - Date.parse(e.published) <= 7 * dayMs,
  );
  const confirmedOperators = new Set(confirmed.map((e) => e.operator)).size;
  const verifiedShock = confirmed.some(
    (e) => e.severity >= 70 && now - Date.parse(e.published) <= dayMs,
  );
  const corroboration =
    (normalized.G ?? 0) >= 70 ||
    (normalized.D ?? 0) >= 70 ||
    (normalized.M ?? 0) >= 70;
  const convergence =
    verifiedShock && corroboration && confirmedOperators >= 2
      ? config.convergenceMax
      : 0;
  const alpha = Math.max(
    0.05,
    Math.min(0.8, verifiedShock ? config.shockAlpha : config.normalAlpha),
  );
  const eligible =
    coverage >= config.minCoverage &&
    (normalized.I !== null || normalized.D !== null);
  const weighted = componentIds.reduce(
    (sum, id) => sum + (normalized[id] ?? 0) * config.weights[id],
    0,
  );
  const raw = eligible
    ? round(clamp((weighted * 100) / coverage + convergence))
    : null;
  // Repeated polls replace today's provisional daily EMA, never compound it.
  const previous = priorDays.at(-1);
  const previousValue =
    previous && now - Date.parse(previous.time) <= 2 * dayMs
      ? previous.smoothed
      : null;
  const smoothed =
    raw === null
      ? null
      : previousValue == null
        ? raw
        : round(alpha * raw + (1 - alpha) * previousValue);
  const severityLevel = verifiedShock
    ? confirmedOperators >= 2 && corroboration
      ? 4
      : 3
    : 2;
  const levels = ["Low", "Normal", "Elevated", "High", "Critical"] as const;
  return {
    time,
    signals: inputs,
    normalized,
    raw,
    smoothed,
    convergence,
    alpha,
    confirmed: confirmedOperators,
    coverage: round(coverage),
    confidence: round(
      clamp(100 * (quality * 0.9 + 0.1 * Math.min(1, confirmedOperators / 2))),
    ),
    classification:
      smoothed === null
        ? "Insufficient data"
        : levels[Math.min(severityLevel, Math.floor(smoothed / 20))],
  };
}
export function cyberMetrics(point: CyberSample, history: CyberSample[]) {
  const now = Date.parse(point.time),
    current = point.smoothed;
  const prior = history
    .filter((s) => s.time < point.time && s.smoothed !== null)
    .sort((a, b) => a.time.localeCompare(b.time));
  const daily = [
    ...new Map(prior.map((s) => [s.time.slice(0, 10), s])).values(),
  ];
  function change(days: number, end = now, endValue = current) {
    const target = end - days * dayMs;
    const earlier = prior.findLast(
      (s) =>
        s.time.slice(0, 10) === new Date(target).toISOString().slice(0, 10),
    );
    return earlier?.smoothed == null ||
      endValue == null ||
      target - Date.parse(earlier.time) > dayMs
      ? null
      : round(endValue - earlier.smoothed);
  }
  const day = change(1),
    week = change(7);
  const previous = daily.findLast(
    (s) =>
      s.time.slice(0, 10) === new Date(now - dayMs).toISOString().slice(0, 10),
  );
  const velocityBefore = previous
    ? change(1, Date.parse(previous.time), previous.smoothed)
    : null;
  const percentiles = daily
    .filter((s) => s.time.slice(0, 10) !== point.time.slice(0, 10))
    .slice(-252)
    .map((s) => s.smoothed!);
  return {
    change24h: day,
    change7d: week,
    change30d: change(30),
    momentum: week === null ? null : round(week / 7),
    acceleration:
      day === null || velocityBefore === null
        ? null
        : round(day - velocityBefore),
    percentile:
      current === null || percentiles.length < 30
        ? null
        : round(percentile(current, percentiles)),
  };
}
export const csiAverage = (rows: CyberSample[]) => {
  const samples = rows.slice(-7).map((p) => p.smoothed);
  return samples.length === 7 && samples.every((v): v is number => v !== null)
    ? round(mean(samples))
    : null;
};
