import Link from "next/link";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { readCyber } from "@/lib/data/cyber-read";
import { statusLabels } from "@/lib/data/freshness";
import { utcLabel } from "./source-freshness";
import type { CyberEvent } from "@/lib/data/archive-format";

export async function CyberCard() {
  const { point, lastSampleAt } = await readCyber();
  return (
    <section className="panel cyber-card">
      <h2>
        <ShieldCheck aria-hidden="true" />
        Cyber Stress Index
      </h2>
      <p>
        {point?.smoothed == null
          ? "Insufficient data"
          : point.smoothed.toFixed(1) + " / 100 · " + point.classification}
        {lastSampleAt && " · " + utcLabel(lastSampleAt)}
      </p>
      <Link className="accent" href="/cyber-risk">
        View Cyber Risk <ArrowUpRight aria-hidden="true" size={15} />
      </Link>
    </section>
  );
}

const labels: Record<CyberEvent["cause"], string> = {
  confirmed_cyber: "Confirmed cyber incident",
  technical: "Technical failure",
  maintenance: "Scheduled maintenance",
  unknown: "Cause unconfirmed",
};
export function CyberTimeline({
  title,
  events,
  empty,
}: {
  title: string;
  events: CyberEvent[];
  empty: string;
}) {
  return (
    <section className="panel list releases">
      <h2>{title}</h2>
      {events.length === 0 && <p>{empty}</p>}
      {events.slice(0, 8).map((event) => (
        <a
          className="market-news"
          key={event.source + event.id}
          href={event.url}
          target="_blank"
          rel="noreferrer"
        >
          <time dateTime={event.published}>
            {utcLabel(event.published)} · {event.source}
          </time>
          <span>{event.title} ↗</span>
          {["infrastructure", "outage"].includes(event.kind) && (
            <span className="muted">{labels[event.cause]}</span>
          )}
        </a>
      ))}
    </section>
  );
}
export function InfrastructureStatus({
  sources,
}: {
  sources: Awaited<ReturnType<typeof readCyber>>["sources"];
}) {
  return (
    <section className="panel list">
      <h2>Infrastructure availability</h2>
      {sources
        .filter((s) =>
          ["cloudflare", "google", "github", "vercel", "aws", "azure"].includes(
            s.id,
          ),
        )
        .map((s) => (
          <div key={s.id} className="factor cyber-health">
            <a className="accent" href={s.link}>
              {s.name} ↗
            </a>
            <span>
              {s.active === null
                ? "See status page"
                : s.active + " reported active"}{" "}
              · {statusLabels[s.status]}
            </span>
          </div>
        ))}
      <p className="muted">
        Activity reflects the scope of each public feed. Providers may share
        dependencies.
      </p>
    </section>
  );
}
