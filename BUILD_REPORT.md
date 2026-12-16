# SwanClock AI build report

Engineering snapshot · 2026-12-16 · Base commit b8066076dbddc92a739a668b829c9912bd24a91f; current changes are in the working tree. The local Git metadata is read-only in this session, so no new commit or GitHub push was made. No Git remote is configured.

## Release status

[Public website](https://swanclock-ai.vercel.app) · [Indicator API](https://swanclock-ai.vercel.app/api/v1/indicators/latest) · [Historical lab](https://swanclock-ai.vercel.app/lab) · [Widget builder](https://swanclock-ai.vercel.app/builder) · [Health](https://swanclock-ai.vercel.app/api/health)

Updated production deployment on 2026-12-16: `4dSSeg6VN6PAkohe8Cjg7VJXW1Kr`. Vercel preview URL: [swanclock-bzavhqygh-azizyanos-projects.vercel.app](https://swanclock-bzavhqygh-azizyanos-projects.vercel.app). Vercel's preview protection showed a login page to external browser checks; project access settings were left unchanged. The public production domain was verified after deployment.

The initial baseline deployment used `--prod --skip-domain` for a protected staged build, verified homepage, latest, widget and health, then promoted deployment `dpl_HcefsuEYHcLkDtZWp5b5dEiwZnKR`. Its temporary Vercel CLI automation grant was revoked and production authentication settings were left unchanged. The current revision was deployed after the production build; its public verification is listed below.

The prior four-test suite also checked 390px navigation, generated previews and iframe configuration. That release verified the public health endpoint, all eight v1 routes, JavaScript and Python clients, and a French compact light widget embedded from a separate local HTTP origin. Its embedding policy allows network origins. Chrome correctly blocked a test on an opaque about:blank parent. Use HTTP or HTTPS for the parent site. See [recorded public responses](docs/DEPLOYMENT_CHECK.json). The current six-test suite and current revision checks appear below.

This release is an experimental research application. The deployed configuration uses the fixed, clearly identified synthetic scenario. The historical lab separately displays an attributed US Treasury replay. The project is not ready for public live global scoring. No funds spent, paid services added, external messages sent or exchange permissions requested.

## Implemented

- Next.js App Router, strict TypeScript, Tailwind, a shadcn-style Radix button, Recharts, Zod, Drizzle and PostgreSQL. Responsive dashboard, risk bands, selectable history, component changes, attribution, correlations, anomaly dates, scenario headlines, research lab and CSV, methodology and source status.
- Versioned read-only API, health route, public OpenAPI file, developer examples, localized configurable widget and iframe builder, daily summary URLs, generated PNG previews, social links, metadata and sitemap. About, privacy, terms and disclaimer pages.
- Versioned shadow math engine with six weights, anomaly percentile, robust changes and volatility, dynamic correlation, regularized distance, principal component residual, momentum, narrative scoring and coverage confidence. Python reference, Isolation Forest benchmark, walk-forward tools, ablations and input manifest.
- Dedicated worker, PostgreSQL migration, source registry, audit trail, batched polling, freshness gates and optional authenticated job route. Optional OpenAI-compatible local or hosted analyst with a separate challenge pass, citation validation and reservation budget. Optional Telegram commands and threshold evaluation, Pine v6 Lite source and installation instructions. CI definition and Docker worker configuration.

## Recorded checks

| Command or check                | Outcome                                                                                                    |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| npm install                     | 452 packages installed. Lockfile and direct versions pinned. npm warned about the ESLint 9 lifecycle.      |
| npm run fixtures                | 288 sessions. Last synthetic 65.52. Fully reproduced from the fixed seed.                                  |
| npm run spec                    | Generated public/openapi.json.                                                                             |
| npm run lint                    | Passed after correcting internal links.                                                                    |
| npm run typecheck               | Passed. Next production compilation also checked strict types.                                             |
| npm test -- --reporter=verbose  | 16 passed across two suites, including the optional three-feed archive integration and SSIE/support checks. |
| python -m pytest research -q    | 4 passed with Python 3.12.                                                                                 |
| python research/study.py        | Completed on 20 annual files. Saved results, hashes and chart data.                                        |
| python research/walk_forward.py | All 288 weighted scores match within 0.00501. All 29 observations missing news were withheld.              |
| npm run build                   | Passed. Next 16.5.2, webpack, 13 generated static pages plus dynamic routes.                               |
| npm run e2e                     | 6 passed against the public production domain in Chrome: desktop, mobile, widget, voluntary support, SSIE controls and public page/API checks. |
| Live-mode disconnected server   | Health 503, unavailable score, zero coverage, browser live label and no scenario fallback.                 |

The database tests executed the migration twice on embedded PostgreSQL (PGlite), exercised worker replay, partial and total provider failures, stale output and Telegram opt-in with a mock sender. Real downloaded XML yielded 18 recent event clusters and a Treasury curve diagnostic while leaving global scoring unavailable. Unit controls cover singular and abnormal correlation, missing values, duplicate news, AI disagreement, invalid references, request limits and authentication. No testing of a managed database, actual Telegram delivery, hosted LLM inference, TradingView compilation, Docker runtime or GitHub-hosted CI is claimed.

## Data and research

US Treasury par yields, Federal Reserve Board releases and NIST news are the only public-mode adapters. The [registry](lib/data/registry.json) records restrictions and blocked sources. Private social readers are disconnected. No authorization is assumed for redistribution of company announcements, international news, stock indices, FX, commodities, crypto, VIX or proprietary credit series. Specialized clocks remain unavailable.

Read the [protocol](research/PROTOCOL.md), [results](research/results.json), [sensitivity](research/sensitivity.json) and [methodology](docs/METHODOLOGY.md). Across 1,734 later-vintage windows after 2019, rate surprise precision was 13.40% and recall 11.98%, compared with 24.19% and 23.96% for realized volatility. A median four-session lead conditional on hits does not demonstrate predictive power. No valid global crisis backtest, causal interpretation, news uplift or AI uplift is available. Historical publication vintages, broad-market licenses and independent model review are still required. The synthetic panel uses weekdays, not an exchange holiday calendar.

## Configuration and operating risk

See [.env.example](.env.example), the [runbook](docs/OPERATIONS.md), [architecture](docs/ARCHITECTURE.md), [database migration](db/001.sql) and [integrations](integrations/README.md). Live service needs dedicated PostgreSQL credentials, migrations, server-only secrets and an authorized scheduler. Additional licensed inputs, calendar alignment, calibrated severity, a funding model and explicit shadow-model review must precede global publication. AI, bot and social credentials were not supplied. The optional challenger can reject all results but does not independently verify truth. The event alert hook requires an external review decision.

Use restricted database roles and encrypted backups. Public limits and provider circuit state are per instance. A distributed quota service, retention automation for archived evidence, operational monitoring and formal security, privacy and license review remain production tasks. The demo targets USD 0 incremental monthly spend within the existing personal non-commercial [Hobby allowance](https://vercel.com/docs/plans/hobby). No database, AI usage, worker or paid domain is included in that estimate. Live infrastructure and licensing are unpriced. No native cron installed.

## Research and voluntary project support update

The latest production revision adds the experimental [spectral lab](https://swanclock-ai.vercel.app/ssie), [research notes](docs/SSIE_RESEARCH_NOTES.md), and [voluntary project support](https://swanclock-ai.vercel.app/support) with the wallet addresses supplied by the project owner. Address format checks passed for EIP-55, Bitcoin Bech32 and a 32-byte Solana base58 key. Ownership is not independently verified. Contributions are described as optional project support, not charitable donations. The page discloses that no tax-deductible receipt is offered, requests network confirmation, and has no wallet connection or payment processor.

The `/ssie` experiments are excluded from the main risk score. They demonstrate log-sum-exp aggregation, causal EWMA and normalized eigenvalue entropy. The user-supplied 2026 Marčenko–Pastur research reference is identified in [SSIE notes](docs/SSIE_RESEARCH_NOTES.md) with replication caveats. Arithmetic tensor geometry sources are described as author preprints and claims pending independent mathematical assessment. No Git remote is configured. GitHub was not pushed. The only previously connected repository was unrelated `educ_app`, and the matching public `rbd3453/swanclock` repository is owned by another user and is not pushable from this account.
