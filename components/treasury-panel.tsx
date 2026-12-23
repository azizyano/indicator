import { getTreasury } from "@/lib/data/markets";
import { Plot } from "./charts";

export async function TreasuryPanel() {
  const { data, source, status, checkedAt } = await getTreasury();
  const rows = data?.rows.slice(-252) ?? [];
  const last = rows.at(-1);
  return (
    <section className="panel treasury" aria-labelledby="treasury-heading">
      <div>
        <p className="treasury-label">Published market data</p>
        <h2 id="treasury-heading">U.S. 10-year Treasury yield</h2>
        {last ? (
          <>
            <strong>{last.value.toFixed(2)}%</strong>
            <p>
              Observed{" "}
              <time dateTime={last.date.slice(0, 10)}>
                {new Date(last.date).toLocaleDateString("en-GB", {
                  timeZone: "UTC",
                })}
              </time>
            </p>
            {status === "stale" && (
              <p className="treasury-warning">
                Data may be delayed or incomplete.
              </p>
            )}
          </>
        ) : (
          <p>Published yields are temporarily unavailable.</p>
        )}
        <a className="accent" href={source} target="_blank" rel="noreferrer">
          U.S. Treasury data ↗
        </a>
      </div>
      {last && (
        <div className="treasury-chart">
          <Plot rows={rows} main="10-year par yield" percent />
          <p>
            Past year · Published observations only · Separate from the
            SwanClock Index
            {checkedAt &&
              " · Checked " + checkedAt.slice(0, 16).replace("T", " ") + " UTC"}
          </p>
        </div>
      )}
    </section>
  );
}
