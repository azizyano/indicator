"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import {
  ArrowUp,
  Download,
  History,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { labels, weights } from "@/lib/scoring/model";
import {
  horizons,
  presetIds,
  presets,
  simulate,
  type Horizon,
} from "@/lib/scoring/scenarios";
import { parseScenarioPrompt } from "@/lib/scoring/scenario-prompt";
import { replayWindows } from "@/lib/scoring/scenario-replay";
import { dateLabel } from "./charts";
import { Button } from "./ui/button";
import {
  ScenarioChart,
  type Observation,
  type ScenarioRun,
  type ScenarioId,
} from "./scenario-chart";

const examples = [
  "Bitcoin drops 20%",
  "Oil reaches $150",
  "Fed raises rates",
  "Major quantum breakthrough",
];
const duration = (days: Horizon) => (days === 1 ? "24 hours" : days + " days");
const signed = (value: number) => (value > 0 ? "+" : "") + value.toFixed(2);
const tint = (id: ScenarioId) =>
  ({ "--path": "var(--path-" + id + ")" }) as CSSProperties;

function download(
  runs: ScenarioRun[],
  time: string,
  transition: Horizon,
  simulated: boolean,
  start: number[],
) {
  const rows = [
    [
      "assumptions",
      "anchor_utc",
      "scenario",
      "full_effect_days",
      "hours_from_start",
      "hypothetical_score",
      ...labels.map((l) => l + " initial"),
      ...labels.map((l) => l + " target"),
    ],
    ...runs.flatMap((run) =>
      run.path.map(({ day, score }) => [
        simulated ? "synthetic" : "live baseline",
        new Date(time).toISOString(),
        run.name,
        transition,
        Math.round(day * 24),
        score,
        ...start,
        ...run.targets.map((t) => t.toFixed(2)),
      ]),
    ),
  ];
  const file = new Blob([rows.map((r) => r.join(",")).join("\r\n")], {
    type: "text/csv;charset=utf-8",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = "swanclock-scenarios-" + time.slice(0, 10) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function ScenarioLab({
  start,
  series,
  simulated,
  time,
}: {
  start: number[];
  series: Observation[];
  time: string;
  simulated: boolean;
}) {
  const [days, setDays] = useState<Horizon>(7);
  const [transition, setTransition] = useState<Horizon>(7);
  const [selected, setSelected] = useState<ScenarioId>("bearish");
  const [custom, setCustom] = useState<{
    deltas: number[];
    description: string;
  } | null>(null);
  const [compare, setCompare] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState(false);
  const runs: ScenarioRun[] = presetIds.map((id) => ({
    id,
    ...presets[id],
    ...simulate(start, presets[id].deltas, days, transition),
  }));
  if (custom)
    runs.push({
      id: "custom",
      name: "Custom",
      ...custom,
      ...simulate(start, custom.deltas, days, transition),
    });
  const active = runs.find((r) => r.id === selected)!;
  const past = series.filter((p) => p.time < time);
  const replay = simulated
    ? replayWindows([...past, { time, score: active.startScore }], days)
    : null;
  const biggest = active.impacts.reduce(
    (previous, v, i) =>
      Math.abs(v) > Math.abs(active.impacts[previous]) ? i : previous,
    0,
  );

  function reset() {
    setDays(7);
    setTransition(7);
    setSelected("bearish");
    setCustom(null);
    setCompare(true);
    setError(false);
    setPrompt("");
  }
  function apply(text: string) {
    const result = parseScenarioPrompt(text);
    setError(!result);
    if (!result) return;
    setCustom({ deltas: result.deltas, description: result.explanation });
    setSelected("custom");
  }
  function adjust(i: number, value: number) {
    const deltas = [...active.deltas];
    deltas[i] = value;
    setCustom({
      deltas,
      description: "Your changes apply only to this simulation.",
    });
    setSelected("custom");
    setError(false);
    setPrompt("");
  }

  return (
    <>
      <div className="scenario-header">
        <div>
          <div className="scenario-title">
            <h1>Scenario Lab</h1>
            <span className="mode">
              {simulated ? "Simulated data" : "Live starting values"}
            </span>
          </div>
          <p>
            Explore how assumptions change the index. These paths are
            hypothetical and do not predict returns.
          </p>
        </div>
        <div className="scenario-actions">
          <Button variant="ghost" onClick={reset}>
            <RotateCcw /> Reset
          </Button>
          <Button
            onClick={() => download(runs, time, transition, simulated, start)}
          >
            <Download /> Export CSV
          </Button>
        </div>
      </div>
      <div className="scenario-grid" style={tint(active.id)}>
        <div className="scenario-left">
          <section id="paths" className="panel scenario-results">
            <div className="scenario-toolbar">
              <h2>Index paths</h2>
              <div
                className="switch"
                role="group"
                aria-label="Simulation horizon"
              >
                {horizons.map((n) => (
                  <button
                    key={n}
                    aria-pressed={days === n}
                    onClick={() => setDays(n)}
                  >
                    {n === 1 ? "24H" : n + "D"}
                  </button>
                ))}
              </div>
            </div>
            <div
              className="scenario-summary"
              aria-live="polite"
              aria-atomic="true"
            >
              <div>
                <p>
                  {active.name} · After {duration(days)}
                </p>
                <div className="scenario-score">
                  <strong>{active.endScore.toFixed(2)}</strong>
                  <span>{signed(active.change)} pts</span>
                </div>
              </div>
              <div className="scenario-anchor">
                <p>Start · {dateLabel(time, true)}</p>
                <b>{active.startScore.toFixed(2)}</b>
              </div>
            </div>
            <div className="scenario-caption">
              <span>{active.classification}</span>
              <label>
                <input
                  type="checkbox"
                  checked={compare}
                  onChange={(e) => setCompare(e.target.checked)}
                />{" "}
                Compare paths
              </label>
            </div>
            <ScenarioChart
              history={past}
              runs={runs}
              active={active}
              days={days}
              compare={compare}
            />
            <p className="scenario-axis-note">
              {past.length > 0 && "Recent sessions use a separate time scale. "}
              Dashed lines show hypothetical paths.
            </p>
            <div
              className="scenario-choices"
              role="group"
              aria-label="Choose a scenario"
            >
              {runs.map((r) => (
                <button
                  key={r.id}
                  onClick={() => {
                    setSelected(r.id);
                    setError(false);
                    setPrompt("");
                  }}
                  aria-pressed={r.id === active.id}
                  style={tint(r.id)}
                >
                  <span>
                    <i />
                    {r.name}
                  </span>
                  <b>{r.endScore.toFixed(2)}</b>
                </button>
              ))}
            </div>
            <p className="scenario-description">{active.description}</p>
          </section>
          <section className="panel scenario-question">
            <h2>What if…</h2>
            <p>
              Pick an example or enter changes in factor points. Each example
              loads editable assumptions.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                apply(prompt);
              }}
            >
              <input
                aria-label="Scenario question or factor changes"
                value={prompt}
                maxLength={320}
                placeholder="Market stress +20, liquidity stress +10"
                onChange={(e) => {
                  setPrompt(e.target.value);
                  setError(false);
                }}
              />
              <Button type="submit" variant="default">
                Apply
              </Button>
            </form>
            <div className="scenario-examples">
              {examples.map((text) => (
                <button
                  key={text}
                  onClick={() => {
                    setPrompt(text);
                    apply(text);
                  }}
                >
                  {text}
                </button>
              ))}
            </div>
            {error && (
              <p role="alert">
                Use one of the four examples or a factor name with a signed
                whole number, such as “Market stress +20”. Your simulation is
                unchanged.
              </p>
            )}
          </section>
        </div>
        <section className="panel scenario-factors">
          <h2>
            <SlidersHorizontal /> Factor assumptions
          </h2>
          <label className="scenario-transition">
            Time to full effect
            <select
              value={transition}
              onChange={(e) => setTransition(Number(e.target.value) as Horizon)}
            >
              {horizons.map((n) => (
                <option key={n} value={n}>
                  {duration(n)}
                </option>
              ))}
            </select>
          </label>
          <p>
            {days < transition
              ? "Only " +
                ((100 * days) / transition).toFixed(1) +
                "% of each shift takes effect in this window."
              : "Factors move evenly to their targets, then hold steady."}{" "}
            Targets stay within 0–100.
          </p>
          {labels.map((label, i) => {
            const delta = active.deltas[i];
            const limited = start[i] + delta < 0 || start[i] + delta > 100;
            return (
              <label key={label} className="scenario-factor">
                <span>
                  {label}
                  <b>
                    {delta > 0 ? "+" : ""}
                    {delta} pts
                  </b>
                </span>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={1}
                  value={delta}
                  aria-label={label + " change"}
                  aria-valuetext={delta + " factor points"}
                  onChange={(e) => adjust(i, Number(e.target.value))}
                />
                <small>
                  <span>
                    {start[i].toFixed(2)} → {active.targets[i].toFixed(2)}
                    {limited && " (capped)"}
                  </span>
                  <span>{weights[i] * 100}% weight</span>
                </small>
              </label>
            );
          })}
          <div className="scenario-impact" role="status">
            <strong>
              {active.name} · {active.endScore.toFixed(2)} after{" "}
              {duration(days)}
            </strong>
            <p>
              {active.impacts[biggest] === 0
                ? "All factors stay at their starting levels."
                : labels[biggest] +
                  " has the largest effect, contributing " +
                  signed(active.impacts[biggest]) +
                  " index points."}
            </p>
            <a href="#paths">
              <ArrowUp size={15} /> View paths
            </a>
          </div>
        </section>
      </div>
      {replay && (
        <section className="panel scenario-replay">
          <div>
            <h2>
              <History /> Earlier simulated periods
            </h2>
            <p>
              Non-overlapping periods of {duration(days)} that began within five
              points of {active.startScore.toFixed(2)}. These comparisons use
              synthetic data only.
            </p>
          </div>
          {replay.count > 0 ? (
            <dl>
              <div>
                <dt>Matches</dt>
                <dd>{replay.count}</dd>
              </div>
              <div>
                <dt>Median change</dt>
                <dd>{signed(replay.median!)} pts</dd>
              </div>
              <div>
                <dt>Range of changes</dt>
                <dd>
                  {signed(replay.low!)} to {signed(replay.high!)} pts
                </dd>
              </div>
            </dl>
          ) : (
            <p>No matching periods with complete endpoints.</p>
          )}
        </section>
      )}
      <Link className="scenario-method" href="/methodology#scenarios">
        How the simulation works ↗
      </Link>
    </>
  );
}
