import { Markets } from "@/components/lab";
import { RefreshClock } from "@/components/refresh-clock";
import { Mode } from "@/components/common";
import {
  Factors,
  Developments,
  Evidence,
  Divergence,
} from "@/components/panels";
import { read } from "@/lib/data/read";
export const dynamic = "force-dynamic";
export const metadata = { title: "Research" };
export default async function Page() {
  const d = await read();
  return (
    <>
      <RefreshClock />
      <div className="heading">
        <div>
          <h1>Research</h1>
          <Mode demo={d.mode === "simulated"} />
        </div>
      </div>
      <Markets series={d.series} matrix={d.matrix} />
      <div className="twocol">
        <Factors point={d.point} />
        <Divergence data={d} />
        <Developments data={d} count={12} />
        <Evidence data={d} />
      </div>
      <section className="panel list">
        <h2>Specialized clocks</h2>
        <p>
          Unavailable until independent validation and data coverage
          requirements are met.
        </p>
        {[
          "QuantumClock",
          "AIClock",
          "CyberClock",
          "WarClock",
          "CryptoClock",
        ].map((s) => (
          <div className="row py-2" key={s}>
            {s}
            <small>Research pending</small>
          </div>
        ))}
      </section>
    </>
  );
}
