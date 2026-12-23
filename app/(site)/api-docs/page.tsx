import Link from "next/link";
import { paths } from "@/lib/api";
import { origin } from "@/lib/security/env";
export const metadata = { title: "Public API" };
export default function Page() {
  const url = origin() + "/api/v1/indicators/latest";
  return (
    <article className="prose">
      <h1>Public API</h1>
      <p>
        Read-only JSON over HTTPS. No API key is required. Public responses
        permit cross-origin reads and can be cached for five minutes. The
        per-instance limit is 100 requests per minute per client on Vercel. Back
        off on HTTP 429.
      </p>
      <p>
        Each v1 response contains meta and data. Read mode, freshness, coverage
        and observedAt before interpreting any score. Null indicates
        unavailable. In simulated mode a new point is added at midnight UTC each
        day. These scores describe a fictional market. Freshness and coverage
        refer to the global panel. A curve-only anomaly is labeled separately.
      </p>
      <h2>Published market data</h2>
      <p>
        <Link
          href="/api/v1/markets"
          target="_blank"
          rel="noreferrer"
          prefetch={false}
        >
          GET /api/v1/markets
        </Link>{" "}
        returns the OFR Financial Stress Index, ECB euro reference rates, the
        U.S. 10-year Treasury yield and Federal Reserve releases. Each source
        includes its own status, observation date, retrieval time and link. The
        endpoint takes no parameters. It returns partial results when possible
        and HTTP 503 when all four sources are unavailable.
      </p>
      <h2>Cyber Risk and freshness</h2>
      <ul>
        <li>
          <code>GET /api/cyber-risk</code> returns the latest CSI snapshot and
          confidence.
        </li>
        <li>
          <code>GET /api/cyber-risk/history</code>, <code>/components</code> and{" "}
          <code>/incidents</code> return the corresponding records. These
          endpoints accept an optional <code>date=YYYY-MM-DD</code>.
        </li>
        <li>
          <code>GET /api/sources/status</code> returns per-feed health,
          publication timing and the archive state.
        </li>
        <li>
          <code>GET /api/health/freshness</code> returns HTTP 503 when
          publication is overdue or a source is degraded.
        </li>
      </ul>
      <h2>SwanClock endpoints</h2>
      {paths.map((p) => (
        <p key={p}>
          <a href={"/api/v1/" + p}>GET /api/v1/{p}</a>
        </p>
      ))}
      <p>
        <Link prefetch={false} href="/api/health">
          GET /api/health
        </Link>{" "}
        · <a href="/openapi.json">OpenAPI 3.1</a>
      </p>
      <p>
        Lists accept limit (1–100, default 30) and offset (0–100000). History
        and events accept inclusive UTC dates from and to. History returns
        newest first. Invalid query parameters return 400. Health returns 503 if
        the configured live database is unavailable.
      </p>
      <h2>JavaScript</h2>
      <pre>
        {'const r = await fetch("' +
          url +
          '")\nif (r.ok) console.log((await r.json()).data)'}
      </pre>
      <h2>Python</h2>
      <pre>
        {'import json, urllib.request\nwith urllib.request.urlopen("' +
          url +
          '", timeout=10) as r:\n    print(json.load(r)["data"])'}
      </pre>
      <h2>Widget</h2>
      <p>
        <Link href="/builder">Build an iframe</Link> or include the standalone
        script.
      </p>
      <pre>
        {'<script src="' +
          origin() +
          '/embed.js" data-layout="compact" data-theme="dark"></script>'}
      </pre>
    </article>
  );
}
