import type { Archive, CyberEvent, CyberSample } from "./archive-format";
import { dayMs, freshness } from "./freshness";
import { cyberSources, type CyberSource } from "./cyber-providers";
import {
  cyberPoint,
  csiModel,
  decay,
  emptySignals,
  knownEvents,
} from "../scoring/cyber";

export function eventHours(events: CyberEvent[], now: number) {
  const cutoff = now - dayMs;
  const ranges = events
    .filter(
      (e) =>
        e.kind === "outage" && e.began && e.active !== null && e.severity >= 45,
    )
    .map((e) => ({
      operator: e.operator,
      start: Math.max(cutoff, Date.parse(e.began!)),
      end: e.ended ? Math.min(now, Date.parse(e.ended)) : e.active ? now : 0,
    }))
    .filter((e) => e.start < e.end);
  const times = [...new Set(ranges.flatMap((e) => [e.start, e.end]))].sort(
    (a, b) => a - b,
  );
  let overlap = 0;
  for (let i = 1; i < times.length; i++) {
    const operators = new Set(
      ranges
        .filter((e) => e.start <= times[i - 1] && e.end >= times[i])
        .map((e) => e.operator),
    );
    if (operators.size >= 2) overlap += times[i] - times[i - 1];
  }
  return (100 * overlap) / dayMs;
}

// A retrospective calendar represents the provider's current record of what
// happened. Keep firstSeen intact on the original events for live snapshots.
export function buildCyberSeries(
  feeds: Pick<Archive["feeds"], CyberSource>,
  now: string,
  previous: CyberSample[],
  calendarStart?: number,
  nistStart = Infinity,
) {
  const at = Date.parse(now);
  const ids = ["github", "vercel", "cloudflare", "google"] as const;
  const healthy = (id: CyberSource) => {
    const feed = feeds[id];
    return !!feed?.data && freshness(id, feed, at).status === "current";
  };
  const oldest = (id: CyberSource) =>
    Date.parse(feeds[id]?.data?.at(-1)?.published ?? "");
  const sources = ids.filter(healthy);
  const records = [...sources, "cisa" as const, "nist" as const].flatMap(
    (id) => feeds[id]?.data ?? [],
  );
  const availableG = healthy("cisa"),
    availableQ = healthy("nist");
  const history: CyberSample[] =
    calendarStart === undefined ? [...previous] : [];
  function append(time: string, reconstructed: boolean) {
    const t = Date.parse(time);
    const signals = emptySignals();
    const ops = sources
      .filter((id) => {
        const start =
          id === "github" || id === "vercel" ? calendarStart : oldest(id);
        return (
          !reconstructed ||
          (start !== undefined &&
            t - start >= 6 * csiModel.halfLife.outage * dayMs)
        );
      })
      .map((id) => cyberSources[id].name);
    const known = reconstructed
      ? records.filter(
          (e) =>
            e.published <= time &&
            (e.kind !== "outage" || (e.ended && e.ended <= time)),
        )
      : knownEvents(records, t);
    const outages = known.filter(
      (e) => e.kind === "outage" && ops.some((name) => name === e.operator),
    );
    if (ops.length >= 2) {
      // Bound one provider's contribution even if it issues many notices.
      const loads = ops.map((name) =>
        Math.min(
          100,
          outages
            .filter((e) => e.operator === name)
            .reduce((sum, e) => sum + decay(e, t), 0),
        ),
      );
      signals.I = loads.reduce((a, b) => a + b, 0) / ops.length;
      signals.D = eventHours(outages, t);
    }
    const pressure = (kind: "directive" | "pqc") =>
      Math.min(
        100,
        known
          .filter((e) => e.kind === kind)
          .reduce((sum, e) => sum + decay(e, t), 0),
      );
    if (
      availableG &&
      (!reconstructed ||
        t - oldest("cisa") >= 6 * csiModel.halfLife.directive * dayMs)
    )
      signals.G = pressure("directive");
    if (
      availableQ &&
      (!reconstructed || t - nistStart >= 6 * csiModel.halfLife.pqc * dayMs)
    )
      signals.Q = pressure("pqc");
    const operational = {
      fresh: ops.length >= 2,
      reliability: (reconstructed ? 0.8 : 0.95) * (ops.length / sourcesLimit),
      sources: ops.length,
    };
    const point = cyberPoint(
      time,
      signals,
      {
        I: operational,
        D: operational,
        G: { fresh: availableG, reliability: 0.9, sources: 1 },
        Q: { fresh: availableQ, reliability: 0.9, sources: 1 },
      },
      known,
      history,
    );
    history.push({ ...point, reconstructed });
  }
  const sourcesLimit = ids.length;
  if (calendarStart !== undefined) {
    // Complete UTC days only. Keep the current day provisional.
    for (
      let end =
        Math.max(calendarStart, Math.floor(at / dayMs) * dayMs - 400 * dayMs) +
        dayMs -
        1;
      end < at;
      end += dayMs
    ) {
      append(new Date(end).toISOString(), true);
    }
  }
  append(now, false);
  return history;
}
