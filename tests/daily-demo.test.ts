import { expect, test, vi } from "vitest";
import { dailyDemo, demo } from "../lib/data/read";
import { index } from "../lib/scoring/model";
import { api } from "../lib/api";

test("each new UTC day extends the original simulation without changing historical scores", () => {
  const reference = demo();
  const previous = dailyDemo(Date.parse("2026-12-16T23:59:59.999Z"));
  const current = dailyDemo(Date.parse("2026-12-17T00:00:00Z"));
  expect(current.series.slice(0, reference.series.length)).toEqual(
    reference.series,
  );
  expect(current.series[reference.series.length].time).toBe(
    "2026-12-01T00:00:00.000Z",
  );
  expect(current.series.length).toBe(reference.series.length + 17);
  expect(current.series.slice(0, -1)).toEqual(previous.series);
  expect(current.point.time).toBe("2026-12-17T00:00:00.000Z");
  expect(current.point.prices).not.toEqual(previous.point.prices);
  expect(current.point.score).toEqual(index(current.point.factors).score);
  expect(current.events.every((e) => e.published <= current.point.time)).toBe(
    true,
  );
  expect(current.events[0].published).toBe(current.point.time);
  expect(current.mode).toBe("simulated");
  expect(current.freshness).toBe("simulated");
  expect(dailyDemo(Date.parse("2026-12-18T01:00:00+02:00"))).toBe(current);
});

test("weekend and New Year transitions are reproducible across cold starts", () => {
  const sunday = Date.parse("2026-12-20T12:30:00Z");
  const sample = dailyDemo(sunday);
  expect(sample.series.slice(-3).map((p) => p.time.slice(0, 10))).toEqual([
    "2026-12-18",
    "2026-12-19",
    "2026-12-20",
  ]);
  const next = dailyDemo(Date.parse("2027-01-01T00:00:00Z"));
  expect(next.point.time).toBe("2027-01-01T00:00:00.000Z");
  expect(next.series.slice(0, sample.series.length)).toEqual(sample.series);
  expect(dailyDemo(sunday)).toEqual(sample);
});

test("the simulated API expires before midnight and shares the new point with history", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    const load = async () => dailyDemo();
    const request = new Request("https://app.test/?limit=2");
    vi.setSystemTime(new Date("2026-12-16T23:59:59Z"));
    const previous = await api(request, "indicators/latest", load);
    expect(previous.headers.get("Cache-Control")).toBe("no-store");
    vi.setSystemTime(new Date("2026-12-17T00:00:00Z"));
    const current = await api(request, "indicators/latest", load);
    const history = await api(request, "indicators/history", load);
    const { data } = await history.json();
    expect(data[0]).toEqual((await current.json()).data);
    expect(data[0].observedAt).toBe("2026-12-17T00:00:00.000Z");
    expect(data[1]).toEqual((await previous.json()).data);
  } finally {
    vi.useRealTimers();
  }
});
