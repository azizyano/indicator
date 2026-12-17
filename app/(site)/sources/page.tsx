import { Mode } from "@/components/common";
import { read } from "@/lib/data/read";
import registry from "@/lib/data/registry.json";
export const dynamic = "force-dynamic";
export const metadata = { title: "Source status" };
export default async function Page() {
  const d = await read();
  return (
    <>
      <div className="heading">
        <div>
          <h1>Data sources</h1>
          <Mode demo={d.mode === "simulated"} />
        </div>
      </div>
      <section className="panel list">
        <h2>Index provider status</h2>
        <p>
          Database {d.database} · {d.point.coverage}% complete global factor
          weight. Live ingestion covers agency announcements and government
          rates only. News dates indicate publication, yield dates indicate
          trading days. The dashboard also reads published U.S. 10-year
          Treasury yields separately from the index. That chart checks for
          updates hourly when in use, even while the index is simulated.
        </p>
        {registry.map((r) => {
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
