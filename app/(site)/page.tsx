import {
  Clock3,
  ArrowUpRight,
  ArrowDownRight,
  ChevronRight,
  CodeXml,
  Heart,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { RefreshClock } from "@/components/refresh-clock";
import { TreasuryPanel } from "@/components/treasury-panel";
import { Markets } from "@/components/markets";
import { MarketRefresh } from "@/components/market-refresh";
import { CyberCard } from "@/components/cyber";
import { env } from "@/lib/security/env";
import { Button } from "@/components/ui/button";
import { read } from "@/lib/data/read";
import { Gauge } from "@/components/gauge";
import { History } from "@/components/charts";
import { Mode, InfoTip, Share } from "@/components/common";
import {
  Metrics,
  Factors,
  Divergence,
  Evidence,
  Developments,
  signed,
} from "@/components/panels";
export const dynamic = "force-dynamic";
function ViewSwitch({ markets }: { markets: boolean }) {
  return (
    <div
      className="switch market-switch"
      role="group"
      aria-label="Overview data"
    >
      <Link href="/" aria-current={markets ? "page" : undefined}>
        Market data
      </Link>
      <Link
        href="/?view=simulation"
        aria-current={!markets ? "page" : undefined}
      >
        {env().SWAN_MODE === "demo" ? "Simulation" : "SwanClock Index"}
      </Link>
    </div>
  );
}
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const markets = (await searchParams).view !== "simulation";
  return (
    <>
      <RefreshClock hourly published={markets} />
      {markets ? (
        <>
          <div className="heading">
            <div>
              <h1>Risk overview</h1>
              <span className="mode live">
                <Clock3 />
                Published data
              </span>
            </div>
            <div className="index-controls">
              <ViewSwitch markets />
              <MarketRefresh />
            </div>
          </div>
          <Markets />
          <Suspense fallback={null}>
            <CyberCard />
          </Suspense>
        </>
      ) : (
        <IndexOverview />
      )}
      <aside className="panel support-banner" aria-label="Support SwanClock">
        <div>
          <h2>Did SwanClock help you make a profitable trade?</h2>
          <p>Consider a small donation to help keep the indicator free.</p>
        </div>
        <Button asChild variant="default">
          <Link href="/support">
            <Heart aria-hidden="true" />
            Donate
          </Link>
        </Button>
      </aside>
      <Link href="/builder" className="panel banner">
        <CodeXml />
        Embed the SwanClock Index on your site <ChevronRight />
      </Link>
    </>
  );
}
async function IndexOverview() {
  const data = await read(),
    p = data.point,
    demo = data.mode === "simulated",
    change = p.momentum?.short;
  const time = data.calculated ? new Date(data.calculated) : null;
  return (
    <>
      <div className="heading">
        <div>
          <h1>Risk overview</h1>
          <Mode demo={demo} />
        </div>
        <div className="index-controls">
          <ViewSwitch markets={false} />
          <span className="time">
            <Clock3 />
            {time ? (
              <time dateTime={time.toISOString()}>
                {demo ? "Daily simulation · " : "Updated "}
                {time.toLocaleDateString("en-GB", { timeZone: "UTC" })}
                {!demo && " · " + time.toISOString().slice(11, 16)} UTC
              </time>
            ) : (
              "No successful update"
            )}
          </span>
          <Share date={p.time} mode={data.mode} />
        </div>
      </div>
      {!demo && (
        <div className="notice">
          Global index {data.freshness} · {p.coverage}% factor coverage.{" "}
          {data.curve
            ? "Treasury-only anomaly " +
              data.curve.score +
              " on " +
              data.curve.time.slice(0, 10) +
              ". "
            : ""}
          <Link href="/sources">Check sources ↗</Link>
        </div>
      )}
      <div className="hero">
        <section className="panel dial">
          <div className="row">
            <h2>
              SwanClock Index{" "}
              <InfoTip
                text={
                  demo
                    ? "This 0–100 score uses fictional markets and headlines. A new simulated point appears at midnight UTC every day."
                    : "Weighted global stress on a 0–100 scale. The risk bands describe observations and do not predict crashes."
                }
              />
            </h2>
            <Link
              className="iconlink"
              href="/methodology"
              aria-label="Index methodology"
            >
              <ArrowUpRight />
            </Link>
          </div>
          <Gauge score={p.score} />
          <div className="dial-bottom">
            {change === undefined ? (
              "Insufficient coverage"
            ) : (
              <>
                <span className={change >= 0 ? "negative" : "positive"}>
                  {change >= 0 ? <ArrowUpRight /> : <ArrowDownRight />}
                  {signed(change)} pts
                </span>
                vs previous session
              </>
            )}
          </div>
        </section>
        <History series={data.series} />
      </div>
      <Metrics data={data} />
      <Suspense
        fallback={
          <section className="panel treasury muted">
            Loading published Treasury yields…
          </section>
        }
      >
        <TreasuryPanel />
      </Suspense>
      <div className="twocol">
        <Factors point={p} />
        <Divergence data={data} />
        <Developments data={data} />
        <Evidence data={data} />
      </div>
    </>
  );
}
