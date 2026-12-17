import { ImageResponse } from "next/og";
import { read } from "@/lib/data/read";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams,
    date = q.get("date"),
    d = await read();
  const p = date
    ? d.series.findLast((v) => v.time.slice(0, 10) === date)
    : d.point;
  if (!p || (q.get("mode") && q.get("mode") !== d.mode))
    return new Response(null, { status: 404 });
  return new ImageResponse(
    <div
      style={{
        background: "#101422",
        color: "white",
        fontSize: 44,
        padding: 78,
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      <div style={{ color: "#b69aff", display: "flex" }}>
        SwanClock AI · {d.mode}
      </div>
      <div style={{ display: "flex", fontSize: 72 }}>
        {p.score ?? "—"} / 100 · {p.classification}
      </div>
      <div style={{ display: "flex", color: "#c4cbe2", fontSize: 34 }}>
        {p.time.slice(0, 10)} ·{" "}
        {date && d.mode === "live" ? "historical" : d.freshness} · Confidence{" "}
        {p.confidence}%
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      headers: { "Cache-Control": date ? "public, max-age=300" : "no-store" },
    },
  );
}
