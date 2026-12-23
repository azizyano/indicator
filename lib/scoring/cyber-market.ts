import { mean, round, sd } from "../indicators/math";

export const cyberFunds = ["HACK", "CIBR", "BUG"] as const;
export const benchmarks = ["QQQ", "SPY"] as const;
export const quantumWatch = ["QTUM", "IONQ", "RGTI", "QBTS"] as const;
export type DailyBar = {
  date: string;
  close: number;
  volume: number;
  available: string;
};
type Symbol = (typeof cyberFunds)[number] | (typeof benchmarks)[number];
const ordered = <T extends { date: string }>(rows: T[]) =>
  [...rows].sort((a, b) => a.date.localeCompare(b.date));
const middle = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

export function cyberMarket(bars: Record<Symbol, DailyBar[]>, cutoff: string) {
  const index = Object.fromEntries(
    [...cyberFunds, ...benchmarks].map((symbol) => {
      const rows = ordered(bars[symbol]).filter(
        (p) => p.date <= cutoff.slice(0, 10) && p.available <= cutoff,
      );
      const map = new Map<string, DailyBar>();
      for (const row of rows) {
        if (
          !Number.isFinite(row.close) ||
          row.close <= 0 ||
          !Number.isFinite(row.volume) ||
          row.volume <= 0 ||
          map.has(row.date)
        )
          return [symbol, new Map<string, DailyBar>()];
        map.set(row.date, row);
      }
      return [symbol, map];
    }),
  ) as Record<Symbol, Map<string, DailyBar>>;
  const days = [...index.QQQ.keys()].filter((date) =>
    [...cyberFunds, "SPY"].every((symbol) => index[symbol as Symbol].has(date)),
  );
  if (
    days.length < 61 ||
    [...cyberFunds, ...benchmarks].some(
      (symbol) => [...index[symbol].keys()].at(-1) !== days.at(-1),
    )
  )
    return null;
  const returns = (symbol: Symbol, span: number) => {
    const rows = days
      .slice(-span - 1)
      .map((day) => index[symbol].get(day)!.close);
    return rows.slice(1).map((close, i) => 100 * Math.log(close / rows[i]));
  };
  const relative = (span: number, benchmark: (typeof benchmarks)[number]) =>
    round(
      middle(
        cyberFunds.map((s) => returns(s, span).reduce((a, b) => a + b, 0)),
      ) - returns(benchmark, span).reduce((a, b) => a + b, 0),
    );
  const relativeVolume = middle(
    cyberFunds.map((s) => {
      const volume = days.slice(-21).map((day) => index[s].get(day)!.volume);
      return volume.at(-1)! / middle(volume.slice(0, -1));
    }),
  );
  const baselineVolume = days
    .slice(-21)
    .map((day) => index.QQQ.get(day)!.volume);
  const sectorReturns = returns("QQQ", 20).map((_, i) =>
    mean(cyberFunds.map((s) => returns(s, 20)[i])),
  );
  const divergence = relative(20, "QQQ");
  return {
    date: days.at(-1)!,
    relative: [5, 20, 60].map((sessions) => ({
      sessions,
      qqq: relative(sessions, "QQQ"),
      spy: relative(sessions, "SPY"),
    })),
    relativeVolume: round(
      relativeVolume /
        (baselineVolume.at(-1)! / middle(baselineVolume.slice(0, -1))),
    ),
    relativeVolatility: round(
      (sd(sectorReturns) - sd(returns("QQQ", 20))) * Math.sqrt(252),
    ),
    divergence,
    // Relative weakness is the directional market-stress input.
    stress: round(Math.min(100, Math.max(0, 50 - 4 * divergence))),
    history: days.slice(-61).map((date, i, span) => {
      const q = index.QQQ.get(date)!.close / index.QQQ.get(span[0])!.close;
      return {
        date,
        value: round(
          100 *
            Math.log(
              middle(
                cyberFunds.map(
                  (s) =>
                    index[s].get(date)!.close / index[s].get(span[0])!.close,
                ),
              ) / q,
            ),
        ),
      };
    }),
  };
}
