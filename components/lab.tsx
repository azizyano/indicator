"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { Plot, type Row } from "./charts";
import { Button } from "./ui/button";
import { Mode } from "./common";
import { names, type Point } from "@/lib/scoring/model";
import { round } from "@/lib/indicators/math";
import { dateLabel } from "./charts";
const periods: Record<string, string[]> = {
  "Banking · 2023": ["2023-02-01", "2023-05-31"],
  "COVID · 2020": ["2020-02-01", "2020-04-30"],
  "2008 crisis": ["2008-01-01", "2008-12-31"],
  "Quiet · 2017": ["2017-01-01", "2017-12-31"],
  "Recovery · 2020": ["2020-05-01", "2020-12-31"],
  "Inflation · 2022": ["2022-01-01", "2022-12-31"],
  "FTX window": ["2022-11-01", "2022-11-30"],
};
export function Lab({
  rates,
  series,
}: {
  rates: (number | string)[][];
  series: Point[];
}) {
  const [period, setPeriod] = useState(Object.keys(periods)[0]),
    [benchmark, setBenchmark] = useState("Volatility"),
    [limit, setLimit] = useState(10);
  const demo = period === "Scenario";
  const [from, to] = periods[period] ?? ["", ""];
  const rows: (Row & { event?: boolean })[] = demo
    ? series
        .filter((s) => s.score !== null)
        .slice(-90)
        .map((s) => ({
          date: s.time,
          value: s.score!,
          baseline: round(
            s.factors.reduce<number>((sum, v) => sum + v!, 0) / 6,
          ),
        }))
    : rates
        .filter((r) => r[0] >= from && r[0] <= to)
        .map(([date, a, b, c, large]) => ({
          date: String(date),
          value: +a,
          baseline: benchmark === "Volatility" ? +b : +c,
          event: !!large,
        }));
  const alerts = rows.filter((r) => r.value >= 90 || r.event);
  const csv = [
    "date," +
      (demo
        ? "simulatedSwanClock,equalWeight"
        : "historicalRateSurprise," +
          benchmark.replaceAll(" ", "") +
          ",largeMove"),
    ...rows.map((r) =>
      [r.date, r.value, r.baseline, ...(demo ? [] : [Number(r.event)])].join(
        ",",
      ),
    ),
  ].join("\n");
  return (
    <>
      <div className="heading">
        <div>
          <h1>Historical lab</h1>
          {demo ? <Mode demo /> : <span className="mode">Historical data</span>}
        </div>
        <div>
          <select
            aria-label="Period"
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value);
              setLimit(10);
            }}
          >
            {Object.keys(periods).map((k) => (
              <option key={k}>{k}</option>
            ))}
            {series.length > 0 && (
              <option value="Scenario">SwanClock simulation</option>
            )}
          </select>
          <Button asChild>
            <a
              download="swanclock.csv"
              href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}
            >
              <Download />
              CSV
            </a>
          </Button>
        </div>
      </div>
      <div className="notice">
        {demo
          ? "Synthetic SwanClock and equal-weight composite over the latest 90 scenario sessions."
          : "US Treasury curve only. Later vintages support descriptive replay. Historical global scores and point-in-time claims are unavailable."}
      </div>
      <section className="panel labplot">
        <div className="row">
          <h2>{demo ? "Global stress" : "Rate anomalies"}</h2>
          {!demo && (
            <select
              value={benchmark}
              aria-label="Benchmark"
              onChange={(e) => setBenchmark(e.target.value)}
            >
              <option>Volatility</option>
              <option>Moving average</option>
            </select>
          )}
        </div>
        <Plot
          rows={rows}
          main={demo ? "SwanClock" : "Rate surprise"}
          comparison={demo ? "Equal weight" : benchmark}
        />
      </section>
      {!demo && (
        <section className="panel list mt-5">
          <div className="row">
            <h2>Alerts and missed moves</h2>
            <small>{alerts.length} windows</small>
          </div>
          <p>
            An alert starts at the 90th percentile. A large move is a change of
            at least 20 basis points in either direction in the 10-year yield
            five sessions later. Overlapping windows are counted separately.
          </p>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Observation</th>
                  <th>Percentile</th>
                  <th>Large move</th>
                  <th>Outcome</th>
                </tr>
              </thead>
              <tbody>
                {alerts.slice(0, limit).map((r) => (
                  <tr key={r.date}>
                    <td>{r.date}</td>
                    <td>{r.value}</td>
                    <td>{r.event ? "Yes" : "No"}</td>
                    <td>
                      {r.value < 90
                        ? "Missed move"
                        : r.event
                          ? "Hit"
                          : "False alarm"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {alerts.length > limit && (
            <Button className="mt-4" onClick={() => setLimit(limit + 20)}>
              Show more
            </Button>
          )}
        </section>
      )}
    </>
  );
}
export function Markets({
  series,
  matrix,
}: {
  series: Point[];
  matrix: number[][];
}) {
  const [sessions, set] = useState(30),
    selected = series.slice(-sessions);
  const a = selected[0],
    b = selected.at(-1);
  if (!a?.prices.length || !b)
    return (
      <div className="notice">
        A broad price panel is unavailable. See the historical lab for the
        separate Treasury study.
      </div>
    );
  const unusually = selected.filter(
    (r) => r.surprise !== null && r.surprise >= 90,
  );
  return (
    <>
      <div className="twocol">
        <section className="panel list">
          <div className="row">
            <h2>Asset performance</h2>
            <select
              aria-label="Sessions"
              value={sessions}
              onChange={(e) => set(+e.target.value)}
            >
              {[7, 30, 90, 252].map((s) => (
                <option value={s} key={s}>
                  {s} sessions
                </option>
              ))}
            </select>
          </div>
          <p>
            {dateLabel(a.time, true)} – {dateLabel(b.time, true)}
          </p>
          {names.map((name, i) => {
            const v = 100 * (b.prices[i] / a.prices[i] - 1);
            return (
              <div className="factor" key={name}>
                <span>{name}</span>
                <div className="rail">
                  <div
                    style={{
                      background: v < 0 ? "var(--red)" : "var(--green)",
                      width: Math.min(100, Math.abs(v) * 4) + "%",
                    }}
                  />
                </div>
                <strong>{v.toFixed(2)}%</strong>
              </div>
            );
          })}
        </section>
        <section className="panel list">
          <div className="row">
            <h2>Correlation heatmap</h2>
          </div>
          <p>Latest 20 sessions · blue positive, orange negative</p>
          <div className="scroll">
            <table className="heat">
              <thead>
                <tr>
                  <th />
                  {names.map((n) => (
                    <th key={n}>{n.slice(0, 3)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.map((r, i) => (
                  <tr key={i}>
                    <th>{names[i]}</th>
                    {r.map((v, j) => (
                      <td
                        key={j}
                        title={names[i] + " / " + names[j] + ": " + v}
                        style={{
                          background:
                            "rgba(" +
                            (v < 0 ? "250,140,80" : "105,126,255") +
                            "," +
                            Math.abs(v) * 0.6 +
                            ")",
                        }}
                      >
                        {v.toFixed(2)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <section className="panel list mb-5">
        <h2>Surprise above the 90th percentile</h2>
        <p>
          {unusually.length} observations in {sessions} sessions
        </p>
        {unusually.reverse().map((r) => (
          <div key={r.time} className="pair">
            <span>
              {r.shift?.a} / {r.shift?.b}
            </span>
            <span>{dateLabel(r.time)}</span>
            <strong>{r.surprise}</strong>
          </div>
        ))}
      </section>
    </>
  );
}
