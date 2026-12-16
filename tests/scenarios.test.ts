import { expect, test } from "vitest";
import { demo } from "../lib/data/read";
import { index } from "../lib/scoring/model";
import {
  horizons,
  presetIds,
  presets,
  scenarioStart,
  simulate,
  type Horizon,
} from "../lib/scoring/scenarios";

const { point } = demo();
const start = scenarioStart(point, "simulated")!;
const neutral = [50, 50, 50, 50, 50, 50];

test("only complete, consistent snapshots can start a scenario", () => {
  expect(start).toEqual(point.factors);
  expect(start).not.toBe(point.factors);
  expect(scenarioStart(point, "fresh")).toEqual(start);
  expect(scenarioStart(point, "stale")).toBeNull();
  expect(scenarioStart(point, "unavailable")).toBeNull();
  for (const change of [
    { coverage: 99 },
    { score: null },
    { score: point.score! + 0.01 },
    { classification: "Stable" },
    { time: "" },
    { factors: start.slice(1) },
    { factors: [null, ...start.slice(1)] },
    { factors: [NaN, ...start.slice(1)] },
  ])
    expect(scenarioStart({ ...point, ...change }, "fresh")).toBeNull();
  const factors = [0, 0, 0, 0, 0, 0];
  expect(
    scenarioStart({ ...point, ...index(factors), factors }, "fresh"),
  ).toEqual(factors);
});

test("preset paths share the displayed starting score at every horizon", () => {
  for (const days of horizons) {
    const runs = presetIds.map((id) =>
      simulate(start, presets[id].deltas, days, 7),
    );
    for (const run of runs) {
      expect(run.path[0]).toEqual({ day: 0, score: point.score });
      expect(run.path.at(-1)).toEqual({ day: days, score: run.endScore });
      expect(run.path).toHaveLength(days === 1 ? 7 : days + 1);
    }
    for (const [i, row] of runs[1].path.entries()) {
      expect(row.score).toBe(point.score);
      const scores = runs.map((r) => r.path[i].score);
      expect(scores).toEqual([...scores].sort((a, b) => a - b));
    }
  }
});

test("24 hours uses four-hour increments and only part of a longer transition", () => {
  const deltas = [24, 0, 0, 0, 0, 0];
  const day = simulate(neutral, deltas, 1, 2);
  expect(day.path.map((p) => p.day * 24)).toEqual([0, 4, 8, 12, 16, 20, 24]);
  expect(day.path.map((p) => p.score)).toEqual([
    50, 50.5, 51, 51.5, 52, 52.5, 53,
  ]);
  expect(day.impacts).toEqual([3, 0, 0, 0, 0, 0]);
  expect(day.change).toBe(3);
  const week = simulate(neutral, deltas, 7, 2);
  expect(week.path[1].score).toBe(day.endScore);
  expect(week.path.slice(2).every((p) => p.score === 56)).toBe(true);
});

test("clamping precedes the ramp, and impacts use actual clamped changes", () => {
  const factors = [90, 5, 50, 50, 50, 50];
  const shifts = [50, -80, 0, 0, 0, 0];
  const run = simulate(factors, shifts, 7, 2);
  expect(run.targets).toEqual([100, 0, 50, 50, 50, 50]);
  expect(run.path[1].score).toBe(index([95, 2.5, 50, 50, 50, 50]).score);
  expect(run.impacts).toEqual([2.5, -1, 0, 0, 0, 0]);
  expect(run.endScore).toBe(index(run.targets).score);
  expect(run.change).toBe(1.5);
  expect(factors).toEqual([90, 5, 50, 50, 50, 50]);
  expect(shifts).toEqual([50, -80, 0, 0, 0, 0]);
});

test("boundary scenarios use SwanClock classifications without overshooting", () => {
  for (const shift of [-100, 100]) {
    const run = simulate(neutral, Array(6).fill(shift), 90, 90);
    expect(run.endScore).toBe(shift < 0 ? 0 : 100);
    expect(run.classification).toBe(index(run.targets).classification);
    expect(run.path.every((p) => p.score >= 0 && p.score <= 100)).toBe(true);
  }
});

test("invalid factor vectors, time settings and shifts are rejected", () => {
  for (const invalid of [
    [],
    Array(6),
    [101, ...neutral.slice(1)],
    [NaN, ...neutral.slice(1)],
  ]) {
    expect(() => simulate(invalid, neutral, 7, 3)).toThrow();
    expect(() => simulate(neutral, invalid, 7, 3)).toThrow();
  }
  expect(() => simulate([-1, ...neutral.slice(1)], neutral, 7, 3)).toThrow();
  expect(() => simulate(neutral, [-101, ...neutral.slice(1)], 7, 3)).toThrow();
  expect(() => simulate(neutral, neutral, 14 as Horizon, 3)).toThrow();
  for (const duration of [0, -1, 1.5, 91, NaN])
    expect(() => simulate(neutral, neutral, 30, duration)).toThrow();
});
