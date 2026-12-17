import { cluster, type Story } from "../indicators/news";
import { calculate, type Day } from "../scoring/model";
import { clamp, round } from "../indicators/math";
export const anchor = "2026-11-30T21:00:00.000Z";
const day = 86_400_000;
const referenceSessions = 450;
export function fixtures(seed = 37, through = Date.parse(anchor)) {
  let state = seed;
  function rand() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  function noise() {
    return rand() + rand() + rand() + rand() - 2;
  }
  const days: Day[] = [];
  let prices = [5400, 18500, 2500, 102, 72000, 95, 180, 75];
  let t = Date.parse(anchor);
  const dates: string[] = [];
  while (dates.length < referenceSessions) {
    if (new Date(t).getUTCDay() % 6) dates.unshift(new Date(t).toISOString());
    t -= day;
  }
  // Keep the original weekday replay and its seed sequence intact. New
  // simulated sessions use calendar days starting at the next UTC midnight.
  const start = (Math.floor(Date.parse(anchor) / day) + 1) * day;
  for (let time = start; time <= through; time += day)
    dates.push(new Date(time).toISOString());
  for (const [i, time] of dates.entries()) {
    const wave =
      0.5 +
      0.23 * Math.sin(i / 8) +
      0.17 * Math.cos(i / 23) +
      0.08 * Math.sin(i / 3);
    const shock = i % 59 > 53 || (i > 443 && i < referenceSessions);
    const m = noise() * (0.5 + wave * 1.5) - (shock ? 0.66 : 0);
    const r = [
      m,
      m + 0.55 * noise(),
      -0.25 * m + noise(),
      -0.35 * m + 0.55 * noise(),
      (i > 440 && i < referenceSessions ? -1 : 1) * m + 2 * noise(),
      -0.35 * m + 0.5 * noise(),
      m + noise(),
      m + 1.6 * noise(),
    ];
    prices = prices.map((p, j) => round(p * Math.exp((0.04 + r[j]) / 100)));
    const titles = [
      "Funding conditions tighten",
      "Trade restrictions expand",
      "AI investment plans change",
      "Regional tensions rise",
      "Quantum research advances",
      "Credit spreads widen",
      "Technology spending slows",
      "Trade negotiations stall",
    ];
    const stories: Story[] = [];
    for (
      let j = 0;
      j <
      Math.min(8, Math.ceil(2 + wave * 3 + noise() * 1.5 + (shock ? 2 : 0)));
      j++
    ) {
      const k = (i + j) % titles.length;
      stories.push({
        id: i + "-" + j,
        source: "Scenario feed " + ((j % 5) + 1),
        url: "",
        title: titles[k],
        published: time,
        available: time,
        region: ["Americas", "Asia", "Europe"][j % 3],
        topic: [
          "Markets",
          "Geopolitics",
          "Technology",
          "Geopolitics",
          "Technology",
          "Markets",
          "Technology",
          "Geopolitics",
        ][k],
        severity: round(
          clamp(10 + wave * 50 + 20 * noise() + (shock ? 28 : 0)),
        ),
        kind: "simulated",
      });
    }
    days.push({
      time,
      prices,
      stories: cluster(stories, time),
      funding: round(clamp(10 + wave * 58 + 12 * noise() + (shock ? 18 : 0))),
    });
  }
  return days;
}
export function generate(through?: number) {
  const days = fixtures(37, through);
  return {
    ...calculate(days),
    events: days
      .slice(-30)
      .flatMap((d) => d.stories)
      .reverse(),
  };
}
