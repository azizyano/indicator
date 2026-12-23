import { expect, test } from "vitest";
import { parseCyber } from "../lib/data/cyber-providers";
import type { CyberEvent } from "../lib/data/archive-format";
import {
  cyberPoint,
  decay,
  emptySignals,
  knownEvents,
  normalize,
} from "../lib/scoring/cyber";
import {
  cyberFunds,
  benchmarks,
  cyberMarket,
} from "../lib/scoring/cyber-market";

const now = "2026-12-23T12:30:00.000Z";
const event: CyberEvent = {
  id: "incident-a",
  kind: "infrastructure",
  cause: "confirmed_cyber",
  source: "Agency A",
  operator: "Operator A",
  sector: "Payments",
  published: now,
  began: null,
  ended: null,
  active: null,
  url: "https://example.gov/report",
  title: "Service event",
  severity: 80,
  confidence: 0.95,
};
test("causal incident decay, publication cutoffs and duplicate handling", () => {
  const at = Date.parse(now);
  expect(decay(event, at)).toBe(76);
  expect(decay(event, at + 4 * 864e5)).toBe(38);
  expect(
    knownEvents(
      [
        event,
        event,
        { ...event, id: "b", firstSeen: "2026-12-24T00:00:00.000Z" },
      ],
      at,
    ),
  ).toHaveLength(1);
});
test("Cloudflare accepts only operational metadata and never infers a malicious cause", () => {
  const p = {
    id: "abc",
    created_at: "2026-12-23T11:30:00Z",
    shortlink: "https://www.cloudflarestatus.com/incidents/abc",
    impact: "major",
    status: "investigating",
    name: "Speculation about a malicious actor",
  };
  const r = parseCyber(
    "cloudflare",
    JSON.stringify({
      incidents: [p, { ...p, id: "def", status: "scheduled" }],
    }),
    now,
  );
  expect(r.data).toMatchObject([
    {
      id: "abc",
      cause: "unknown",
      kind: "outage",
      active: true,
      title: "Cloudflare major disruption",
    },
  ]);
});
test("CISA original directive and its revisions yield one government event", () => {
  const original = `<article><time datetime="2026-12-21T12:00:00Z"></time><div class="c-teaser__meta">Emergency Directive</div><a href="/news-events/directives/ed-26-04-example"></a></article>`;
  const revision = original.replace("/ed-26", "/v1-ed-26");
  expect(parseCyber("cisa", original + revision, now).data).toMatchObject([
    { id: "ED-26-04", kind: "directive" },
  ]);
});
test("normalization bounds, sample minimum, smoothing and operational classification gates", () => {
  expect(normalize(100, [10, 10, 10], false)).toBe(100);
  expect(normalize(0, [0, 0, 0], true)).toBe(0);
  const complete = { M: 80, I: 80, G: 80, Q: 80, D: 80 };
  const av = { fresh: true, reliability: 1, sources: 2 };
  const evidence = { M: av, I: av, G: av, Q: av, D: av };
  const empty = cyberPoint(now, complete, evidence, [], []);
  expect(empty).toMatchObject({
    raw: null,
    smoothed: null,
    classification: "Insufficient data",
  });
  const history = Array.from({ length: 30 }, (_, i) => ({
    ...empty,
    time: new Date(Date.parse(now) - (30 - i) * 864e5).toISOString(),
    signals: { M: 1, I: 1, G: 1, Q: 1, D: 1 },
    smoothed: 10,
  }));
  expect(
    cyberPoint(now, { ...emptySignals(), M: 100 }, { M: av }, [], history).raw,
  ).toBeNull();
  expect(cyberPoint(now, complete, evidence, [], history)).toMatchObject({
    raw: 100,
    smoothed: 28,
    alpha: 0.2,
    convergence: 0,
  });
  expect(
    cyberPoint(now, complete, evidence, [event, event], history),
  ).toMatchObject({
    convergence: 0,
    alpha: 0.65,
    confirmed: 1,
    classification: "High",
  });
  expect(
    cyberPoint(
      now,
      complete,
      evidence,
      [event, { ...event, source: "Agency B", operator: "Operator B" }],
      history,
    ),
  ).toMatchObject({ convergence: 8, alpha: 0.65, confirmed: 2 });
});
test("ETF comparison uses matched observed sessions and excludes later-released bars", () => {
  const bars = Object.fromEntries(
    [...cyberFunds, ...benchmarks].map((symbol) => [
      symbol,
      Array.from({ length: 61 }, (_, i) => {
        const time = new Date(Date.parse(now) - (60 - i) * 864e5).toISOString();
        return {
          date: time.slice(0, 10),
          available: time,
          close: 100 + i * (symbol === "QQQ" || symbol === "SPY" ? 1 : 2),
          volume: 110,
        };
      }),
    ]),
  ) as Parameters<typeof cyberMarket>[0];
  expect(cyberMarket(bars, now)?.relative).toHaveLength(3);
  bars.HACK[60].available = "2026-12-24T00:00:00.000Z";
  expect(cyberMarket(bars, now)).toBeNull();
});
