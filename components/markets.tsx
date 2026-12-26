import { cache, Suspense } from "react";
import { ArrowUpRight, Landmark, Globe2 } from "lucide-react";
import Link from "next/link";
import { getStress, getCurrency, getReleases } from "@/lib/data/markets";
import { Gauge } from "./gauge";
import { History, Spark } from "./charts";
import { InfoTip } from "./common";
import { TreasuryPanel } from "./treasury-panel";
import { SourceFreshness } from "./source-freshness";

const ofr = "https://www.financialresearch.gov/financial-stress-index/";
const readStress = cache(getStress);
const ecb =
  "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html";
const fed = "https://www.federalreserve.gov/newsevents/pressreleases.htm";
const date = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
const signed = (n: number) => (n > 0 ? "+" : "") + n.toFixed(3);

function Pending({ label }: { label: string }) {
  return (
    <div className="panel market-pending" role="status">
      Checking {label}…
    </div>
  );
}
function State({ status }: { status: "ok" | "stale" | "unavailable" }) {
  if (status === "ok") return null;
  return (
    <span className="treasury-warning">
      {status === "stale" ? "Delayed data" : "Feed unavailable"}
    </span>
  );
}

async function Stress() {
  const { data, status, observedAt, health, delivery } = await readStress();
  const latest = data?.rows.at(-1);
  const prior = data?.rows.at(-2);
  const level = !latest
    ? ""
    : latest.value > 0
      ? "Above average"
      : latest.value < 0
        ? "Below average"
        : "At average";
  return (
    <>
      <div className="hero">
        <section className="panel dial">
          <div className="row">
            <h2>
              Global stress rank{" "}
              <InfoTip text="SwanClock ranks the latest OFR reading against the preceding 252 published observations. A higher percentile means more stress relative to that window. It does not give the probability of a crash." />
            </h2>
            <Link
              className="iconlink"
              href="/methodology#published"
              aria-label="Stress rank methodology"
            >
              <ArrowUpRight />
            </Link>
          </div>
          <Gauge
            score={status === "ok" ? (data?.rank ?? null) : null}
            interactive={false}
            percentile
            caption={
              latest
                ? "OFR " + signed(latest.value) + " · " + level
                : "OFR unavailable"
            }
          />
          <div className="dial-bottom">
            {status !== "ok" ? (
              <State status={status} />
            ) : (
              latest &&
              prior && (
                <span>{signed(latest.value - prior.value)} vs prior</span>
              )
            )}
            {observedAt && (
              <time dateTime={observedAt}>OFR · {date(observedAt)}</time>
            )}
          </div>
        </section>
        <History observations={data?.rows ?? []} series={[]} />
      </div>
      <p className="market-caption">
        <a className="accent" href={ofr}>
          Office of Financial Research ↗
        </a>{" "}
        ·{" "}
        {delivery === "direct"
          ? "Checked directly with OFR."
          : "Scheduled archive."}{" "}
        The dial ranks recent stress. The chart shows the original index.
      </p>
      <SourceFreshness health={health} />
    </>
  );
}

async function Currency() {
  const { data, status, observedAt } = await getCurrency();
  const latest = data?.rows.at(-1);
  return (
    <section className="fx-block" aria-label="Euro reference rates">
      <div className="row fx-heading">
        <h2>Euro reference rates</h2>
        <p>
          <a className="accent" href={ecb}>
            ECB statistics ↗
          </a>
          {observedAt && " · " + date(observedAt)} <State status={status} />
        </p>
      </div>
      {latest && data && (
        <div className="fx-cards">
          {(["USD", "GBP", "JPY"] as const).map((symbol, i) => (
            <div key={symbol} className="panel metric">
              <h3>
                <Globe2 />
                EUR/{symbol}
              </h3>
              <div className="row">
                <strong>{latest[symbol]}</strong>
                <Spark
                  values={data.rows.map((row) => Number(row[symbol]))}
                  color={["var(--purple)", "var(--cyan)", "var(--green)"][i]}
                />
              </div>
              <p>{symbol} per euro · 90 days</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

async function Contributions() {
  const { data, status, observedAt } = await readStress();
  const max = data
    ? Math.max(
        0.001,
        ...[...data.categories, ...data.regions].map(({ value }) =>
          Math.abs(value),
        ),
      )
    : 1;
  return (
    <section className="panel list contribution">
      <div className="row">
        <h2>Stress contributions</h2>
        <a href={ofr}>OFR ↗</a>
      </div>
      <State status={status} />
      {data && (
        <>
          <p>
            Index points on{" "}
            {observedAt ? date(observedAt) : "the latest observation"}. Each
            breakdown describes the same total.
          </p>
          {[data.categories, data.regions].map((group, i) => (
            <div key={i}>
              <h3>{i === 0 ? "By category" : "By region"}</h3>
              {group.map(({ name, value }) => (
                <div className="factor" key={name}>
                  <span>{name}</span>
                  <div className="contribution-bar" aria-hidden="true">
                    <i
                      style={{
                        width: (Math.abs(value) / max) * 50 + "%",
                        left: value < 0 ? undefined : "50%",
                        right: value < 0 ? "50%" : undefined,
                        background:
                          value < 0 ? "var(--green)" : "var(--orange)",
                      }}
                    />
                  </div>
                  <strong>{signed(value)}</strong>
                </div>
              ))}
            </div>
          ))}
        </>
      )}
    </section>
  );
}

async function Releases() {
  const { data, status } = await getReleases();
  return (
    <section className="panel list releases">
      <div className="row">
        <h2>
          <Landmark />
          Federal Reserve releases
        </h2>
        <a href={fed}>All ↗</a>
      </div>
      <State status={status} />
      {data?.slice(0, 5).map(({ url, title, published }) => (
        <a
          className="market-news"
          key={url}
          href={url}
          target="_blank"
          rel="noreferrer"
        >
          <time dateTime={published}>
            {date(published)} · {published.slice(11, 16)} UTC
          </time>
          <span>{title} ↗</span>
        </a>
      ))}
      <p>Source · Board of Governors of the Federal Reserve System</p>
    </section>
  );
}

export function Markets() {
  return (
    <>
      <Suspense fallback={<Pending label="global stress" />}>
        <Stress />
      </Suspense>
      <Suspense fallback={<Pending label="ECB reference rates" />}>
        <Currency />
      </Suspense>
      <Suspense fallback={<Pending label="Treasury yields" />}>
        <TreasuryPanel />
      </Suspense>
      <div className="twocol">
        <Suspense fallback={<Pending label="stress contributions" />}>
          <Contributions />
        </Suspense>
        <Suspense fallback={<Pending label="Federal Reserve releases" />}>
          <Releases />
        </Suspense>
      </div>
      <p className="market-caption">
        Each source updates on its own schedule. Exchange rates are for
        information only.{" "}
        <Link className="accent" href="/sources">
          Check feed status ↗
        </Link>
      </p>
    </>
  );
}
