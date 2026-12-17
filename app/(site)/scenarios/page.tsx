import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ScenarioLab } from "@/components/scenario-lab";
import { RefreshClock } from "@/components/refresh-clock";
import { read } from "@/lib/data/read";
import { scenarioStart } from "@/lib/scoring/scenarios";
import "./scenarios.css";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Scenario Lab",
  description:
    "Compare hypothetical changes in SwanClock risk factors over 24 hours to 90 days.",
};

export default async function Page() {
  const data = await read();
  const start = scenarioStart(data.point, data.freshness);
  return (
    <div className="scenario-page">
      <RefreshClock />
      <Link className="scenario-back" href="/">
        <ArrowLeft size={15} /> Risk overview
      </Link>
      {start ? (
        <ScenarioLab
          start={start}
          time={data.point.time}
          simulated={data.mode === "simulated"}
          series={data.series.map(({ time, score }) => ({ time, score }))}
        />
      ) : (
        <section className="panel scenario-offline">
          <h1>Scenario Lab</h1>
          <p>
            Simulations need a current index with all six factors available. The
            latest reading is{" "}
            {data.freshness === "stale" ? "stale" : "incomplete"}.
          </p>
          <Link className="accent" href="/sources">
            Check data sources
          </Link>
        </section>
      )}
    </div>
  );
}
