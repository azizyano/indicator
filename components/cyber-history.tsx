"use client";

import { useState } from "react";
import { Plot } from "./charts";
import type { CyberSample } from "@/lib/data/archive-format";

const options = [
  ["smoothed", "Smoothed"],
  ["raw", "Raw"],
  ["average", "7-session average"],
] as const;
export function CyberHistory({ history }: { history: CyberSample[] }) {
  const [view, select] = useState<(typeof options)[number][0]>("smoothed");
  const [range, setRange] = useState(90);
  const daily = [
    ...new Map(history.map((p) => [p.time.slice(0, 10), p])).values(),
  ];
  const end = Date.parse(daily.at(-1)?.time ?? "");
  const rows = daily.flatMap((p, i) => {
    const window = daily.slice(Math.max(0, i - 6), i + 1);
    const average =
      window.length === 7 &&
      window.every((s) => s.smoothed !== null) &&
      Date.parse(window.at(-1)!.time.slice(0, 10)) -
        Date.parse(window[0].time.slice(0, 10)) ===
        6 * 86_400_000
        ? window.reduce((s, v) => s + v.smoothed!, 0) / 7
        : null;
    const value = view === "average" ? average : p[view];
    if (Date.parse(p.time) <= end - range * 86_400_000) return [];
    return [{ date: p.time, value }];
  });
  return (
    <section className="panel history cyber-history">
      <div className="history-tools">
        <h2>Cyber stress history</h2>
        <div className="switch" role="group" aria-label="Cyber history range">
          {[
            [7, "7D"],
            [30, "1M"],
            [90, "3M"],
            [365, "1Y"],
          ].map(([days, label]) => (
            <button
              key={days}
              aria-pressed={range === days}
              onClick={() => setRange(Number(days))}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div
        className="switch cyber-series"
        role="group"
        aria-label="Cyber stress series"
      >
        {options.map(([key, label]) => (
          <button
            key={key}
            aria-pressed={view === key}
            onClick={() => select(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {rows.some((row) => row.value !== null) ? (
        <Plot rows={rows} main={options.find((o) => o[0] === view)?.[1]} />
      ) : (
        <p className="empty">Insufficient data for this series.</p>
      )}
    </section>
  );
}
