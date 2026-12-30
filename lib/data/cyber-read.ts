import "server-only";
import { getArchive } from "./archive";
import { cyberSources, type CyberSource } from "./cyber-providers";
import { freshness } from "./freshness";
import {
  componentNames,
  cyberMetrics,
  csiModel,
  knownEvents,
} from "../scoring/cyber";
import { componentIds } from "./archive-format";

export async function readCyber(date?: string) {
  const archive = await getArchive();
  const all = archive?.cyber ?? [];
  const history = all.filter((s) => !date || s.time.slice(0, 10) <= date);
  const point = date
    ? (history.findLast((s) => s.time.slice(0, 10) === date) ?? null)
    : (history.at(-1) ?? null);
  const live =
    point !== null && Date.now() - Date.parse(point.time) <= 3 * 3600_000;
  const cutoff = date ? Date.parse(date + "T23:59:59.999Z") : Date.now();
  const reports = (Object.keys(cyberSources) as CyberSource[]).flatMap(
    (id) => archive?.feeds[id]?.data ?? [],
  );
  const events = knownEvents(
    point?.reconstructed
      ? reports
          .filter(
            (e) => e.kind !== "outage" || (e.ended && e.ended <= point.time),
          )
          .map((e) => ({ ...e, firstSeen: undefined }))
      : reports,
    Math.min(
      cutoff,
      Date.parse(point?.time ?? archive?.publishedAt ?? "") || cutoff,
    ),
  ).sort((a, b) => b.published.localeCompare(a.published));
  const sources = Object.entries(cyberSources).map(([key, s]) => {
    const id = key as CyberSource;
    const feed = archive?.feeds[id] ?? {
      source: s.url,
      fetchedAt: null,
      lastSuccessfulFetch: null,
      observedAt: null,
      errorMessage: null,
      consecutiveFailures: 0,
      data: null,
    };
    const { data, ...state } = feed;
    const health = freshness(id, state);
    const latest = data?.[0]?.published ?? null;
    return {
      id,
      name: s.name,
      link: s.docs,
      ...health,
      observedAt: latest,
      active:
        data === null ||
        !["cloudflare", "google", "github", "vercel"].includes(id)
          ? null
          : data.filter((e) => e.active === true).length,
    };
  });
  const components = componentIds.map((id) => ({
    id,
    name: componentNames[id],
    weight: csiModel.weights[id],
    value: point?.normalized[id] ?? null,
    signal: point?.signals[id] ?? null,
  }));
  const effective = date || live ? point : null;
  const metrics = effective ? cyberMetrics(effective, history) : null;
  const available = components
    .filter((c) => c.value !== null && c.value > 0)
    .sort((a, b) => b.value! * b.weight - a.value! * a.weight)
    .slice(0, 2);
  const count = components.filter((c) => c.signal !== null).length;
  const summary =
    effective?.smoothed != null
      ? [
          `Cyber stress measured ${effective.smoothed.toFixed(1)} out of 100 with ${effective.coverage}% of model weight available.`,
          ...(metrics?.change7d == null
            ? []
            : [
                `The seven-day change was ${metrics.change7d.toFixed(1)} points.`,
              ]),
          ...(available.length
            ? [
                "Largest measured contributions came from " +
                  available.map((c) => c.name.toLowerCase()).join(" and ") +
                  ".",
              ]
            : []),
          "Service disruptions can have technical causes. Only confirmed cyber incidents can trigger a High or Critical classification.",
        ].join(" ")
      : point === null
        ? "No Cyber Stress observation is available for this date. Source reports remain available below."
        : !date && !live
          ? "Insufficient data. The latest scheduled observation is overdue."
          : `Insufficient data. ${count} of 5 input series were collected. A score requires at least 30 earlier daily observations for each usable series and 60% of the model weight.`;
  return {
    model: csiModel.version,
    date: date ?? null,
    point: effective,
    lastSampleAt: point?.time ?? null,
    history,
    metrics,
    components,
    events: events.slice(0, 100),
    advisories: events.filter(
      (e) => e.kind === "directive" || e.kind === "pqc",
    ),
    sources,
    summary,
    archivePublishedAt: archive?.publishedAt ?? null,
  };
}
