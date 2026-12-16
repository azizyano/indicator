import { clamp, mean, robust } from "./math";
export type Story = {
  id: string;
  source: string;
  url: string;
  title: string;
  published: string;
  available: string;
  region: string;
  topic: string;
  severity: number;
  kind: "official" | "social" | "preprint" | "company" | "simulated";
  contradiction?: boolean;
};
export function cluster(stories: Story[], asOf: string) {
  const groups = new Map<string, Story[]>(),
    seen = new Set<string>();
  for (const s of [...stories].sort((a, b) =>
    a.available.localeCompare(b.available),
  )) {
    if (s.available > asOf || s.published > asOf || seen.has(s.id)) continue;
    seen.add(s.id);
    const title = s.title
      .toLowerCase()
      .replace(/[^\p{L}\d]+/gu, " ")
      .trim();
    const words = new Set(title.split(" "));
    let key = title;
    for (const [candidate, g] of groups) {
      const other = candidate.split(" ");
      if (
        Math.abs(Date.parse(g[0].published) - Date.parse(s.published)) <
          3 * 864e5 &&
        other.filter((w) => words.has(w)).length /
          Math.max(other.length, words.size) >=
          0.82
      ) {
        key = candidate;
        break;
      }
    }
    const group = groups.get(key) ?? [];
    group.push(s);
    groups.set(key, group);
  }
  return Array.from(groups.values()).map((g) => ({
    ...g[0],
    copies: g.length,
    contradiction: g.some((e) => e.contradiction),
  }));
}
export type Cluster = ReturnType<typeof cluster>[number];
export function narrative(today: Cluster[], past: Cluster[][]) {
  if (past.length < 30) return null;
  const volume = past.map((d) => d.length);
  const acceleration =
    robust(today.length, volume) + 0.25 * (today.length - volume.at(-1)!);
  const topics = new Set(past.flat().map((s) => s.topic));
  const novelty = today.filter((s) => !topics.has(s.topic)).length;
  const independent = new Set(
    today.filter((s) => s.kind !== "social").map((s) => s.source),
  ).size;
  const regions = new Set(today.map((s) => s.region)).size;
  const severity = today.length ? mean(today.map((s) => s.severity)) : 0;
  const uncertain = today.filter(
    (s) => s.kind === "social" || s.contradiction,
  ).length;
  return {
    score: clamp(
      8 * Math.max(0, acceleration) +
        6 * novelty +
        4 * independent +
        3 * regions +
        0.5 * severity -
        4 * uncertain,
    ),
    independent,
    uncertain,
  };
}
