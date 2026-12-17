import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getCurrency, getStress, getReleases } from "../lib/data/markets";
import { GET } from "../app/api/v1/markets/route";
vi.mock("server-only", () => ({}));
const cache = vi.hoisted(() => new Map<string, Promise<unknown>>());
vi.mock("next/cache", () => ({
  unstable_cache:
    (fn: (...args: unknown[]) => Promise<unknown>, key: string[]) =>
    (...args: unknown[]) => {
      const id = JSON.stringify([key, ...args]);
      if (!cache.has(id)) cache.set(id, fn(...args));
      return cache.get(id);
    },
}));
const now = "2026-12-17T16:30:00.000Z";
const columns =
  "Date,OFR FSI,Credit,Equity valuation,Safe assets,Funding,Volatility,United States,Other advanced economies,Emerging markets";
const row = (date: string, value: number) =>
  [date, value, value, 0, 0, 0, 0, 0, 0, value].join(",");
const currency = (date: string, value: string) =>
  `<Cube time="${date}"><Cube currency="USD" rate="${value}"/><Cube currency="GBP" rate="0.80"/><Cube currency="JPY" rate="180"/></Cube>`;
const fx = (data: string) =>
  "<gesmes:Envelope><Cube>" + data + "</Cube></gesmes:Envelope>";
const item = (domain: string, date: string) =>
  `<item><title><![CDATA[Example release]]></title><link>https://${domain}/press1</link><pubDate>${date}</pubDate></item>`;
const request = () => new Request("https://app.test/api/v1/markets");
const mock = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(now));
  vi.stubGlobal("fetch", mock);
});
afterEach(() => {
  cache.clear();
  mock.mockReset();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
test("OFR compares only previous observations, counts ties by half and ignores future dates", async () => {
  const series = Array.from({ length: 253 }, (_, i) =>
    row(
      new Date(Date.parse("2026-12-15") - (252 - i) * 864e5)
        .toISOString()
        .slice(0, 10),
      i === 252 ? 0 : i < 125 ? -1 : i < 127 ? 0 : 1,
    ),
  );
  mock.mockResolvedValueOnce(
    new Response([columns, ...series, row("2026-12-18", 2)].join("\r\n")),
  );
  const s = await getStress();
  expect(s).toMatchObject({
    observedAt: "2026-12-15",
    status: "ok",
    checkedAt: now,
  });
  expect(s.data?.rank).toBe(50);
  expect(s.data?.rows).toHaveLength(253);
  expect(s.data?.categories).toHaveLength(5);
  expect(s.data?.regions).toHaveLength(3);
  vi.setSystemTime(new Date("2026-12-18T09:00:00Z"));
  expect(await getStress()).toMatchObject({
    status: "stale",
    checkedAt: now,
    data: { rank: null },
  });
  expect(mock).toHaveBeenCalledTimes(1);
});
test("short OFR history retains signed values and withholds the percentile", async () => {
  mock.mockResolvedValue(
    new Response([columns, row("2026-12-15", -1.317)].join("\n")),
  );
  const s = await getStress();
  expect(s.data?.rank).toBeNull();
  expect(s.data?.rows[0].value).toBe(-1.317);
});
test.each([
  columns + "\n" + row("2026-12-15", NaN),
  [columns, row("2026-12-15", 2), row("2026-12-15", 3)].join("\n"),
  "other,header\n2,2",
])("rejects malformed OFR data %#", async (body) => {
  mock.mockResolvedValue(new Response(body));
  expect(await getStress()).toMatchObject({
    status: "unavailable",
    data: null,
  });
});
test("ECB preserves quoted rates, sorts by observation date and removes future data", async () => {
  mock.mockResolvedValue(
    new Response(
      fx(
        currency("2026-12-18", "2") +
          currency("2026-12-17", "1.0100") +
          currency("2026-12-16", "1.02"),
      ),
    ),
  );
  const s = await getCurrency();
  expect(s.status).toBe("ok");
  expect(s.observedAt).toBe("2026-12-17");
  expect(s.data?.rows.map((r) => r.USD)).toEqual(["1.02", "1.0100"]);
});
test.each([
  fx(currency("2026-12-17", "0")),
  fx(currency("2026-12-17", "-1")),
  fx(currency("2026-12-17", "1") + currency("2026-12-17", "2")),
  "<!DOCTYPE root><root/>",
])("rejects invalid ECB input %#", async (body) => {
  mock.mockResolvedValue(new Response(body));
  expect((await getCurrency()).status).toBe("unavailable");
});
test("Board releases retain only public federal links and visible dates", async () => {
  mock.mockResolvedValue(
    new Response(
      "<rss><channel>" +
        item("www.federalreserve.gov", "2026-12-16T09:00Z") +
        item("example.org", "2026-12-17T09:00Z") +
        item("www.federalreserve.gov", "2026-12-18T09:00Z") +
        "</channel></rss>",
    ),
  );
  const s = await getReleases();
  expect(s.data).toEqual([
    {
      url: "https://www.federalreserve.gov/press1",
      title: "Example release",
      published: "2026-12-16T09:00:00.000Z",
    },
  ]);
});
test("source outages leave independent data available and never insert simulated observations", async () => {
  mock.mockImplementation(async (url) => {
    if (String(url).includes("ecb.europa.eu"))
      return new Response(fx(currency("2026-12-09", "1.05")));
    throw Error("unavailable");
  });
  const response = await GET(request());
  expect(response.status).toBe(200);
  const { meta, data } = await response.json();
  expect(meta).toMatchObject({ mode: "published", status: "partial" });
  expect(data.ecb.status).toBe("stale");
  for (const id of ["ofr", "fed", "treasury"])
    expect(data[id]).toMatchObject({ status: "unavailable", data: null });
});
test("all feeds down returns 503 and arbitrary URL parameters are rejected", async () => {
  mock.mockRejectedValue(Error("offline"));
  expect((await GET(new Request(request().url + "?url=other"))).status).toBe(
    400,
  );
  expect(mock).not.toHaveBeenCalled();
  const response = await GET(request());
  expect(response.status).toBe(503);
  expect((await response.json()).meta).toMatchObject({
    mode: "published",
    status: "unavailable",
  });
});
