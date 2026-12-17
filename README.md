# SwanClock AI

Detect emerging risks. Understand market anomalies. Stay informed.

Experimental risk research with a public Next.js interface, PostgreSQL ingestion worker and independent Python laboratory. [Market data](https://swanclock-ai.vercel.app/) opens first with the OFR Financial Stress Index, ECB euro reference rates, U.S. Treasury yields and Federal Reserve releases. [GET /api/v1/markets](https://swanclock-ai.vercel.app/api/v1/markets) returns these four published feeds with dates, sources and freshness. No key or database is required for the published view.

The separate [simulation](https://swanclock-ai.vercel.app/?view=simulation) adds a synthetic observation at midnight UTC every day. Scenario Lab, the widget and the v1 index endpoints still use this six-factor dataset in demo mode. Neither the simulation nor the published stress percentile is a forecast. The historical lab is a separate, later-vintage Treasury study.

## Local setup

Use Node 22, npm and Python 3.12. No keys are needed for the demo.

```sh
npm ci
npm run dev -- --webpack
```

Open http://localhost:3000. For live ingestion, copy .env.example to .env.local, set SWAN_MODE=live and DATABASE_URL to a dedicated PostgreSQL database. Run npm run migrate with schema privileges, then npm run ingest with the writer role. See [operations](docs/OPERATIONS.md) before enabling external integrations. Global indicators intentionally remain unavailable with agency-only data.

## Checks

```sh
npm run lint
npm run typecheck
npm test
python -m pip install -r research/requirements.txt
python -m pytest research -q
npm run build
npm run e2e
```

The browser suite uses installed Chrome locally. CI installs Playwright Chromium. Run npm run fixtures and npm run spec to regenerate the reference simulation and OpenAPI schema. No cron job or daily redeploy is needed for the demo. Research downloads are separate from production. Run python research/download.py and python research/study.py to recreate the rates study. Compare SHA-256 digests to research/manifest.json before treating outputs as the same vintage.

[Architecture](docs/ARCHITECTURE.md) · [Sources](docs/DATA_SOURCES.md) · [Model](docs/METHODOLOGY.md) · [Protocol](research/PROTOCOL.md) · [Integrations](integrations/README.md) · [Build report](BUILD_REPORT.md)

[Scenario Lab](https://swanclock-ai.vercel.app/scenarios) · [Spectral lab](https://swanclock-ai.vercel.app/ssie) · [Support research](https://swanclock-ai.vercel.app/support) · [SSIE research notes](docs/SSIE_RESEARCH_NOTES.md)

## Scenario Lab

Click **Simulate the future** above Risk history or open `/scenarios`. Select 24 hours, 7, 30 or 90 calendar days. Choose a preset, adjust the six factor shifts or try `Market stress +20, liquidity stress +10`. Set the time to full effect independently of the horizon. Export CSV includes all paths and their starting and target factors. Reset restores the initial seven-day comparison.

The four event examples use explicit assumptions. The parser runs locally and rejects unsupported queries. It requires no model key. See [scenario methodology](docs/METHODOLOGY.md#scenario-lab) for the timing, limitations and replay rules.
