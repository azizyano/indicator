# SwanClock AI v2

## December chart investigation

Before v2, a production request on December 23, 2026 returned OFR December 18, ECB December 22, Treasury December 22 and Federal Reserve December 21. The official OFR CSV ended on December 18 with an index value of −2.015. The older plot date matched the latest source observation that morning. Vercel production listed no environment variables and the project had no configured cron job.

The reported December 17 display could not be recovered from historical request logs. The previous implementation refreshed OFR on demand through a six-hour Next.js cache. A request after expiry could receive the previous value while the cache refreshed. Open tabs made an hourly server refresh, and that refresh did not invalidate the server cache. The API also advertised shared caching. A fetch error returned a cacheable null. There was no persistent observation archive, last-good record or state that distinguished a scheduled publication lag from an unsuccessful fetch.

The December 23 comparison rules out a hardcoded December 17 cap in the published chart. A local production browser check reproduced the same symptom after OFR published December 21 that day. It rendered December 18 from the earlier data cache while the subsequent API request returned December 21. At about 18:53 UTC the official CSV showed December 21 at −2.236 while the old public API still returned December 18 from its 09:59 UTC retrieval. The simulation is generated separately and was on December 23. The year-long historical research datasets supply independent research pages.

## Scheduled publication

On December 26, the watchdog reported an overdue archive whose last successful publication was 04:44 UTC. At 10:19 UTC, the chart and official OFR file both ended on December 23. Market reads now check the official feed when archived data is unavailable or stale. They can serve a newer official observation or a successful recheck of the same date, while an older or failed response leaves the last good archive observation in place. The watchdog still reports the separate condition of the scheduled publisher.

GitHub Actions polls on minute 57 of each UTC hour. The worker has bounded timeouts, retry backoff on transient failures and caps on response size. It stores validated public observations in `latest.json` on the `observations` branch of the existing public repository. The workflow uses its short-lived repository token and serializes writes. No public endpoint can write the archive. Market observations upsert by date and source, and event records upsert by provider ID. The underlying Git commits preserve publication vintages. A run after a missed turn reads each source's available window and merges by date. The December 17 fixture test proves that a later observation advances the published set and that a failed poll retains the last good value.

Vercel reads the same archive across deployments. Its cache revalidates after a minute. GitHub Raw advertises a five-minute cache, so archive changes can take several minutes to reach the site. The market and freshness endpoints set `Cache-Control: no-store`. The overview refreshes every five minutes while visible and checks the clock when focus returns. Manual refresh limits requests and refreshes the archive and direct-feed views. The scheduled publisher is the only writer to the persistent data branch. If the archive cannot be read, the market view can retrieve official feeds directly and source status exposes the missing publication. The Cyber Stress Index requires the archived observations.

The freshness rules use U.S. market days for OFR, an approximate U.S. Treasury calendar and TARGET working days for ECB. They convert release windows from local time to UTC, including daylight saving changes. The next publication shown is an estimate. OFR has a two-business-day delay. Ad hoc closures and unscheduled revisions can change the estimate. The watchdog reports overdue publication and a missing expected observation even when the market endpoint continues to serve HTTP 200.

