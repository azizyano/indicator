"use client";

import { useMemo, useState } from "react";
import type { Point } from "@/lib/scoring/model";
import {
  causalEwma,
  spectralMetrics,
  temperatureScore,
} from "@/lib/indicators/spectral";
import { round } from "@/lib/indicators/math";
import { Plot } from "./charts";
import { InfoTip, Mode } from "./common";

const illustrative = [15, 25, 30, 40, 40, 90];
const dimensions = [
  "Market stress",
  "News shock",
  "Cross-market",
  "Technology",
  "Geopolitics",
  "Liquidity",
];

export function TemperatureLab({ series }: { series: Point[] }) {
  const [temperature, setTemperature] = useState(20);
  const [halfLife, setHalfLife] = useState(5);
  const rows = useMemo(() => {
    const complete = series.filter(
      (p) => p.score !== null && p.factors.every((x) => x !== null),
    );
    const raw = complete.map((p) => ({
      date: p.time,
      temperature: temperatureScore(p.factors as number[], temperature),
      average: p.score!,
    }));
    const smoothed = causalEwma(
      raw.map((r) => r.temperature),
      halfLife,
    );
    const baseline = causalEwma(
      raw.map((r) => r.average),
      halfLife,
    );
    return raw.map((r, i) => ({
      date: r.date,
      value: round(smoothed[i]),
      baseline: round(baseline[i]),
    }));
  }, [series, temperature, halfLife]);
  const average = illustrative.reduce((s, x) => s + x, 0) / illustrative.length;
  const maximum = Math.max(...illustrative);
  const current = temperatureScore(illustrative, temperature);

  return (
    <section className="panel ssie-block">
      <div className="row">
        <h2>
          Financial temperature{" "}
          <InfoTip text="Stable log-sum-exp aggregation of six illustrative factor values with equal weights. It is a mathematical behavior demo, not a SwanClock market score." />
        </h2>
        <Mode demo />
      </div>
      <p>
        The same six synthetic risks produce a weighted mean of 40 and a maximum
        of 90. Lower temperature emphasizes the highest factor. Increasing
        temperature approaches the mean.
      </p>
      <div className="temperature-values">
        <div>
          <span>Weighted average</span>
          <strong>{average.toFixed(1)}</strong>
        </div>
        <div>
          <span>Maximum factor</span>
          <strong>{maximum.toFixed(1)}</strong>
        </div>
        <div>
          <span>Temperature output</span>
          <strong>{current.toFixed(1)}</strong>
        </div>
      </div>
      <div className="temperature-example">
        {dimensions.map((label, i) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{illustrative[i]}</strong>
          </div>
        ))}
      </div>
      <label className="lab-control">
        <span>Mathematical temperature · {temperature}</span>
        <span className="range-caption">
          <span>1 · More sensitive</span>
          <span>100 · More averaged</span>
        </span>
        <input
          aria-label="Mathematical temperature"
          type="range"
          min="1"
          max="100"
          value={temperature}
          onChange={(e) => setTemperature(+e.target.value)}
        />
      </label>
      <label className="lab-control">
        <span>Causal EWMA half-life · {halfLife} sessions</span>
        <span className="range-caption">
          <span>Faster response</span>
          <span>More smoothing</span>
        </span>
        <input
          aria-label="Causal EWMA half-life"
          type="range"
          min="1"
          max="20"
          value={halfLife}
          onChange={(e) => setHalfLife(+e.target.value)}
        />
      </label>
      <h3>Effect on the illustrative SwanClock scenario</h3>
      <p>
        Both series use the same causal EWMA half-life. They are generated
        examples, not market observations.
      </p>
      <Plot rows={rows} main="Temperature model" comparison="Weighted mean" />
      <p className="research-caveat">
        This smooths changes over time. Temperature alone smooths across
        factors, not dates.
      </p>
    </section>
  );
}

export function SpectralLab({
  matrix,
  simulated,
}: {
  matrix: number[][] | null;
  simulated: boolean;
}) {
  const spectral = useMemo(
    () => (matrix ? spectralMetrics(matrix) : null),
    [matrix],
  );
  const n = matrix?.length ?? 0;
  const referenceSize = Math.max(n, 2);
  const equal = spectralMetrics(
    Array.from({ length: referenceSize }, (_, i) =>
      Array.from({ length: referenceSize }, (_, j) => (i === j ? 1 : 0)),
    ),
  );
  const coupled = spectralMetrics(
    Array.from({ length: referenceSize }, (_, i) =>
      Array.from({ length: referenceSize }, (_, j) => (i === j ? 1 : 0.95)),
    ),
  );
  return (
    <section className="panel ssie-block">
      <div className="row">
        <h2>
          Spectral concentration{" "}
          <InfoTip text="Normalized entropy of nonnegative eigenvalues from the supplied correlation matrix. High concentration means fewer dominant statistical dimensions, not more financial danger." />
        </h2>
        <Mode demo={simulated} />
      </div>
      <p>
        {simulated
          ? "Synthetic panel · latest simulated return correlations."
          : "Live Treasury-only panel · latest yield-change correlations. This is not global market coverage."}{" "}
        Spectral entropy has prior market research and remains experimental
        here.
      </p>
      {!matrix || !spectral ? (
        <div className="empty">
          A synchronized correlation matrix is unavailable.
        </div>
      ) : (
        <>
          <div className="temperature-values">
            <div>
              <span>Identity reference</span>
              <strong>{equal.concentration.toFixed(1)}</strong>
            </div>
            <div>
              <span>
                Current {simulated ? "synthetic panel" : "Treasury panel"}
              </span>
              <strong>{spectral.concentration.toFixed(1)}</strong>
            </div>
            <div>
              <span>Highly coupled reference</span>
              <strong>{coupled.concentration.toFixed(1)}</strong>
            </div>
          </div>
          <div
            className="spectrum-bars"
            aria-label="Sorted eigenvalues normalized to the correlation matrix trace"
          >
            {spectral.eigenvalues.map((v, i) => {
              const share = v / spectral.eigenvalues.reduce((s, x) => s + x, 0);
              return (
                <div
                  key={i}
                  title={`Eigenvalue ${i + 1}: ${(100 * share).toFixed(1)}% of trace`}
                >
                  <span>{i + 1}</span>
                  <i style={{ width: `${100 * share}%` }} />
                  <strong>{(100 * share).toFixed(1)}%</strong>
                </div>
              );
            })}
          </div>
          <p>
            Effective dimensions: {spectral.effectiveDimensions.toFixed(2)} of{" "}
            {n}. A common factor can dominate both selloffs and rallies.
            Interpret this alongside direction, volatility and independent
            evidence.
          </p>
          <p className="research-caveat">
            {simulated
              ? "The synthetic scenario is fixed and is not a current market estimate."
              : "Treasury yields describe one market segment and cannot support a global risk conclusion."}
          </p>
        </>
      )}
    </section>
  );
}
