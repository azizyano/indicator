import rates from "@/lib/data/rates.json";
import results from "@/research/results.json";
import { Lab } from "@/components/lab";
import { read } from "@/lib/data/read";
export const dynamic = "force-dynamic";
export const metadata = { title: "Historical lab" };
export default async function Page() {
  const d = await read();
  return (
    <>
      <Lab rates={rates} series={d.mode === "simulated" ? d.series : []} />
      <section className="panel list mt-5">
        <h2>Held-out period · 2020 onward</h2>
        <p>
          The rates anomaly measure trailed 20-session volatility on precision
          and recall. These retrospective outcomes cannot establish predictive
          ability. No AI or news inputs were included.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Measure</th>
                <th>Precision</th>
                <th>Recall</th>
                <th>False alarm rate</th>
                <th>Miss rate</th>
                <th>Median lead</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(results.test).map(([name, r], i) => (
                <tr key={name}>
                  <td>
                    {
                      [
                        "Rate surprise",
                        "Omit 5-year",
                        "Volatility",
                        "Moving average",
                        "Equal blend",
                        "75% surprise",
                        "Random",
                        "Isolation Forest",
                      ][i]
                    }
                  </td>
                  <td>{r.precision}%</td>
                  <td>{r.recall}%</td>
                  <td>{r.falseRate}%</td>
                  <td>{r.missRate}%</td>
                  <td>{r.lead} sessions</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Source ·{" "}
          <a
            className="accent"
            href="https://home.treasury.gov/treasury-daily-interest-rate-xml-feed"
          >
            US Treasury daily par yield curves
          </a>
          . Lead measures time to first crossing within hit windows only.
        </p>
      </section>
    </>
  );
}
