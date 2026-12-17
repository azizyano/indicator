import { z } from "zod";
import { Gauge } from "@/components/gauge";
import { Logo } from "@/components/nav";
import { read } from "@/lib/data/read";
import { Plot } from "@/components/charts";
import { RefreshClock } from "@/components/refresh-clock";
import { origin } from "@/lib/security/env";
const options = z.object({
  theme: z.enum(["light", "dark"]).catch("dark"),
  layout: z.enum(["compact", "full"]).catch("full"),
  lang: z.enum(["en", "fr"]).catch("en"),
  width: z.coerce.number().int().min(260).max(900).catch(400),
  indicator: z.enum(["risk", "surprise"]).catch("risk"),
  chart: z.enum(["0", "1"]).catch("1"),
});
export const metadata = { title: "Widget", robots: { index: false } };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const c = options.parse(await searchParams),
    d = await read(),
    p = d.point;
  const fr = c.lang === "fr",
    compact = c.layout === "compact",
    surprise = c.indicator === "surprise";
  const score = surprise ? p.surprise : p.score;
  const band = fr
    ? p.score === null
      ? "Indisponible"
      : ["Faible", "Stable", "Prudence", "Élevé", "Extrême"][
          Math.min(4, Math.floor(p.score / 20))
        ]
    : p.classification;
  const label = surprise
    ? fr
      ? "Indice de surprise"
      : "Surprise Index"
    : band;
  const rows = d.series
    .slice(-30)
    .map((v) => ({ date: v.time, value: surprise ? v.surprise : v.score }))
    .filter((v): v is { date: string; value: number } => v.value !== null);
  return (
    <article
      lang={c.lang}
      className={"widget panel " + c.theme}
      style={{ maxWidth: c.width }}
    >
      <RefreshClock />
      <a href={origin()} target="_blank" rel="noreferrer">
        <Logo />
      </a>
      <p className="accent">
        {fr
          ? {
              simulated: "Simulation",
              stale: "Périmé",
              fresh: "Récent",
              unavailable: "Indisponible",
            }[d.freshness]
          : d.freshness}{" "}
        · {p.time.slice(0, 10) || "—"}
      </p>
      {compact ? (
        <h2>
          {score === null ? "—" : Math.round(score)} / 100 · {label}
        </h2>
      ) : (
        <Gauge score={score} caption={label} interactive={false} />
      )}
      {surprise && (
        <p>
          SwanClock {p.score ?? "—"} · {band}
        </p>
      )}
      <p>
        {fr ? "Dynamique" : "Momentum"} {p.momentum?.velocity ?? "—"} ·{" "}
        {fr ? "Couverture" : "Coverage"} {p.coverage}%
      </p>
      {c.chart === "1" && rows.length > 0 && (
        <Plot rows={rows} mini main={surprise ? "Surprise" : "SwanClock"} />
      )}
      <a className="accent" href={origin()} target="_blank" rel="noreferrer">
        {fr ? "Voir la recherche" : "View research"} ↗
      </a>
    </article>
  );
}
