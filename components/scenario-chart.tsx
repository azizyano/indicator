"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Horizon, PresetId, simulate } from "@/lib/scoring/scenarios";
import { dateLabel } from "./charts";

export type ScenarioId = PresetId | "custom";
export type ScenarioRun = ReturnType<typeof simulate> & {
  id: ScenarioId;
  name: string;
  deltas: number[];
  description: string;
};
export type Observation = { time: string; score: number | null };
const color = (id: ScenarioId) => "var(--path-" + id + ")";

// The two sections have separate horizontal scales. Keep the recent sessions
// readable even when the selected scenario lasts for just 24 hours.
const futureWidth = 20;
export function ScenarioChart({
  history,
  days,
  runs,
  active,
  compare,
}: {
  history: Observation[];
  days: Horizon;
  runs: ScenarioRun[];
  active: ScenarioRun;
  compare: boolean;
}) {
  const past = history.slice(-8);
  const origin = past.length;
  const shown = compare
    ? [...runs.filter((r) => r !== active), active]
    : [active];
  const data = [
    ...past.map((p, i) => ({
      x: i,
      history: p.score,
      label: dateLabel(p.time, true),
    })),
    ...active.path.map(({ day }, i) => ({
      x: origin + (futureWidth * day) / days,
      history: i === 0 ? active.startScore : null,
      label:
        i === 0
          ? "Start"
          : days === 1
            ? "+" + Math.round(day * 24) + "h"
            : "Day " + day,
      ...Object.fromEntries(shown.map((run) => [run.id, run.path[i].score])),
    })),
  ];
  const end = origin + futureWidth;
  const tickLabels = new Map([
    ...(origin ? [[0, "Past"] as const] : []),
    [origin, "Start"] as const,
    [
      origin + futureWidth / 2,
      days === 1 ? "+12h" : "+" + days / 2 + "d",
    ] as const,
    [end, days === 1 ? "+24h" : "+" + days + "d"] as const,
  ]);
  return (
    <div
      className="scenario-plot"
      aria-label="Recent scores and hypothetical index paths"
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart
          data={data}
          margin={{ top: 10, left: 0, right: 22, bottom: 0 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="var(--grid)"
            strokeDasharray="3 5"
          />
          <XAxis
            type="number"
            dataKey="x"
            domain={[0, end]}
            ticks={[...tickLabels.keys()]}
            tickFormatter={(x) => tickLabels.get(x) ?? ""}
            interval={0}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            tickMargin={10}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 20, 40, 60, 80, 100]}
            width={31}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <ReferenceArea
            x1={origin}
            x2={end}
            fill="var(--purple)"
            fillOpacity={0.045}
          />
          <ReferenceLine
            x={origin}
            stroke="var(--muted)"
            strokeDasharray="3 4"
          />
          <Tooltip
            isAnimationActive={false}
            labelFormatter={(_, items) => items[0]?.payload.label}
            formatter={(value) => Number(value).toFixed(2)}
            cursor={{ stroke: "var(--muted)", strokeDasharray: "3 3" }}
            contentStyle={{
              background: "var(--surface)",
              borderColor: "var(--edge2)",
              borderRadius: 10,
              fontSize: 12,
            }}
          />
          <Line
            type="linear"
            dataKey="history"
            name="SwanClock"
            stroke="var(--purple)"
            strokeWidth={2.6}
            dot={false}
            isAnimationActive={false}
          />
          {shown.map((r) => (
            <Line
              key={r.id}
              type="linear"
              dataKey={r.id}
              name={r.name}
              stroke={color(r.id)}
              strokeWidth={r === active ? 3 : 1.8}
              strokeDasharray={r === active ? "7 4" : "4 4"}
              dot={false}
              isAnimationActive={false}
            />
          ))}
          <ReferenceDot
            x={origin}
            y={active.startScore}
            r={4.5}
            fill="var(--purple)"
            stroke="var(--surface)"
            strokeWidth={2}
          />
          {shown.map((r) => (
            <ReferenceDot
              key={r.id}
              x={end}
              y={r.endScore}
              r={r === active ? 5.5 : 3.5}
              fill={color(r.id)}
              stroke="var(--surface)"
              strokeWidth={1.5}
              ifOverflow="visible"
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
