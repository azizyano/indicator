import { z } from "zod";
import { readCyber } from "@/lib/data/cyber-read";
import { allow } from "@/lib/security/guard";

export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ section?: string[] }> },
) {
  const headers = {
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
  };
  if (!allow(request))
    return Response.json(
      { error: "Rate limit exceeded" },
      { status: 429, headers },
    );
  const segments = (await params).section ?? [];
  const section = segments[0] ?? "latest";
  if (
    segments.length > 1 ||
    !["latest", "history", "components", "incidents"].includes(section)
  )
    return Response.json(
      { error: "Unknown cyber endpoint" },
      { status: 404, headers },
    );
  const query = z
    .strictObject({ date: z.iso.date().optional() })
    .safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success)
    return Response.json(
      { error: "Invalid observation date" },
      { status: 400, headers },
    );
  const view = await readCyber(query.data.date);
  const { history, events, components, ...latest } = view;
  const data =
    section === "latest"
      ? latest
      : section === "history"
        ? history
        : section === "components"
          ? components
          : events;
  return Response.json(
    { mode: "experimental", model: view.model, date: view.date, data },
    { headers },
  );
}
