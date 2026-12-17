import { TemperatureLab, SpectralLab } from "@/components/ssie-lab";
import { Mode } from "@/components/common";
import { RefreshClock } from "@/components/refresh-clock";
import { dailyDemo, read } from "@/lib/data/read";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Spectral Intelligence research lab",
  description:
    "Experimental temperature aggregation and spectral entropy demonstrations.",
};

export default async function Page() {
  const data = await read();
  const scenario = data.mode === "simulated" ? data : dailyDemo();
  return (
    <>
      <RefreshClock />
      <div className="heading">
        <div>
          <h1>Spectral Intelligence lab</h1>
          <Mode demo={data.mode === "simulated"} />
        </div>
      </div>
      <div className="notice">
        Experimental mathematical methods. These controls demonstrate behavior
        and are not used to calculate the published SwanClock score.
      </div>
      <div className="twocol ssie-grid">
        <TemperatureLab series={scenario.series} />
        <SpectralLab
          matrix={data.matrix.length > 1 ? data.matrix : null}
          simulated={data.mode === "simulated"}
        />
      </div>
      <article className="prose ssie-prose">
        <h2>Research proposal and limits</h2>
        <p>
          Temperature-dependent aggregation, correlation spectra, tensor
          factorization and causal multiscale methods are candidates for
          predeclared offline studies. A new detector would require archived
          point-in-time inputs, comparison with conventional baselines,
          ablations, chronological splits, stress tests and an independently
          reviewed shadow run.
        </p>
        <p>
          The December 2026 arithmetic tensor geometry material is number-theory
          research. Its authors’ claims do not establish financial
          applicability. SwanClock tests ordinary numerical methods on market
          data and does not claim a connection between prime distributions and
          market crises.
        </p>
        <Link href="/research-notes">Read the research notes</Link>
      </article>
    </>
  );
}
