import Link from "next/link";
import { labels, weights, bands, version } from "@/lib/scoring/model";
export const metadata = {
  title: "Methodology and validation",
  description:
    "How experimental SwanClock indicators are calculated, what data they require and how the historical rates study performed.",
};
export default function Page() {
  return (
    <article className="prose">
      <h1>Methodology</h1>
      <h2 id="published">Published market data</h2>
      <p>
        The{" "}
        <a href="https://www.financialresearch.gov/financial-stress-index/">
          OFR Financial Stress Index
        </a>{" "}
        combines 33 financial variables. Its raw value is positive for
        above-average stress and negative for below-average stress. OFR
        publishes with a two-business-day delay. Category contributions and
        regional contributions are two ways to break down the same index. Values
        can be revised.
      </p>
      <p>
        SwanClock calculates the dial by comparing the latest OFR value with the
        previous 252 published observations. Each lower observation contributes
        one and each tie contributes half. Divide the total by 252 and multiply
        by 100. This percentile describes relative standing within that window.
        It measures neither crash probability nor the six-factor score. We
        withhold the rank for stale or short histories.
      </p>
      <p>
        ECB reference rates, U.S. Treasury yields and Federal Reserve releases
        retain their own dates. No published data is substituted into the
        simulation. <Link href="/sources">See source status</Link>.
      </p>
      <h2 id="cyber">Cyber Stress Index</h2>
      <p>
        The experimental raw CSI gives 15% to cybersecurity market divergence,
        30% to verified infrastructure incidents, 20% to government emergency
        activity, 10% to post-quantum transition activity and 25% to concurrent
        disruptions. These weights are research assumptions. A component needs
        30 earlier daily observations. A score requires at least 60% of total
        model weight and a usable operational component.
      </p>
      <p>
        Available weights are rescaled to total 100%. The model compares each
        signal with preceding daily observations through a percentile, using a
        median absolute deviation adjustment for market data. Confirmed
        incidents decay exponentially. The smoothing coefficient is 0.20 in
        ordinary conditions and 0.65 after a verified shock. An eight-point
        convergence adjustment requires independently confirmed operational
        evidence.
      </p>
      <p>
        A separate confidence score reflects source coverage, reliability,
        sample size and independent corroboration. High and Critical require
        verified operational evidence.
      </p>
      <p>
        The infrastructure component averages the decayed disruption reports
        from GitHub, Vercel, Google Cloud and Cloudflare where covered. Each
        provider contributes at most 100 points before averaging. Minor, major
        and critical notices start at 25, 55 and 75 points, multiplied by 0.95
        and halved each day. Google Cloud service disruptions start at 45. The
        overlap component measures the percentage of the last 24 hours when at
        least two operators reported simultaneous disruptions rated 45 or
        higher. Both components require two providers. Outage notices alone
        cannot establish a cyberattack.
      </p>
      <p>
        Dates marked reconstructed use the public calendars from{" "}
        <a href="https://www.githubstatus.com/history">GitHub</a> and{" "}
        <a href="https://www.vercel-status.com/history">Vercel</a> and other
        feeds within their observed windows. Only incidents resolved by each UTC
        cutoff enter the reconstructed series. Sources may revise past reports.
        These estimates cannot establish what a visitor saw on that day. Live
        samples include ongoing disruptions. Each check recalculates today’s
        estimate from the previous daily close. Changes compare UTC dates.
      </p>
      <h2>SwanClock Index</h2>
      <p>{version} · Experimental shadow model</p>
      <p>
        SwanClock describes observed stress. A score of 70 does not mean a 70%
        chance of a crash. The simulated series uses generated trading sessions
        and events to exercise all six components. Live publication requires
        full verified coverage.
      </p>
      <h2>Global index</h2>
      <p>
        Multiply each factor by its weight, then add the six contributions. The
        panel uses equity, technology, gold, dollar, crypto, bond, cybersecurity
        and quantum proxies. The model requires positive aligned prices and
        skips publication for incomplete panels. It does not fill missing closes
        with zero returns.
      </p>
      <div className="panel">
        {labels.map((label, i) => (
          <div className="row py-1" key={label}>
            {label}
            <strong>{weights[i] * 100}%</strong>
          </div>
        ))}
      </div>
      <p>
        {bands
          .map((b, i) => i * 20 + "–" + (i === 4 ? 100 : i * 20 + 19) + " " + b)
          .join(" · ")}
        . Classifications use the unrounded display value.
      </p>
      <h2 id="scenarios">Scenario Lab</h2>
      <p>
        The <Link href="/scenarios">Scenario Lab</Link> starts at the latest
        complete set of six factor scores. Each assumption adds or subtracts
        points from a factor, with the target limited to 0–100. Factors move
        linearly toward their targets over the selected number of calendar days,
        then stay there. At every step the index uses the same weights shown
        above. For example, adding 20 points to market stress adds five index
        points at full effect if the factor stays within bounds.
      </p>
      <p>
        The event examples use fixed, editable assumptions. No historical
        relationship between an asset price and an index change is assumed. The
        paths illustrate sensitivity to those choices. Their spread does not
        measure uncertainty or the probability of future events. Your edits stay
        in the browser and have no effect on the dashboard or alerts.
      </p>
      <h2>Surprise Index</h2>
      <p>
        Daily returns are 100 × ln(close / previous close). Standardize each
        against 80 preceding returns using the median and 1.4826 × median
        absolute deviation. Fall back to standard deviation or 10⁻⁸ for a flat
        window. Clip z to ±10.
      </p>
      <p>
        Compare the latest 20-session correlation matrix with the first 60 rows
        of the reference window. Let S be the largest absolute pair shift and C
        the reference correlation matrix. Set R = 0.85 C + 0.15 I. D = √(zᵀ R⁻¹
        z / asset count). E is the root mean squared residual after projection
        onto the dominant eigenvector of R.
      </p>
      <p>
        V averages 10-session volatility relative to the preceding 80 sessions.
        B compares means over the last 5 and earlier 75 reference returns in
        standard deviation units. The raw statistic is D + 0.45 E + 2 S + 0.4 B
        + 0.5 V + 0.012 × narrative. Rank against 60 to 252 earlier
        observations. Surprise measures unusual behavior in either direction.
      </p>
      <h2>Factor definitions</h2>
      <p>
        Clamp all components to 0–100. Market stress equals 25 + 25 × max(V − 1,
        0) − 12 × mean equity z + 5 D. Technology and geopolitics use half the
        severity sum for each topic. The funding input is an externally
        normalized liquidity series. Its live calibration is pending.
      </p>
      <p>
        Group similar titles before counting stories. A is the positive part of
        the robust 30-session volume z plus one quarter of the change in report
        count. Narrative shock equals 8 A + 6 per novel story + 4 per distinct
        non-social publisher + 3 per region + half mean severity − 4 per
        disputed or social item. Publisher variety alone cannot confirm a story.
        Scenario severities are generated, and the live headline filter only
        prioritizes reviews.
      </p>
      <h2>Momentum and confidence</h2>
      <p>
        Momentum tracks one- and 20-session changes, three-session average
        velocity, its difference from the preceding three sessions and the
        current run at 60 or higher. Confidence multiplies available factor
        weight by weighted quality. Reliability accounts for 35%, freshness 30%,
        corroboration 15%, model agreement 10% and validation performance 10%.
        Unknown evidence earns zero. Simulation uses a fixed 95% reliability
        assumption and publisher breadth as a proxy.
      </p>
      <h2>Validation and limits</h2>
      <p>
        In 1,734 eligible later-vintage Treasury windows from 2020, rate
        surprise achieved 13.4% precision and 11.98% recall. Volatility achieved
        24.19% and 23.96%. These results describe rate movements only. The
        global model has no validated predictive track record. Event selection,
        overlapping windows, revised archives and unstable correlations limit
        interpretation.
      </p>
      <p>
        Live ingestion records actual retrieval times. A missing update after 24
        hours or observations older than four days suppress the current global
        reading. Agency feed status uses a seven-day publication window. The
        simulation adds one synthetic point every day at midnight UTC, including
        weekends. Its prices and headlines are fictional. The separate Treasury
        chart shows published yields by observation date and has no effect on
        the simulated score.
      </p>
      <p>
        <Link href="/sources">Source registry</Link> ·{" "}
        <Link href="/lab">Historical results</Link> ·{" "}
        <Link href="/api-docs">API documentation</Link>
      </p>
    </article>
  );
}
