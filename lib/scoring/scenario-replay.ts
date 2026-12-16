import { median, round } from "../indicators/math";

type Observation = { time: string; score: number | null };
const utcDay = (time: string) => Math.floor(Date.parse(time) / 86_400_000);
const valid = (score: number | null | undefined): score is number =>
  typeof score === "number" && score >= 0 && score <= 100;

/** Compare earlier, disjoint windows with the final observation in a simulation. */
export function replayWindows(series: readonly Observation[], days: number) {
  if (![1, 7, 30, 90].includes(days))
    throw RangeError("Invalid replay horizon");
  const empty = { count: 0, median: null, low: null, high: null };
  const anchor = series.at(-1);
  if (!anchor || !valid(anchor.score)) return empty;
  const cutoff = utcDay(anchor.time);
  if (!Number.isFinite(cutoff)) return empty;

  // Ambiguous dates and missing scores cannot serve as either endpoint.
  const scores = new Map<number, number | null>();
  for (const { time, score } of series) {
    const day = utcDay(time);
    if (day < cutoff) scores.set(day, scores.has(day) ? null : score);
  }

  let before = cutoff;
  const changes: number[] = [];
  for (const start of [...scores.keys()].sort((a, b) => b - a)) {
    const end = start + days;
    if (end >= before) continue;
    const from = scores.get(start);
    const to = scores.get(end);
    if (!valid(from) || !valid(to) || Math.abs(from - anchor.score) > 5)
      continue;
    changes.push(round(to - from));
    before = start;
  }
  if (!changes.length) return empty;
  return {
    count: changes.length,
    median: round(median(changes)),
    low: Math.min(...changes),
    high: Math.max(...changes),
  };
}
