"use client";
import { useState } from "react";
import { band, bands } from "@/lib/scoring/model";
const colors = ["#37d7a3", "#9bdf73", "#ffda65", "#ff9e4e", "#ff6379"];
export const tone = (n: number | null) =>
  n === null ? "var(--muted)" : colors[Math.min(4, Math.floor(n / 20))];
export function Gauge({
  score,
  caption,
  interactive = true,
  percentile = false,
}: {
  score: number | null;
  caption?: string;
  interactive?: boolean;
  percentile?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const pos = (n: number, r: number) => {
    const a = ((150 + n * 2.4) * Math.PI) / 180;
    return [
      +(180 + r * Math.cos(a)).toFixed(3),
      +(161 + r * Math.sin(a)).toFixed(3),
    ];
  };
  const path = (a: number, b: number, r: number) =>
    "M" +
    pos(a, r).join(" ") +
    " A" +
    r +
    " " +
    r +
    " 0 0 1 " +
    pos(b, r).join(" ");
  const pointer = pos(score ?? 0, 126);
  return (
    <svg
      className="gauge"
      viewBox="0 0 360 242"
      role="img"
      aria-label={
        (percentile ? "OFR stress percentile " : "Score ") +
        (score ?? "unavailable") +
        " " +
        (caption ?? band(score))
      }
      onMouseLeave={() => setHover(null)}
    >
      <defs>
        <radialGradient id="halo">
          <stop offset="0" stopColor={tone(score)} stopOpacity=".09" />
          <stop offset="1" stopColor={tone(score)} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="180" cy="158" r="117" fill="url(#halo)" />
      {colors.map((c, i) => (
        <path
          key={i}
          d={path(i * 20 + 0.42, i * 20 + 19.58, 126)}
          stroke={score === null ? "var(--edge)" : c}
          strokeWidth={hover === i ? 14 : 11}
          strokeLinecap="butt"
          fill="none"
          opacity={hover === null || hover === i ? 1 : 0.46}
          onMouseEnter={() => interactive && setHover(i)}
        >
          <title>
            {percentile ? `Percentile ${i * 20}–${i * 20 + 20}` : bands[i]}
          </title>
        </path>
      ))}
      {Array.from({ length: 101 }, (_, n) => {
        const [x1, y1] = pos(n, 113),
          [x2, y2] = pos(n, n % 5 ? 108 : 103);
        return (
          <line
            key={n}
            {...{ x1, y1, x2, y2 }}
            stroke={n % 5 ? "var(--edge2)" : "var(--muted)"}
            strokeWidth={n % 5 ? 1 : 1.4}
          />
        );
      })}
      {[0, 20, 40, 60, 80, 100].map((n) => {
        const [x, y] = pos(n, 149);
        return (
          <text
            key={n}
            x={x}
            y={y + 4}
            textAnchor="middle"
            fill="var(--muted)"
            fontSize="12"
            fontWeight="500"
          >
            {n}
          </text>
        );
      })}
      {score !== null && (
        <g>
          <circle
            cx={pointer[0]}
            cy={pointer[1]}
            r="13"
            fill={tone(score)}
            opacity=".27"
          />
          <circle
            cx={pointer[0]}
            cy={pointer[1]}
            r="8"
            fill="#141825"
            stroke="white"
            strokeWidth="3.5"
          />
          <circle cx={pointer[0]} cy={pointer[1]} r="3" fill={tone(score)} />
        </g>
      )}
      <text
        x="180"
        y="165"
        textAnchor="middle"
        letterSpacing="-4"
        fontSize="67"
        fontWeight="650"
        fill="var(--text)"
      >
        {score === null ? "—" : Math.round(score)}
      </text>
      <text
        x="180"
        y="191"
        textAnchor="middle"
        fill="var(--muted)"
        fontSize="13"
        fontWeight="500"
      >
        {hover === null
          ? percentile
            ? "percentile · 252 sessions"
            : "/ 100"
          : hover * 20 + " – " + (hover === 4 ? 100 : hover * 20 + 19)}
      </text>
      <text
        x="180"
        y="224"
        textAnchor="middle"
        fill={
          percentile
            ? "var(--soft)"
            : hover === null
              ? tone(score)
              : colors[hover]
        }
        fontWeight="600"
        fontSize="16"
      >
        {hover === null ? (caption ?? band(score)) : bands[hover]}
      </text>
    </svg>
  );
}