GitHub-hosted standard runners are free for public repositories. This implementation has an estimated incremental operating cost of USD 0/month within the existing Vercel Hobby allowances. Schedules can be delayed by GitHub. The [GitHub billing guidance](https://docs.github.com/en/actions/concepts/billing-and-usage) and [Vercel scheduling limits](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing) document the hosting assumptions.

## Providers

The scheduled worker reads U.S. Treasury, OFR, ECB and Federal Reserve observations. Cyber Risk consumes public Cloudflare and Google Cloud incident metadata, AWS and Azure public status notices, original CISA emergency directive IDs and dates, and NIST post-quantum publication metadata. Cloudflare and Google Cloud provide comparable timing fields for their public incident series. AWS and Azure are context feeds with different scopes and insufficient interval data for the overlap calculation. The timeline uses provider facts, timestamps and links. Status notices with undetermined causes explicitly say so. The archive does not store report bodies.

ETF OHLCV publication for HACK, CIBR, BUG, QQQ and SPY awaits an authorized feed. A calculation module is ready for aligned bars with as-of availability times, preferably split-adjusted closes. QTUM, IONQ, RGTI and QBTS are listed in the watchlist without quotes. Twelve Data requires a subscription or agreement that authorizes external use of the relevant data. Broad infrastructure incident coverage still needs independent confirmation across additional sectors, including energy, transport, health, banking and telecommunications. [Twelve Data terms](https://twelvedata.com/terms)

Current feeds and terms are tracked in the source code. [Cloudflare API](https://www.cloudflarestatus.com/api) · [Google Cloud Service Health](https://status.cloud.google.com/) · [AWS Service Health](https://health.aws.amazon.com/health/status) · [Azure Status](https://azure.status.microsoft/en-us/status) · [CISA directives](https://www.cisa.gov/news-events/directives) · [NIST PQC](https://csrc.nist.gov/Projects/post-quantum-cryptography/news)

## Model and confidence

The CSI uses the initial weights M = 0.15, I = 0.30, G = 0.20, Q = 0.10 and D = 0.25. Each component needs 30 earlier daily observations. For incomplete inputs, the weighted sum of valid components is divided by their covered weight. Scores require at least 60% coverage and one usable operational component. G, Q and D together account for 55%, so the initial public CSI is expected to show insufficient data. M and I are missing. The SwanClock six-factor model is still simulated, as is Scenario Lab.

The trailing baseline uses up to 252 earlier days. Continuous market stress uses a percentile and robust Z score, with Z = (x − median) / (1.4826 × MAD + 0.0001). Z is clipped to ±3 before averaging its mapped score with the percentile. Sparse inputs use zero for a verified zero observation. Positive readings average their rank with min(100, 2 × x), reducing the effect of tiny first nonzero observations. An unavailable source supplies null.

Events carry observed publication dates and a first-seen timestamp. Impact decays as severity × confidence × exp(−ln(2) × age / half-life). The initial half-lives are 4, 10, 30 and 1 days for infrastructure incidents, directives, quantum announcements and outages. The decay window closes after six half-lives. The disruption component measures the fraction of the trailing 24 hours with overlapping major reported disruptions at two operators. A timing overlap does not establish independent root causes.

The bounded convergence adjustment adds at most eight points, with separate confirmed operators and supportive evidence from another component. The smoother weights the latest raw score by alpha = 0.20, or 0.65 after a recent verified shock. The raw series is retained. Classification thresholds are 20, 40, 60 and 80. High and Critical require verified operational evidence. Confidence combines source availability and reliability, the number of source paths, sample coverage and independently confirmed operators. It declines when prerequisites are absent. Public explanations are deterministic and use retrieved measurements. The AI research layer is independent from CSI. The `CSI_SWANCLOCK_COMPARISON` feature flag exposes a comparison only when current dated live SwanClock and CSI scores coexist. It substitutes the technology factor for that comparison to avoid increasing the same factor weight.

## Historical validation

The source records below verify case labels. The available archive lacks contemporaneous cross-provider windows and licensed, point-in-time market data for these events and baseline periods. Retrospective summaries are preserved as references, with their publication order respected.

| Event | Reference and replay constraint |
| --- | --- |
| WannaCry, 2017 | The [UK National Audit Office](https://www.nao.org.uk/reports/investigation-wannacry-cyber-attack-and-the-nhs/) documents the NHS incident retrospectively. Early independent feed and market observations are unavailable. |
| NotPetya, 2017 | The [UK Foreign Office attribution](https://www.gov.uk/government/news/foreign-office-minister-condemns-russia-for-notpetya-attacks) was published in 2018. Its conclusions cannot be used as June 2017 inputs. |
| SolarWinds disclosure, 2020 | The [CISA directives index](https://www.cisa.gov/news-events/directives) provides the public emergency directive context. A contemporaneous, timestamped cross-provider event sequence and licensed asset data were not available. |
| Colonial Pipeline, 2021 | The [U.S. Department of Energy case timeline](https://www.energy.gov/ceser/colonial-pipeline-cyber-incident) confirms the disruption. The timeline describes dates retrospectively, with no comparable matched operating and market dataset. |
| CrowdStrike outage, 2024 | The [CrowdStrike root-cause report](https://www.crowdstrike.com/wp-content/uploads/2024/08/Executive-Summary_Root-Cause-Analysis_Channel-File-291.pdf) identifies a technical failure. This is a causal-label control. No CSI detection score is assigned. |

Detection delay, historical false-positive rate, stability across normal periods, predictive value and incremental benefit over simpler baselines remain unmeasured. Fixture tests cover causality, confidence under missing inputs, causal smoothing, deduplication, coverage and normalization. They establish software behavior.

## Main changes

- `lib/data/freshness.ts`, `publisher.ts`, `archive-format.ts`, `archive.ts` and the extracted provider parsers handle the calendar, publication and last-good reads.
- `workers/publish.ts` and `.github/workflows/publish.yml` operate the persistent archive.
- `lib/data/cyber-providers.ts`, `cyber-read.ts`, `lib/scoring/cyber.ts` and `cyber-market.ts` implement metadata ingestion, CSI and ETF mathematics.
- `app/(site)/cyber-risk/page.tsx`, `components/cyber*.tsx`, the overview and `/sources` expose observations and confidence.
- `/api/cyber-risk` and its history, components and incidents subroutes serve model data. `/api/sources/status` and `/api/health/freshness` provide independent freshness checks.
- `tests/freshness-v2.test.ts`, `tests/cyber.test.ts` and `tests/smoke.spec.ts` exercise dates, outages, recovery and responsive UI.

## Release evidence

- [Production overview](https://swanclock-ai.vercel.app/) and [Cyber Risk](https://swanclock-ai.vercel.app/cyber-risk) use deployment `dpl_7scoheXHGmP2E2aJNXK3N1RhZvDo`. Its source is [c2a6685](https://github.com/azizyano/indicator/commit/c2a66852e5ff1766cb3a46284c7a328e956d0852). [Changed files](https://github.com/azizyano/indicator/compare/14dbc96...c2a6685)
- The staged freshness endpoint returned HTTP 503 while the archive was absent. The first automated publication created [archive commit 8fc416b](https://github.com/azizyano/indicator/commit/8fc416b41f685613e69f71ec993901105ccfc20e) at 18:53:21 UTC on December 23 and successfully collected all ten feeds. Without another Vercel build, the same staged deployment read the archive, returned OFR December 21 at −2.236 and displayed that date on the chart. Temporary verification access was revoked before promotion. [Publication workflow](https://github.com/azizyano/indicator/actions/runs/51411862394)
- Lint, type checking, production builds, 69 app tests, four Python research tests and all 12 browser tests passed. The browser suite passed against the local build and the promoted public app. It covers 7D, 1M, 3M and 1Y, Cyber Risk date controls and responsive navigation at 320 to 1,280 pixels. [GitHub CI](https://github.com/azizyano/indicator/actions/runs/51411862457)
- The production watchdog returned current. Source status listed ten feeds. The market API and desktop chart both showed OFR December 21, and the Refresh data control returned HTTP 200. The Cyber Risk page withheld a score and displayed active service reports, CISA directives and NIST releases. Production screenshots are `swanclock-v2-market-desktop.png`, `swanclock-v2-cyber-desktop.png` and `swanclock-v2-cyber-mobile.png` in the local project's `.local` directory.
- Another automated workflow wrote [archive commit 25b8591](https://github.com/azizyano/indicator/commit/25b859193be1c0e5494c54cdb2c0e9b36bdad6ec) at 18:55:30 UTC. A subsequent production watchdog request returned the new publication timestamp with Vercel CDN cache MISS and `Cache-Control: no-store`. The application deployment ID remained the same. [Second publication workflow](https://github.com/azizyano/indicator/actions/runs/51412320469)
- The two verified workflow runs were triggered by pushes. The hourly schedule is active on the default branch. A completed clock-triggered run was still pending in GitHub's schedule history at the production verification check. [Publisher workflow history](https://github.com/azizyano/indicator/actions/workflows/publish.yml)
