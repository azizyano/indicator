# SwanClock AI build report

Engineering snapshot · 2026-12-17 UTC · Published market data source commit [8bb9a80](https://github.com/azizyano/indicator/commit/8bb9a805084ebd5fbfb5416aa8f1ee3bb6b6f93b)

## Release status

[Public website](https://swanclock-ai.vercel.app) · [Market data API](https://swanclock-ai.vercel.app/api/v1/markets) · [Source status](https://swanclock-ai.vercel.app/sources) · [Scenario Lab](https://swanclock-ai.vercel.app/scenarios) · [Indicator API](https://swanclock-ai.vercel.app/api/v1/indicators/latest) · [Historical lab](https://swanclock-ai.vercel.app/lab) · [Widget builder](https://swanclock-ai.vercel.app/builder) · [Health](https://swanclock-ai.vercel.app/api/health)

Vercel deployment `dpl_9Ds2xiL32b9ADpwfmmVEJ23rCGQv` opens with the OFR Financial Stress Index, ECB euro reference rates, Treasury yields and Federal Reserve releases. The overview provides a simulation toggle and a Source status page with each feed's date and retrieval time. Preview checks confirmed all four feeds, both overview views and the market API. Temporary preview access was removed.

An independent Python calculation using the official OFR download reproduced the dashboard rank of 87.3 for the December 15 reading of −1.317. The published category and regional contributions each summed to −1.317. OFR's observation date reflects its two-business-day publication lag.

## Previous releases

The [daily chart release](https://swanclock-ai.vercel.app) uses Vercel deployment `dpl_2NTTHMmR4QJfL8BmwV4GX98dcDfu`. Its staged dashboard showed 17/12/2026 for the simulation and 16/12/2026 for the 4.90% Treasury yield. The staged API returned the same simulation day. The latest yield matched the [Treasury data](https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value=2026). Temporary CLI access was revoked and zero entries remained.

The index adds a synthetic session at midnight UTC even on weekends. Open dashboards refresh hourly and when returning after an hour boundary. The separate 10-year Treasury chart only plots published observations. No daily deployment, database provisioning or scheduled task is required for either chart.

The Scenario Lab release used Vercel deployment `dpl_DukUUc6iJTTqiXwS6HReH9bqTmFP`. The dashboard, lab and health endpoint passed checks on the staged deployment. Temporary CLI access was revoked, zero entries remained, and Vercel promoted this deployment to the public domain.

The **Simulate the future** button above the Risk history chart opens the lab. Four example paths and a custom path use the same deterministic six-factor index over 24 hours or 7, 30 or 90 calendar days. The lab includes an adjustable transition time, explicit factor changes, four event templates, a comparison with earlier simulated windows, and CSV export. The event templates use fixed assumptions. There are no calibrated forecasts, price predictions, model calls or changes to published scores. See [scenario methodology](docs/METHODOLOGY.md#scenario-lab).

Vercel deployment `dpl_2u9gDBicN6TCBdaikohy8RmArHDb` was staged without the public domain. The staged dashboard and donation page were checked for the invitation, simulated data label, donation link and all three wallet addresses. The temporary CLI access was revoked and zero automation entries remained. The same deployment was then promoted.

The initial baseline deployment used `--prod --skip-domain` for a protected staged build, verified homepage, latest, widget and health, then promoted deployment `dpl_HcefsuEYHcLkDtZWp5b5dEiwZnKR`. Its temporary Vercel CLI automation grant was revoked and production authentication settings were left unchanged. The current revision was deployed after the production build; its public verification is listed below.

The initial release verified all eight v1 routes, JavaScript and Python clients, and a French compact light widget embedded from a separate local HTTP origin. Chrome blocked a test on an opaque about:blank parent. Use HTTP or HTTPS for the parent site. See [recorded public responses](docs/DEPLOYMENT_CHECK.json).

The simulated six-factor index adds one deterministic point per UTC day. The historical lab retains its archived Treasury replay. Publishing the six-factor model with real data still requires a complete licensed panel.

## Implemented

- Next.js App Router, strict TypeScript, Tailwind, a shadcn-style Radix button, Recharts, Zod, Drizzle and PostgreSQL. Responsive dashboard, risk bands, selectable history, component changes, attribution, correlations, anomaly dates, scenario headlines, research lab and CSV, methodology and source status.
- Versioned read-only API, health route, public OpenAPI file, developer examples, localized configurable widget and iframe builder, daily summary URLs, generated PNG previews, social links, metadata and sitemap. About, privacy, terms and disclaimer pages.
- Versioned shadow math engine with six weights, anomaly percentile, robust changes and volatility, dynamic correlation, regularized distance, principal component residual, momentum, narrative scoring and coverage confidence. Python reference, Isolation Forest benchmark, walk-forward tools, ablations and input manifest.
- Dedicated worker, PostgreSQL migration, source registry, audit trail, batched polling, freshness gates and optional authenticated job route. Optional OpenAI-compatible local or hosted analyst with a separate challenge pass, citation validation and reservation budget. Optional Telegram commands and threshold evaluation, Pine v6 Lite source and installation instructions. CI definition and Docker worker configuration.

## Recorded checks

| Command or check                | Outcome                                                                                                    |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| npm install                     | 452 packages installed. Lockfile and direct versions pinned. npm warned about the ESLint 9 lifecycle.      |
| npm run fixtures                | Reference fixture with 288 sessions through November 30, 2026. Its final synthetic score is 65.52. The daily extension preserves each reference point. |
| npm run spec                    | Generated public/openapi.json.                                                                             |
| npm run lint                    | Passed after correcting internal links.                                                                    |
| npm run typecheck               | Passed. Next production compilation also checked strict types.                                             |
| npm test                       | 60 passed across eight suites including source failures, future rows, partial snapshots, stress rank, UTC rollover, scenario aggregation and local question parsing. |
| python -m pytest research -q    | 4 passed with Python 3.12.                                                                                 |
| python research/study.py        | Completed on 20 annual files. Saved results, hashes and chart data.                                        |
| python research/walk_forward.py | All 288 weighted scores match within 0.00501. All 29 observations missing news were withheld.              |
| npm run build                   | Passed. Next 16.5.2, webpack, 15 static pages generated plus dynamic routes.                               |
| npm run e2e                     | All 11 passed locally and on the public Vercel domain. Chrome covered the published dashboard and API, switching views, midnight refresh, dated links, desktop and mobile layouts, Scenario Lab, the widget and public routes. |
| Live-mode disconnected server   | Health 503, unavailable score, zero coverage, browser live label and no scenario fallback.                 |

The database tests executed the migration twice on embedded PostgreSQL (PGlite), exercised worker replay, partial and total provider failures, stale output and Telegram opt-in with a mock sender. Real downloaded XML yielded 18 recent event clusters and a Treasury curve diagnostic while leaving global scoring unavailable. Unit controls cover singular and abnormal correlation, missing values, duplicate news, AI disagreement, invalid references, request limits and authentication. No testing of a managed database, actual Telegram delivery, hosted LLM inference, TradingView compilation, Docker runtime or GitHub-hosted CI is claimed.

## Data and research

US Treasury par yields, Federal Reserve Board releases and NIST news are the only public-mode adapters. The [registry](lib/data/registry.json) records restrictions and blocked sources. Private social readers are disconnected. No authorization is assumed for redistribution of company announcements, international news, stock indices, FX, commodities, crypto, VIX or proprietary credit series. Specialized clocks remain unavailable.

Read the [protocol](research/PROTOCOL.md), [results](research/results.json), [sensitivity](research/sensitivity.json) and [methodology](docs/METHODOLOGY.md). Across 1,734 later-vintage windows after 2019, rate surprise precision was 13.40% and recall 11.98%, compared with 24.19% and 23.96% for realized volatility. A median four-session lead conditional on hits does not demonstrate predictive power. No valid global crisis backtest, causal interpretation, news uplift or AI uplift is available. Historical publication vintages, broad-market licenses and independent model review are still required. The synthetic panel uses weekdays through November 30, 2026 and calendar days thereafter. It does not model exchange holidays.

## Configuration and operating risk

See [.env.example](.env.example), the [runbook](docs/OPERATIONS.md), [architecture](docs/ARCHITECTURE.md), [database migration](db/001.sql) and [integrations](integrations/README.md). Live service needs dedicated PostgreSQL credentials, migrations, server-only secrets and an authorized scheduler. Additional licensed inputs, calendar alignment, calibrated severity, a funding model and explicit shadow-model review must precede global publication. AI, bot and social credentials were not supplied. The optional challenger can reject all results but does not independently verify truth. The event alert hook requires an external review decision.

Use restricted database roles and encrypted backups. Public limits and provider circuit state are per instance. A distributed quota service, retention automation for archived evidence, operational monitoring and formal security, privacy and license review remain production tasks. The demo targets USD 0 incremental monthly spend within the existing personal non-commercial [Hobby allowance](https://vercel.com/docs/plans/hobby). No database, AI usage, worker or paid domain is included in that estimate. Live infrastructure and licensing are unpriced. No native cron installed.

## Research and voluntary project support update

The dashboard invites traders who found SwanClock helpful on a profitable trade to [make an optional donation](https://swanclock-ai.vercel.app/support). Donations go to the project owner for hosting and research. The page explains that SwanClock is not a registered charity and does not issue tax receipts. It lists EVM, Bitcoin and Solana with separate copy buttons. Address format checks passed for EIP-55, Bitcoin Bech32 and a 32-byte Solana base58 key. Ownership has not been independently verified. The mobile browser check captures each clipboard write and compares it with the supplied address. No transfer is involved.

The [spectral lab](https://swanclock-ai.vercel.app/ssie) experiments are excluded from the main risk score. They demonstrate log-sum-exp aggregation, causal EWMA and normalized eigenvalue entropy. The [SSIE notes](docs/SSIE_RESEARCH_NOTES.md) describe the 2026 Marčenko–Pastur research with replication caveats. Arithmetic tensor geometry sources are described as author preprints and claims pending independent mathematical assessment.
