import { expect, test } from "vitest";
import { parseQuarter, loadCalendar } from "../lib/data/status-history";
import { buildCyberSeries, eventHours } from "../lib/data/cyber-series";
import type { CyberEvent, Feed } from "../lib/data/archive-format";
import { cyberMetrics } from "../lib/scoring/cyber";
import { dayMs } from "../lib/data/freshness";

const now = "2026-12-30T11:00:00.000Z";
const stamp = (n: number) =>
  new Date(Date.parse(now) - n * dayMs).toISOString();
const page = (stamp: string) => {
  const props = JSON.stringify({
    start_time: "2026-10-01T00:00:00Z",
    end_time: "2026-12-31T23:59:59Z",
    months: [
      {
        year: 2026,
        incidents: [
          { code: "abc", timestamp: stamp, impact: "major" },
          { code: "def", timestamp: stamp, impact: "maintenance" },
        ],
      },
      { year: 2026, incidents: [] },
      { year: 2026, incidents: [] },
    ],
  });
  return (
    '<div data-react-class="HistoryIndex" data-react-props="' +
    props.replaceAll('"', "&quot;") +
    '"></div>'
  );
};
const html = page("Dec <var>28</var>, 23:30 - Dec 29, 01:30 UTC");
const report = parseQuarter("github", html, now).data[0];
const feed = (data: CyberEvent[] | null): Feed<CyberEvent[]> => ({
  data,
  source: "https://example.com/",
  observedAt: now,
  fetchedAt: now,
  lastSuccessfulFetch: now,
  errorMessage: null,
  consecutiveFailures: 0,
});
const feeds = {
  github: feed([report]),
  vercel: feed([]),
  cloudflare: feed(null),
  google: feed(null),
  azure: feed(null),
  aws: feed(null),
  nist: feed(null),
  cisa: feed([
    {
      ...report,
      kind: "directive",
      published: stamp(170),
      began: null,
      ended: null,
    },
  ]),
};
test("public calendar preserves UTC boundaries, excludes maintenance and rejects incomplete coverage", async () => {
  expect(parseQuarter("github", html, now).data).toMatchObject([
    {
      cause: "unknown",
      began: "2026-12-28T23:30:00.000Z",
      ended: "2026-12-29T01:30:00.000Z",
    },
  ]);
  expect(() => parseQuarter("vercel", page("unsupported time"), now)).toThrow();
  await expect(loadCalendar("github", now, async () => html)).rejects.toThrow(
    "Discontinuous",
  );
});
test("duration counts only overlapping minutes between distinct providers", () => {
  const end = Date.parse(report.ended!);
  expect(eventHours([report, report], end)).toBe(0);
  expect(
    eventHours(
      [
        report,
        report,
        { ...report, operator: "Vercel", began: "2026-12-29T01:00:00.000Z" },
      ],
      end,
    ),
  ).toBeCloseTo(100 / 48);
});
test("reconstruction waits for completed reports, and live scores retain coverage and daily gates", () => {
  const series = buildCyberSeries(
    feeds,
    now,
    [],
    Date.parse("2026-09-01T00:00:00Z"),
  );
  const point = series.at(-1)!;
  expect(series[29].smoothed).toBeNull();
  expect(series.at(-3)?.signals.I).toBe(0);
  expect(series.at(-2)?.signals.I).toBeGreaterThan(0);
  expect(series.at(-2)?.reconstructed).toBe(true);
  expect(point).toMatchObject({
    coverage: 75,
    confirmed: 0,
    reconstructed: false,
    signals: { M: null, Q: null },
  });
  expect(point.smoothed).toBeGreaterThan(0);
  expect(cyberMetrics(point, series).change7d).not.toBeNull();
  const again = buildCyberSeries(
    { ...feeds, github: feed([report, report]) },
    now,
    series,
  ).at(-1)!;
  expect(again).toEqual(point);
  const polled = buildCyberSeries(feeds, now, [
    ...series.slice(0, -1),
    { ...point, time: "2026-12-30T08:00:00.000Z", smoothed: 99 },
  ]).at(-1)!;
  expect(polled.smoothed).toBe(point.smoothed);
  const missing = buildCyberSeries(
    { ...feeds, vercel: feed(null) },
    now,
    series,
  ).at(-1)!;
  expect(missing.signals.I).toBeNull();
  expect(missing.smoothed).toBeNull();
  expect(missing.confidence).toBeLessThan(point.confidence);
});
