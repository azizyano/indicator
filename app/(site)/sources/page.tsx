import { Mode } from "@/components/common";
import { read } from "@/lib/data/read";
import registry from "@/lib/data/registry.json";
import { getMarkets } from "@/lib/data/markets";
import { RefreshClock } from "@/components/refresh-clock";
import { SourceFreshness, utcLabel } from "@/components/source-freshness";
import { getArchive, checkArchive } from "@/lib/data/archive";
import { readCyber } from "@/lib/data/cyber-read";
import Link from "next/link";
export const dynamic = "force-dynamic";
export const metadata = { title: "Source status" };
export default async function Page() {
  const [d, markets, archive, cyber] = await Promise.all([
    read(),
    getMarkets(),
    getArchive(),
    readCyber(),
  ]);
  const publication = checkArchive(archive);
  return (
    <>
      <div className="heading">
        <div>
          <h1>Data sources</h1>
        </div>
      </div>
      <RefreshClock published />
      <section className="panel list market-pending">
        <h2>Published market data</h2>
        <p>
          Archive published {utcLabel(publication.publishedAt)} ·{" "}
          {publication.status}.{" "}
          <Link className="accent" href="/api/sources/status" prefetch={false}>
            Source status JSON ↗
          </Link>
        </p>
        {Object.entries(markets).map(([id, feed]) => {
          const info = registry.find((r) => r.id === id)!;
          return (
            <details key={id}>
              <summary>
                {info.name} ·{" "}
                {feed.status === "ok"
                  ? "Available"
                  : feed.status === "stale"
                    ? "Delayed"
                    : "Unavailable"}{" "}
                · {feed.observedAt?.slice(0, 10) ?? "—"}
              </summary>
              <p>
                {info.scope} · {info.frequency}
              </p>
              <SourceFreshness health={feed.health} />
              <p>{info.redistribution}.</p>
              <a className="accent" href={info.docs}>
                Official documentation ↗
              </a>
              <a className="accent" href={feed.source}>
                Source feed ↗
              </a>
            </details>
          );
        })}
      </section>
      <section className="panel list market-pending">
        <h2>Cyber Risk sources</h2>
        {cyber.sources.map((source) => (
          <details key={source.id}>
            <summary>
              {source.name} · {source.status}
            </summary>
            <SourceFreshness health={source} />
            <a className="accent" href={source.link}>
              Official source ↗
            </a>
          </details>
        ))}
      </section>
      <section className="panel list">
        <div className="row">
          <h2>SwanClock Index</h2>
          <Mode demo={d.mode === "simulated"} />
        </div>
        <p>
          {d.mode === "simulated"
            ? "All six index factors are simulated. No published inputs are used in this score."
            : "Database " +
              d.database +
              " · " +
              d.point.coverage +
              "% global factor coverage."}{" "}
          This list describes the index ingestion worker separately from the
          dashboard feeds above.
        </p>
        {registry
          .filter((r) => r.status !== "dashboard")
          .map((r) => {
            const s = d.sources.find((p) => p.id === r.id);
            return (
              <details key={r.id}>
                <summary>
                  {r.name}{" "}
                  <span className="float-right muted">
                    {s?.state ??
                      (r.status === "integrated" ? "pending" : r.status)}
                  </span>
                </summary>
                <p>
                  {r.scope} · {r.frequency} · {r.history}
                </p>
                <p>
                  Observed {s?.observed ?? "—"} · Last successful poll{" "}
                  {s?.success ?? "—"}
                </p>
                <p>
                  {r.redistribution}. {r.freeLimits}.
                </p>
                <a className="accent" href={r.docs}>
                  Official documentation ↗
                </a>
              </details>
            );
          })}
      </section>
    </>
  );
}
