"use client";
import Link from "next/link";
import { GitFork } from "lucide-react";
import { Button } from "./ui/button";
import {
  Area,
  ComposedChart,
  Line,
  CartesianGrid,
  ResponsiveContainer,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useId, useState } from "react";
import { mean, round } from "@/lib/indicators/math";
import type { Point } from "@/lib/scoring/model";
import { InfoTip } from "./common";
export type Row = { date: string; value: number; baseline?: number };
type PlotRow = Omit<Row, "value"> & { value: number | null };
export function dateLabel(time: string, year = false) {
  return new Date(time).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: year ? "numeric" : undefined,
    timeZone: "UTC",
  });
}
export function Plot({
  rows,
  main = "SwanClock",
  comparison = "7-session average",
  mini = false,
  percent = false,
  stress = false,
  scoreMax = 100,
}: {
  rows: PlotRow[];
  main?: string;
  comparison?: string;
  mini?: boolean;
  percent?: boolean;
  stress?: boolean;
  scoreMax?: number;
}) {
  const id = "gradient" + useId().replace(/[^a-z0-9]/gi, "");
  const [average, setAverage] = useState(true);
  if (!rows.length)
    return <div className="empty">No observations in this period</div>;
  const ticks = Array.from(
    { length: Math.min(rows.length, rows.length > 20 ? 6 : 4) },
    (_, i) =>
      rows[
        Math.round(
          (i * (rows.length - 1)) /
            (Math.min(rows.length, rows.length > 20 ? 6 : 4) - 1 || 1),
        )
      ].date,
  );
  const hasAverage = rows.some((r) => r.baseline !== undefined);
  return (
    <>
      {!mini && !percent && (
        <div className="legend">
          <span>
            <i />
            {main}
          </span>
          {hasAverage && (
            <button onClick={() => setAverage(!average)} aria-pressed={average}>
              <i />
              {comparison}
            </button>
          )}
        </div>
      )}
      <div
        style={{ height: mini ? 70 : undefined }}
        className={mini ? "" : "plot"}
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart
            data={rows}
            margin={
              mini
                ? { left: 3, right: 5, top: 5, bottom: 0 }
                : { left: 0, right: 20, top: 10, bottom: 0 }
            }
          >
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#956cff" stopOpacity={0.42} />
                <stop offset="100%" stopColor="#7852fe" stopOpacity={0.015} />
              </linearGradient>
            </defs>
            {!mini && (
              <CartesianGrid
                vertical={false}
                stroke="var(--grid)"
                strokeDasharray="4 4"
              />
            )}
            <XAxis
              dataKey="date"
              hide={mini}
              tickFormatter={(v) => dateLabel(v)}
              ticks={ticks}
              interval="preserveStartEnd"
              tickLine={false}
              axisLine={false}
              tickMargin={12}
              height={33}
              minTickGap={12}
              tick={{ fontSize: 11, fill: "var(--muted)" }}
            />
            <YAxis
              hide={mini}
              width={percent || stress ? 56 : 36}
              tickMargin={10}
              domain={percent || stress ? ["auto", "auto"] : [0, scoreMax]}
              ticks={
                percent || stress
                  ? undefined
                  : Array.from({ length: 6 }, (_, i) => (scoreMax * i) / 5)
              }
              tickFormatter={percent ? (value) => value + "%" : undefined}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "var(--muted)" }}
            />
            {stress && (
              <ReferenceLine
                y={0}
                stroke="var(--muted)"
                strokeDasharray="5 5"
              />
            )}
            <Tooltip
              formatter={
                percent ? (value) => Number(value).toFixed(2) + "%" : undefined
              }
              cursor={{ stroke: "var(--muted)", strokeDasharray: "4 4" }}
              labelFormatter={(v) => dateLabel(String(v), true)}
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--edge)",
                borderRadius: 10,
                fontSize: 12,
              }}
            />
            <Area
              baseValue={stress ? "dataMin" : undefined}
              name={main}
              dataKey="value"
              type="monotone"
              stroke="var(--purple)"
              strokeWidth={2.6}
              fill={"url(#" + id + ")"}
              isAnimationActive={false}
              dot={(p: { cx?: number; cy?: number; index?: number }) =>
                p.index === rows.length - 1 && rows[p.index].value !== null ? (
                  <g key={p.index}>
                    <circle
                      cx={p.cx}
                      cy={p.cy}
                      r="9"
                      fill="#a287ff"
                      opacity=".2"
                    />
                    <circle
                      cx={p.cx}
                      cy={p.cy}
                      r="4.5"
                      fill="#aa8aff"
                      stroke="var(--surface)"
                      strokeWidth="1.6"
                    />
                  </g>
                ) : (
                  <g key={p.index} />
                )
              }
              activeDot={{ r: 5 }}
            />
            {hasAverage && average && (
              <Line
                name={comparison}
                dataKey="baseline"
                type="monotone"
                stroke="var(--average)"
                dot={false}
                isAnimationActive={false}
                strokeWidth={1.7}
                strokeDasharray="5 5"
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
export function History({
  series,
  observations,
}: {
  series: Point[];
  observations?: Row[];
}) {
  const [days, setDays] = useState(90);
  const valid = series.filter((p) => p.score !== null);
  const end = Date.parse(
    observations?.at(-1)?.date ?? valid.at(-1)?.time ?? "",
  );
  const rows = (
    observations ??
    valid.map((p, i) => ({
      date: p.time,
      value: p.score!,
      baseline:
        i >= 6
          ? round(mean(valid.slice(i - 6, i + 1).map((r) => r.score!)))
          : undefined,
    }))
  ).filter((r) => Date.parse(r.date) > end - days * 864e5);
  return (
    <section className="panel history">
      <div className="history-tools">
        <h2>
          {observations ? "Global stress" : "Risk history"}{" "}
          <InfoTip
            text={
              observations
                ? "OFR Financial Stress Index in its original units. Zero is average. Positive values indicate above-average stress. The Scenario Lab uses a separate SwanClock baseline."
                : "Daily scores and a trailing seven-session average. Select the dashed legend to hide the average."
            }
          />
        </h2>
        <Button asChild variant="default" className="simulate-link">
          <Link
            href="/scenarios"
            title={
              observations ? "Opens a separate SwanClock simulation" : undefined
            }
          >
            <GitFork aria-hidden="true" />
            Simulate the future
          </Link>
        </Button>
        <div className="switch">
          {[
            [7, "7D"],
            [30, "1M"],
            [90, "3M"],
            [365, "1Y"],
          ].map(([n, label]) => (
            <button
              key={n}
              aria-pressed={days === n}
              onClick={() => setDays(Number(n))}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <Plot
        rows={rows}
        stress={!!observations}
        main={observations ? "OFR Financial Stress Index" : undefined}
      />
    </section>
  );
}
export function Spark({ values, color }: { values: number[]; color: string }) {
  const id = useId().replace(/[^a-z0-9]/gi, "");
  if (values.length < 2) return null;
  const low = Math.min(...values),
    range = Math.max(...values) - low || 1;
  const pts = values.map((v, i) => [
    (i * 128) / (values.length - 1 || 1),
    38 - ((v - low) * 33) / range,
  ]);
  const path = pts
    .map(([x, y], i) => {
      if (!i) return "M0 " + y;
      const [px, py] = pts[i - 1],
        mid = (px + x) / 2;
      return " C" + mid + " " + py + " " + mid + " " + y + " " + x + " " + y;
    })
    .join("");
  return (
    <svg
      viewBox="0 0 132 50"
      preserveAspectRatio="none"
      className="spark"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".27" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={path + "L128 50H0Z"} fill={"url(#" + id + ")"} />
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx="128" cy={pts.at(-1)![1]} r="2.8" fill={color} />
    </svg>
  );
}
