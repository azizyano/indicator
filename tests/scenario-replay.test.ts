import { expect, test } from "vitest";
import { replayWindows } from "../lib/scoring/scenario-replay";

const point = (day: number, score: number | null) => ({
  time: new Date(Date.UTC(2026, 0, day, 21)).toISOString(),
  score,
});
const empty = { count: 0, median: null, low: null, high: null };

test("replay prefers recent disjoint windows including the five-point boundary", () => {
  const series = [
    point(1, 44.99),
    point(2, 20),
    point(3, 45),
    point(4, 41),
    point(5, 50),
    point(6, 55),
    point(7, 63),
    point(8, 50),
  ];
  expect(replayWindows(series, 1)).toEqual({
    count: 2,
    median: 2,
    low: -4,
    high: 8,
  });
});

test.each([1, 7, 30, 90])(
  "replay requires exactly %i UTC calendar days",
  (days) => {
    const anchor = point(days + 10, 20);
    const series = [point(1, 20), point(2 + days, 0), anchor];
    expect(replayWindows(series, days)).toEqual(empty);
    expect(
      replayWindows([point(1, 20), point(1 + days, 0), anchor], days),
    ).toEqual({ count: 1, median: -20, low: -20, high: -20 });
  },
);

test("replay excludes the anchor, future rows, missing and ambiguous endpoints", () => {
  const series = [
    point(1, 50),
    point(2, null),
    point(3, 50),
    point(4, 80),
    point(4, 75),
    point(5, 50),
    point(7, 50),
    point(8, 25),
    point(6, 50),
  ];
  expect(replayWindows(series, 1)).toEqual(empty);
  expect(
    replayWindows([point(1, 50), point(2, 70), point(3, null)], 1),
  ).toEqual(empty);
  expect(replayWindows([], 7)).toEqual(empty);
  expect(() => replayWindows(series, 0)).toThrow(RangeError);
});
