import type { Dataset } from "../data/read";
import { clamp, round } from "../indicators/math";
import { band, index, labels, weights, type Point } from "./model";

export const horizons = [1, 7, 30, 90] as const;
export type Horizon = (typeof horizons)[number];
export const presetIds = ["recovery", "base", "bearish", "extreme"] as const;
export type PresetId = (typeof presetIds)[number];

// Illustrative changes in factor points, in the same order as model.labels.
export const presets: Record<
  PresetId,
  { name: string; description: string; deltas: number[] }
> = {
  recovery: {
    name: "Recovery",
    description: "Market stress eases, anomalies fade and liquidity improves.",
    deltas: [-20, -15, -25, -10, -10, -20],
  },
  base: {
    name: "Base case",
    description: "All six factors stay at their starting levels.",
    deltas: [0, 0, 0, 0, 0, 0],
  },
  bearish: {
    name: "Bearish",
    description: "Market and liquidity stress rise as news pressure builds.",
    deltas: [20, 10, 5, 5, 5, 15],
  },
  extreme: {
    name: "Extreme stress",
    description: "Market, geopolitical and liquidity stress surge together.",
    deltas: [40, 25, 15, 15, 30, 35],
  },
};

function validVector(
  values: Point["factors"],
  min: number,
): values is number[] {
  return (
    Array.isArray(values) &&
    values.length === labels.length &&
    labels.every((_, i) => {
      const value = values[i];
      return (
        value !== null && Number.isFinite(value) && value >= min && value <= 100
      );
    })
  );
}

export function scenarioStart(
  point: Point,
  freshness: Dataset["freshness"],
): number[] | null {
  if (
    (freshness !== "fresh" && freshness !== "simulated") ||
    !Number.isFinite(Date.parse(point.time)) ||
    point.coverage !== 100 ||
    !validVector(point.factors, 0) ||
    point.score !== index(point.factors).score ||
    point.classification !== band(point.score)
  )
    return null;
  return [...point.factors];
}

export function simulate(
  start: number[],
  deltas: number[],
  days: Horizon,
  transition: number,
) {
  if (!validVector(start, 0) || !validVector(deltas, -100))
    throw new RangeError("Invalid starting factors or scenario changes");
  if (!horizons.includes(days))
    throw new RangeError("Unsupported scenario horizon");
  if (!Number.isInteger(transition) || transition < 1 || transition > 90)
    throw new RangeError("Transition must be between 1 and 90 whole days");

  // Cap the destination before interpolation, so every factor moves for the
  // full transition time even when a requested shift exceeds its headroom.
  const targets = start.map((value, i) => clamp(value + deltas[i]));
  function levels(day: number) {
    if (day >= transition) return targets;
    return start.map((v, i) => v + (targets[i] - v) * (day / transition));
  }
  const steps = days === 1 ? 6 : days;
  const path = Array.from({ length: steps + 1 }, (_, step) => {
    const day = (step * days) / steps;
    return { day, score: index(levels(day)).score! };
  });
  const startScore = path[0].score;
  const endScore = path[steps].score;
  const impacts = levels(days).map((v, i) =>
    round((v - start[i]) * weights[i]),
  );
  return {
    path,
    startScore,
    endScore,
    change: round(endScore - startScore),
    targets,
    impacts,
    classification: band(endScore),
  };
}
