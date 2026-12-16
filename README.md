# SwanClock AI

Detect emerging risks. Understand market anomalies. Stay informed.

Experimental risk research with a public Next.js interface, PostgreSQL ingestion worker and independent Python laboratory. There is no validated global forecast. The default mode is a fixed synthetic scenario. The historical lab is a separate, later-vintage Treasury study.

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

The browser suite uses installed Chrome locally. CI installs Playwright Chromium. Run npm run fixtures and npm run spec to regenerate the fixed simulation and OpenAPI schema. Research downloads are separate from production. Run python research/download.py and python research/study.py to recreate the rates study. Compare SHA-256 digests to research/manifest.json before treating outputs as the same vintage.

[Architecture](docs/ARCHITECTURE.md) · [Sources](docs/DATA_SOURCES.md) · [Model](docs/METHODOLOGY.md) · [Protocol](research/PROTOCOL.md) · [Integrations](integrations/README.md) · [Build report](BUILD_REPORT.md)

[Spectral lab](https://swanclock-ai.vercel.app/ssie) · [Support research](https://swanclock-ai.vercel.app/support) · [SSIE research notes](docs/SSIE_RESEARCH_NOTES.md)
