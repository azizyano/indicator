import Link from "next/link";
import {
  ArrowUpRight,
  ChevronRight,
  ArrowDownRight,
  ChartNoAxesCombined,
  AudioLines,
  ShieldCheck,
  Activity,
  Newspaper,
  Sparkles,
  ChartColumnDecreasing,
  GitCompareArrows,
  TrendingUp,
} from "lucide-react";
import type { Dataset } from "@/lib/data/read";
import { labels, weights, type Point } from "@/lib/scoring/model";
import { round } from "@/lib/indicators/math";
import { InfoTip, Empty } from "./common";
import { Spark } from "./charts";
export const signed = (n: number, digits = 1) =>
  (n > 0 ? "+" : "") + n.toFixed(digits);
export function factors(p: Point) {
  return p.factors
    .map((v, i) => ({
      label: labels[i],
      value: v,
      weight: weights[i],
      points: v === null ? null : round(weights[i] * v),
      i,
    }))
    .sort((a, b) => (b.points ?? 0) - (a.points ?? 0));
}
export function reason(series: Point[]) {
  const last = series.at(-1),
    prev = series.at(-2);
  if (last?.score == null || prev?.score == null)
    return "A comparison needs two complete observations.";
  const changes = last.factors
    .map((v, i) => ({
      label: labels[i],
      diff: weights[i] * (v! - prev.factors[i]!),
    }))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  return (
    changes
      .slice(0, 2)
      .map((c) => c.label + " contributed " + signed(c.diff) + " points")
      .join(". ") + "."
  );
}
export function Metrics({ data }: { data: Dataset }) {
  const cards = [
    {
      title: "Surprise Index",
      color: "var(--purple)",
      icon: Activity,
      get: (s: Point) => s.surprise,
      info: "Percentile of market and narrative anomalies against prior sessions. High surprise can occur in rising markets.",
    },
    {
      title: "Risk momentum",
      color: "var(--cyan)",
      icon: TrendingUp,
      get: (s: Point) => s.momentum?.velocity ?? null,
      info: "Average score change in points per session over the latest three observations.",
    },
    {
      title: "Narrative shock",
      color: "var(--orange)",
      icon: AudioLines,
      get: (s: Point) => s.narrative,
      info: "News intensity, novelty, severity and breadth after deduplication.",
    },
    {
      title: "Data confidence",
      color: "var(--green)",
      icon: ShieldCheck,
      get: (s: Point) => s.confidence,
      info: "Coverage and quality of inputs. Unknown model performance and agreement receive no credit.",
    },
  ];
  return (
    <div className="metrics">
      {cards.map(({ title, color, icon: Icon, get, info }, i) => {
        const value = get(data.point),
          values = data.series
            .slice(-26)
            .map(get)
            .filter((x): x is number => x !== null);
        const change =
          value !== null && values.length > 1
            ? round(value - values.at(-2)!)
            : null;
        return (
          <section className="panel metric" key={title}>
            <h3>
              <Icon color={color} />
              {title}
              <InfoTip text={info} />
            </h3>
            <div className="row">
              <strong>
                {value === null
                  ? "—"
                  : i === 1
                    ? signed(value)
                    : Math.round(value)}
                <small>
                  {value === null
                    ? ""
                    : i === 3
                      ? "%"
                      : i === 1
                        ? " pts"
                        : " / 100"}
                </small>
              </strong>
              <Spark values={values} color={color} />
            </div>
            <p>
              {change === null ? (
                "Change unavailable"
              ) : (
                <>
                  <span
                    className={
                      change === 0
                        ? ""
                        : change > 0
                          ? i === 3
                            ? "positive"
                            : "negative"
                          : i === 3
                            ? "negative"
                            : "positive"
                    }
                  >
                    {change > 0 ? (
                      <ArrowUpRight />
                    ) : change < 0 ? (
                      <ArrowDownRight />
                    ) : null}
                    {signed(change)}
                    {i === 3 ? "%" : ""}
                  </span>{" "}
                  vs prev. session
                </>
              )}
            </p>
          </section>
        );
      })}
    </div>
  );
}
export function Factors({ point }: { point: Point }) {
  const colors = [
    "#9e88ff",
    "#ffb66e",
    "#5cb8fe",
    "#40daba",
    "#f5819c",
    "#919ebc",
  ];
  return (
    <section className="panel list">
      <div className="row">
        <h2>
          <ChartColumnDecreasing />
          Risk drivers
        </h2>
        <Link href="/methodology">
          Weights <ChevronRight />
        </Link>
      </div>
      {point.score === null ? (
        <Empty>All six factors are required for attribution.</Empty>
      ) : (
        factors(point).map((f) => (
          <div className="factor" key={f.label}>
            <span>{f.label}</span>
            <div className="rail">
              <div
                style={{
                  background: colors[f.i],
                  width: (100 * f.points!) / 25 + "%",
                }}
              />
            </div>
            <strong>
              {f.points?.toFixed(1)} <small>pts</small>
            </strong>
          </div>
        ))
      )}
    </section>
  );
}
export function Divergence({ data }: { data: Dataset }) {
  return (
    <section className="panel list">
      <div className="row">
        <h2>
          <GitCompareArrows />
          {data.mode === "live" ? "Yield divergences" : "Market divergences"}
        </h2>
        <Link href="/research">
          Details <ChevronRight />
        </Link>
      </div>
      {!data.pairs.length ? (
        <Empty>No aligned market panel.</Empty>
      ) : (
        <>
          <div className="pair muted">
            <span>Asset pair</span>
            <span>Correlation</span>
            <span>Abs. shift</span>
          </div>
          {data.pairs.slice(0, 5).map((p) => (
            <div className="pair" key={p.a + p.b}>
              <span>
                {p.a} <small>/</small> {p.b}
              </span>
              <span>{signed(p.current, 2)}</span>
              <span className="accent">{p.shift.toFixed(2)}</span>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
export function Developments({
  data,
  count = 5,
}: {
  data: Dataset;
  count?: number;
}) {
  return (
    <section className="panel list">
      <div className="row">
        <h2>
          <Newspaper />
          Latest developments
        </h2>
        <Link href="/sources">
          Sources <ChevronRight />
        </Link>
      </div>
      {data.events.length ? (
        data.events.slice(0, count).map((e) => (
          <div className="story" key={e.id}>
            <div>
              {e.url ? (
                <a href={e.url} rel="noreferrer" target="_blank">
                  {e.title} ↗
                </a>
              ) : (
                e.title
              )}
              <small>
                {e.source} · {e.published.slice(0, 10)} · {e.copies}{" "}
                {e.copies > 1 ? "reports" : "report"}
              </small>
            </div>
            <span>{e.topic}</span>
          </div>
        ))
      ) : (
        <Empty>No recent official announcements.</Empty>
      )}
    </section>
  );
}
export function Evidence({ data }: { data: Dataset }) {
  return (
    <section className="panel list">
      <div className="row">
        <h2>
          <Sparkles />
          AI hypotheses
        </h2>
        <Link href="/research">
          Explore <ChevronRight />
        </Link>
      </div>
      {data.reviews.length ? (
        data.reviews.map((r, i) => (
          <details key={i}>
            <summary>
              {r.hypothesis} · {r.status}
            </summary>
            <p>
              {r.implications} · {r.confidence} confidence
            </p>
            <p>
              {r.alternatives} · {r.gaps}
            </p>
            {(["support", "contradict"] as const).map((k) => (
              <div key={k}>
                <b>
                  {k === "support" ? "Supporting" : "Contradicting"} evidence
                </b>
                {r[k].length ? (
                  r[k].map((c) => (
                    <p key={c.id}>
                      <a href={c.url}>{c.quote}</a>
                    </p>
                  ))
                ) : (
                  <p>None cited</p>
                )}
              </div>
            ))}
          </details>
        ))
      ) : (
        <Empty>
          No independently reviewed hypotheses available. The index operates
          without AI.
        </Empty>
      )}
      <h3>
        <ChartNoAxesCombined />
        Score attribution
      </h3>
      <p>{reason(data.series)}</p>
    </section>
  );
}
