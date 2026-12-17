import { afterEach, expect, test, vi } from "vitest";
import { getDailyRates } from "../lib/data/daily-rates";

vi.mock("server-only", () => ({}));
const cache = vi.hoisted(() => new Map<number, Promise<unknown>>());
vi.mock("next/cache", () => ({
  unstable_cache: (
    fn: (year: number) => Promise<unknown>,
    _key: string[],
    options: { revalidate: number },
  ) => {
    if (options.revalidate !== 3600)
      throw Error("Expected hourly revalidation");
    return (year: number) => {
      if (!cache.has(year)) cache.set(year, fn(year));
      return cache.get(year);
    };
  },
}));

function setup(date: string) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(date + "T17:00:00Z"));
  const request = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", request);
  return request;
}
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  cache.clear();
});

function feed(...rows: [string, string | null][]) {
  return new Response(
    "<feed>" +
      rows
        .map(
          ([date, value]) =>
            `<entry><content><m:properties>
        <d:NEW_DATE m:type="Edm.DateTime">${date}T00:00:00</d:NEW_DATE>
        <d:BC_2YEAR>3.12</d:BC_2YEAR>
        ${value === null ? "" : `<d:BC_10YEAR>${value}</d:BC_10YEAR>`}
      </m:properties></content></entry>`,
        )
        .join("") +
      "</feed>",
  );
}

test("Treasury yields retain observation dates, units and retrieval time across cached reads", async () => {
  const request = setup("2026-12-31");
  request.mockResolvedValueOnce(
    feed(
      ["2026-12-30", "4.84"],
      ["2026-02-30", "8.11"],
      ["2026-11-30", "0"],
      ["2026-12-30", "4.84"],
      ["2026-11-29", "0x14"],
      ["2025-12-31", "4.01"],
      ["2026-10-27", "2.05"],
      ["2026-10-27", "2.75"],
    ),
  );
  const rates = await getDailyRates();
  expect(rates).toMatchObject({
    rows: [
      { date: "2026-11-30T00:00:00.000Z", value: 0 },
      { date: "2026-12-30T00:00:00.000Z", value: 4.84 },
    ],
    checkedAt: "2026-12-31T17:00:00.000Z",
    status: "ok",
  });
  expect(request).toHaveBeenCalledWith(
    rates.source,
    expect.objectContaining({
      redirect: "error",
      signal: expect.any(AbortSignal),
    }),
  );
  expect(rates.source).toMatch(
    /^https:\/\/home\.treasury\.gov\/.*field_tdr_date_value=2026$/,
  );
  vi.advanceTimersByTime(30 * 60_000);
  expect(await getDailyRates()).toEqual(rates);
  expect(request).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(2 * 3_600_000);
  expect((await getDailyRates()).status).toBe("stale");
});

test("the 365-day window crosses New Year without inventing a holiday rate", async () => {
  const request = setup("2026-01-02");
  request
    .mockResolvedValueOnce(
      feed(
        ["2025-01-02", "5.12"],
        ["2025-01-03", "5.05"],
        ["2025-12-31", "4.84"],
      ),
    )
    .mockResolvedValueOnce(
      feed(["2026-01-02", "4.19"], ["2026-01-03", "4.21"]),
    );
  const rates = await getDailyRates();
  expect(request).toHaveBeenCalledTimes(2);
  expect(rates.status).toBe("ok");
  expect(rates.rows).toEqual([
    { date: "2025-01-03T00:00:00.000Z", value: 5.05 },
    { date: "2025-12-31T00:00:00.000Z", value: 4.84 },
    { date: "2026-01-02T00:00:00.000Z", value: 4.19 },
  ]);
});

test.each([null, "", "NaN", "101"])(
  "missing or invalid latest 10Y (%s) leaves the earlier reading stale",
  async (value) => {
    const request = setup("2026-12-31");
    request.mockResolvedValueOnce(
      feed(["2026-12-30", "4.1"], ["2026-12-31", value]),
    );
    const rates = await getDailyRates();
    expect(rates.status).toBe("stale");
    expect(rates.rows).toEqual([
      { date: "2026-12-30T00:00:00.000Z", value: 4.1 },
    ]);
  },
);

test("old observations stay stale even after a successful retrieval", async () => {
  setup("2026-12-31").mockResolvedValueOnce(feed(["2026-12-23", "4.13"]));
  expect((await getDailyRates()).status).toBe("stale");
});

test("a failed current-year feed leaves previous December visible with its original source", async () => {
  const request = setup("2026-01-02");
  request
    .mockResolvedValueOnce(feed(["2025-12-31", "4.8"]))
    .mockRejectedValueOnce(Error("Timeout"));
  const rates = await getDailyRates();
  expect(rates.status).toBe("stale");
  expect(rates.rows).toHaveLength(1);
  expect(rates.source).toMatch(/=2025$/);
});

test("an upstream outage and malformed XML provide no rates or fabricated check time", async () => {
  const request = setup("2026-12-17");
  request
    .mockResolvedValueOnce(new Response("", { status: 429 }))
    .mockResolvedValueOnce(new Response("<feed><entry>"));
  expect(await getDailyRates()).toMatchObject({
    rows: [],
    checkedAt: null,
    status: "unavailable",
  });
  await getDailyRates();
  expect(request).toHaveBeenCalledTimes(2);
});
