import { read } from "@/lib/data/read";
import { RefreshClock } from "@/components/refresh-clock";
import { Factors, reason } from "@/components/panels";
import { Mode } from "@/components/common";
import { Gauge } from "@/components/gauge";
import { notFound } from "next/navigation";
type Props = { searchParams: Promise<{ date?: string; mode?: string }> };
export async function generateMetadata({ searchParams }: Props) {
  const q = await searchParams;
  return {
    title: "Daily risk summary",
    openGraph: {
      images: [
        "/preview?date=" +
          encodeURIComponent(q.date ?? "") +
          "&mode=" +
          encodeURIComponent(q.mode ?? ""),
      ],
    },
  };
}
export default async function Page({ searchParams }: Props) {
  const q = await searchParams,
    d = await read();
  const series = q.date
    ? d.series.filter((p) => p.time.slice(0, 10) <= q.date!)
    : d.series;
  const p = q.date ? series.at(-1) : d.point;
  if (
    !p ||
    (q.mode && q.mode !== d.mode) ||
    (q.date && p.time.slice(0, 10) !== q.date)
  )
    notFound();
  return (
    <>
      {!q.date && <RefreshClock />}
      <div className="heading">
        <div>
          <h1>Daily summary</h1>
          <Mode demo={d.mode === "simulated"} />
        </div>
      </div>
      <div className="twocol">
        <section className="panel list">
          <h2>
            {p.time.slice(0, 10) || "Unavailable"} ·{" "}
            {q.date && d.mode === "live" ? "historical" : d.freshness}
          </h2>
          <Gauge score={p.score} />
          <p>
            Surprise {p.surprise ?? "—"} · Confidence {p.confidence}% · Coverage{" "}
            {p.coverage}%
          </p>
          <p>{reason(series)}</p>
        </section>
        <Factors point={p} />
      </div>
    </>
  );
}
