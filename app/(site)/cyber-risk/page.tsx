import Link from "next/link";
import { z } from "zod";
import { Gauge } from "@/components/gauge";
import { InfoTip, CopyButton } from "@/components/common";
import { Button } from "@/components/ui/button";
import { CyberHistory } from "@/components/cyber-history";
import { CyberTimeline, InfrastructureStatus } from "@/components/cyber";
import { RefreshClock } from "@/components/refresh-clock";
import { SourceFreshness, utcLabel } from "@/components/source-freshness";
import { readCyber } from "@/lib/data/cyber-read";
import { env, origin } from "@/lib/security/env";
import { quantumWatch } from "@/lib/scoring/cyber-market";
import { read } from "@/lib/data/read";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Cyber Risk",
  description:
    "Experimental Cyber Stress Index and verified public infrastructure reports.",
};
const display = (n: number | null | undefined, suffix = "") =>
  n == null ? "—" : n.toFixed(1) + suffix;
export default async function CyberPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const query = await searchParams;
  const parsed = z.iso.date().safeParse(query.date);
  const date = parsed.success ? parsed.data : undefined;
  const view = await readCyber(date);
  const { point, metrics, components, events, sources } = view;
  const sampleDate = point?.time.slice(0, 10) ?? date;
  const url =
    origin() + "/cyber-risk" + (sampleDate ? "?date=" + sampleDate : "");
  const experimental =
    env().CSI_SWANCLOCK_COMPARISON && point?.smoothed != null
      ? await read()
      : null;
  // Treat CSI as an alternative technology proxy in the comparison only.
  // Redundant news and technology signals are not added together.
  const candidate =
    experimental &&
    experimental.point.score !== null &&
    point &&
    experimental.point.time.slice(0, 10) === point.time.slice(0, 10) &&
    experimental.point.factors[3] !== null &&
    experimental.mode === "live"
      ? experimental.point.score +
        0.15 * ((point.smoothed ?? 0) - experimental.point.factors[3])
      : null;
  return (
    <>
      {!date && <RefreshClock published />}
      <div className="heading">
        <div>
          <h1>Cyber Risk</h1>
          <span className="mode">Experimental</span>
        </div>
        <div className="index-controls">
          <form className="cyber-date">
            <label htmlFor="cyber-date">Observation date</label>
            <input
              type="date"
              id="cyber-date"
              name="date"
              defaultValue={sampleDate}
              max={new Date().toISOString().slice(0, 10)}
              required
            />
            <Button type="submit" variant="outline">
              View
            </Button>
          </form>
          {date && (
            <Link className="accent" href="/cyber-risk">
              Latest
            </Link>
          )}
          <CopyButton label="Copy snapshot link" value={url} />
        </div>
      </div>
      {query.date && !parsed.success && (
        <p className="notice">Choose a valid observation date.</p>
      )}
      <div className="hero">
        <section className="panel dial">
          <h2>
            Cyber Stress Index{" "}
            <InfoTip text="This experimental score tracks operational and policy pressure. It cannot estimate the probability of an attack." />
          </h2>
          <Gauge
            score={point?.smoothed ?? null}
            caption={point?.classification ?? "Insufficient data"}
            interactive={false}
          />
          <p className="dial-bottom">
            {view.lastSampleAt
              ? (point?.reconstructed ? "Reconstructed · " : "") +
                utcLabel(view.lastSampleAt)
              : "Awaiting a published sample"}
          </p>
        </section>
        <CyberHistory history={view.history} />
      </div>
      <section className="panel list cyber-summary">
        <h2>Daily summary</h2>
        <p>{view.summary}</p>
        <dl className="cyber-metrics">
          {[
            ["1-day change", display(metrics?.change24h, " pts")],
            ["7-day change", display(metrics?.change7d, " pts")],
            ["30-day change", display(metrics?.change30d, " pts")],
            ["Momentum", display(metrics?.momentum, " pts/day")],
            ["Acceleration", display(metrics?.acceleration)],
            ["Historical percentile", display(metrics?.percentile)],
            ["Confidence", display(point?.confidence, " / 100")],
            ["Model weight covered", display(point?.coverage, "%")],
            [
              "Operators with confirmed attacks",
              point?.signals.I == null ? "—" : String(point.confirmed),
            ],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {env().CSI_SWANCLOCK_COMPARISON && (
          <p>
            Experimental SwanClock technology-factor comparison ·{" "}
            {display(candidate)}
          </p>
        )}
      </section>
      <div className="twocol">
        <section className="panel list contribution">
          <h2>Component breakdown</h2>
          {components.map((c) => (
            <div className="factor" key={c.id}>
              <span>{c.name}</span>
              <span className="muted">
                {Math.round(c.weight * 100)}% weight
              </span>
              <strong>{c.value === null ? "—" : c.value.toFixed(1)}</strong>
            </div>
          ))}
          <p>
            Missing component values are withheld.{" "}
            <Link className="accent" href="/methodology#cyber">
              CSI methodology ↗
            </Link>
          </p>
        </section>
        <InfrastructureStatus sources={sources} />
        <CyberTimeline
          title="Infrastructure incident timeline"
          events={events.filter(
            (e) => e.kind === "outage" || e.kind === "infrastructure",
          )}
          empty="No records for this period from the connected sources."
        />
        <CyberTimeline
          title="Government emergency activity"
          events={view.advisories.filter((e) => e.kind === "directive")}
          empty="No verified original CISA emergency directives are available from the connected source."
        />
        <CyberTimeline
          title="Quantum transition monitor"
          events={view.advisories.filter((e) => e.kind === "pqc")}
          empty="No matching NIST post-quantum transition announcements in the collected window."
        />
        <section className="panel list">
          <h2>Cybersecurity versus Nasdaq</h2>
          <p>
            Relative strength is unavailable pending a historical equity feed
            with public display rights.
          </p>
          <p>Cybersecurity benchmarks · HACK, CIBR, BUG, QQQ, SPY</p>
          <p>Quantum market watch · {quantumWatch.join(", ")}</p>
        </section>
      </div>
      <section className="panel list">
        <h2>Cyber source health</h2>
        {sources.map((source) => (
          <details key={source.id}>
            <summary>
              {source.name} · Last successful check{" "}
              {utcLabel(source.lastSuccessfulFetch)}
            </summary>
            <SourceFreshness health={source} />
            <a className="accent" href={source.link}>
              Official source ↗
            </a>
          </details>
        ))}
      </section>
    </>
  );
}
