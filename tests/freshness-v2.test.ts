import { expect, test, vi } from "vitest";
import type { Archive } from "../lib/data/archive-format";
import { freshness, isSession } from "../lib/data/freshness";
import { refreshArchive } from "../lib/data/publisher";
import { GET } from "../app/api/v1/markets/route";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
const state = vi.hoisted(() => ({ archive: null as Archive | null }));
vi.mock("../lib/data/archive", () => ({
  getArchive: async () => state.archive,
  checkArchive: () => ({ status: "current" }),
}));
const opening = "2026-12-17T18:00:00.000Z";
const feed = (observedAt: string, time: string) => ({
  observedAt,
  fetchedAt: time,
  lastSuccessfulFetch: time,
  errorMessage: null,
  consecutiveFailures: 0,
  source:
    "https://www.financialresearch.gov/financial-stress-index/data/fsi.csv",
});
const columns =
  "Date,OFR FSI,Credit,Equity valuation,Safe assets,Funding,Volatility,United States,Other advanced economies,Emerging markets";
const row = (date: string, value: number) =>
  `${date},${value},${value},0,0,0,0,${value},0,0`;
const api = async () => {
  const response = await GET(new Request("https://swan.test/api/v1/markets"));
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  return (await response.json()).data.ofr;
};
test("scheduled archive advances Dec 17 to Dec 18, survives an outage, then recovers without a code change", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(Error("offline")));
  try {
    const inputs =
      (latest: string, fail = false) =>
      async (url: string) => {
        if (url.includes("fsi.csv") && !fail)
          return [columns, row("2026-12-16", 1), row(latest, 2)].join("\n");
        throw Error("Timed out");
      };
    vi.setSystemTime(new Date(opening));
    state.archive = await refreshArchive(null, opening, inputs("2026-12-17"));
    expect((await api()).data.rows.at(-1).date).toBe("2026-12-17");
    const release = "2026-12-22T18:00:00.000Z";
    vi.setSystemTime(new Date(release));
    const advanced = await refreshArchive(
      state.archive,
      release,
      inputs("2026-12-18"),
    );
    state.archive = JSON.parse(JSON.stringify(advanced));
    const next = await api();
    expect(next.observedAt).toBe("2026-12-18");
    expect(next.data.rows.map((p: { date: string }) => p.date)).toEqual([
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
    ]);
    expect(next.health.status).toBe("expected_publication_delay");
    const outage = "2026-12-22T19:00:00.000Z";
    vi.setSystemTime(new Date(outage));
    state.archive = await refreshArchive(
      state.archive,
      outage,
      inputs("2026-12-18", true),
    );
    expect(await api()).toMatchObject({
      status: "stale",
      observedAt: "2026-12-18",
      health: {
        lastSuccessfulFetch: release,
        fetchedAt: outage,
        errorMessage: "Timed out",
        consecutiveFailures: 1,
      },
    });
    const recovery = "2026-12-23T18:30:00.000Z";
    vi.setSystemTime(new Date(recovery));
    state.archive = await refreshArchive(
      state.archive,
      recovery,
      inputs("2026-12-21"),
    );
    expect(await api()).toMatchObject({
      observedAt: "2026-12-21",
      health: {
        status: "expected_publication_delay",
        consecutiveFailures: 0,
        errorMessage: null,
      },
    });
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    state.archive = null;
  }
});

test("a missed publication cannot pin the API to the old OFR observation", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(new Date("2026-12-28T18:00:00Z"));
    state.archive = await refreshArchive(
      null,
      "2026-12-26T04:44:48.760Z",
      async (url) => {
        if (url.includes("fsi.csv"))
          return [columns, row("2026-12-23", -2.255)].join("\n");
        throw Error("offline");
      },
    );
    const official = vi.fn(async (url: string) => {
      if (url.includes("fsi.csv"))
        return new Response(
          [columns, row("2026-12-23", -2.255), row("2026-12-24", -2.12)].join(
            "\n",
          ),
        );
      throw Error("offline");
    });
    vi.stubGlobal("fetch", official);
    expect(await api()).toMatchObject({
      observedAt: "2026-12-24",
      delivery: "direct",
    });
    official.mockImplementation(async (url) => {
      if (url.includes("fsi.csv"))
        return new Response([columns, row("2026-12-22", -2)].join("\n"));
      throw Error("offline");
    });
    expect(await api()).toMatchObject({
      observedAt: "2026-12-23",
      delivery: "archive",
      status: "stale",
    });
    official.mockRejectedValue(Error("offline"));
    expect(await api()).toMatchObject({
      observedAt: "2026-12-23",
      delivery: "archive",
      status: "stale",
    });
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    state.archive = null;
  }
});
test("OFR deadline uses Eastern time, skips weekends and leaves a window for scheduled delivery", () => {
  const now = "2026-12-23T10:00:00.000Z";
  const result = freshness("ofr", feed("2026-12-18", now), Date.parse(now));
  expect(result).toMatchObject({
    expectedObservation: "2026-12-18",
    status: "expected_publication_delay",
    expectedNextUpdate: "2026-12-23T17:00:00.000Z",
  });
  const after = "2026-12-23T18:05:00.000Z";
  expect(
    freshness("ofr", feed("2026-12-18", after), Date.parse(after)).status,
  ).toBe("stale");
  const summer = "2026-07-06T12:00:00.000Z";
  expect(
    freshness("ofr", feed("2026-06-30", summer), Date.parse(summer))
      .expectedNextUpdate,
  ).toBe("2026-07-06T16:00:00.000Z");
});
test("TARGET, US market and Treasury calendars distinguish closures", () => {
  expect(isSession("2026-12-25", "ecb")).toBe(false);
  expect(isSession("2026-04-06", "ecb")).toBe(false);
  expect(isSession("2026-04-03", "us")).toBe(false);
  expect(isSession("2026-11-11", "us")).toBe(true);
  expect(isSession("2026-11-11", "treasury")).toBe(false);
  const now = "2026-12-26T13:00:00.000Z";
  expect(
    freshness("ofr", feed("2026-12-22", now), Date.parse(now)).status,
  ).toBe("market_closed");
});

test("an RSS response with an earlier same-day release cannot replace the last good snapshot", async () => {
  const rss = (hour: number) =>
    `<rss><channel><item><title>Release</title><link>https://www.federalreserve.gov/release${hour}</link><pubDate>2026-12-23T${hour}:00:00Z</pubDate></item></channel></rss>`;
  const download = (hour: number) => async (url: string) => {
    if (url.includes("federalreserve.gov")) return rss(hour);
    throw Error("Timed out");
  };
  const previous = await refreshArchive(
    null,
    "2026-12-23T20:00:00.000Z",
    download(18),
  );
  const next = await refreshArchive(
    previous,
    "2026-12-23T21:00:00.000Z",
    download(17),
  );
  expect(next.feeds.fed).toMatchObject({
    observedAt: "2026-12-23T18:00:00.000Z",
    errorMessage: "Source regressed",
  });
  expect(next.feeds.fed.data).toEqual(previous.feeds.fed.data);
});
