import { expect, test } from "vitest";
import { parseScenarioPrompt } from "../lib/scoring/scenario-prompt";

test.each([
  ["What happens if Bitcoin drops 20%?", [15, 10, 5, 0, 0, 10]],
  ["What if oil reaches $150?", [15, 10, 0, 0, 0, 5]],
  [
    "What if the Federal Reserve unexpectedly raises rates?",
    [10, 5, 5, 0, 0, 20],
  ],
  [
    "What if a major quantum computing breakthrough occurs?",
    [0, 15, 0, 10, 0, 0],
  ],
] as const)("recognizes an illustrative scenario — %s", (question, deltas) => {
  const result = parseScenarioPrompt(question);
  expect(result?.deltas).toEqual(deltas);
  expect(result?.explanation).toContain("illustrative assumptions");
});

test("shorthand templates return independent editable arrays", () => {
  const first = parseScenarioPrompt(" BTC   falling by 20 percent ")!;
  first.deltas[0] = 100;
  expect(parseScenarioPrompt("Bitcoin drops 20%")?.deltas[0]).toBe(15);
  expect(parseScenarioPrompt("Oil reaching $150")?.deltas[0]).toBe(15);
  expect(parseScenarioPrompt("Fed raising rates")?.deltas[5]).toBe(20);
  expect(parseScenarioPrompt("Major quantum breakthrough")?.deltas[3]).toBe(10);
});

test("assigns signed point changes by factor name in model order", () => {
  expect(
    parseScenarioPrompt("Market stress +20, liquidity stress +10")?.deltas,
  ).toEqual([20, 0, 0, 0, 0, 10]);
  expect(
    parseScenarioPrompt(
      "Geopolitical risk −100 points, breaking news +100, technology disruption -5 and cross-market anomalies +3 pts",
    )?.deltas,
  ).toEqual([0, 100, 3, -5, -100, 0]);
});

test("rejects unsupported events and invalid or ambiguous changes in full", () => {
  for (const prompt of [
    "",
    "market stress higher",
    "Market stress +101",
    "Market stress -101",
    "Market stress +2.5",
    "Market stress +10%",
    "market stress +1, Market stress -2",
    "market stress +3, oil +4",
    "Market stress +1 or breaking news +2",
    "What if Bitcoin rises 20%?",
    "Bitcoin drops 25%",
    "Oil falls to $150",
    "Oil reaches $1500",
    "Fed does not raise rates",
    "Fed raises rates by 50 basis points",
    "Bitcoin drops 20% and oil reaches $150",
    "No quantum breakthrough",
    " ".repeat(321) + "Bitcoin drops 20%",
  ])
    expect(parseScenarioPrompt(prompt), prompt).toBeNull();
});
