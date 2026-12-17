import { Mode } from "@/components/common";
import { read } from "@/lib/data/read";
import registry from "@/lib/data/registry.json";
import { getMarkets } from "@/lib/data/markets";
import { RefreshClock } from "@/components/refresh-clock";
export const dynamic = "force-dynamic";
export const metadata = { title: "Source status" };
export default async function Page() {
  const [d, markets] = await Promise.all([read(), getMarkets()]);
  return (
    <>
      <div className="heading">
        <div>
          <h1>Data sources</h1>
        </div>
      </div>
      <RefreshClock hourly />
      <section className="panel list market-pending">
        <h2>Published market data</h2>
        <p>
          Observation dates reflect market sessions or release times. Check
          times record when SwanClock retrieved the data. Click a source for
          details.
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
              <p>
                Last successful check {feed.checkedAt ?? "unavailable"} ·{" "}
                {info.freeLimits}
              </p>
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
