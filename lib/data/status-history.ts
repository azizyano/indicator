import { z } from "zod";
import { cyberSources } from "./cyber-providers";
import type { CyberEvent } from "./archive-format";

const pageSchema = z.object({
  start_time: z.iso.datetime(),
  end_time: z.iso.datetime(),
  months: z
    .array(
      z.object({
        year: z.number().int(),
        incidents: z.array(
          z.object({
            code: z.string().regex(/^[a-z0-9]+$/i),
            impact: z.enum([
              "none",
              "maintenance",
              "minor",
              "major",
              "critical",
            ]),
            timestamp: z.string(),
          }),
        ),
      }),
    )
    .length(3),
});
const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const range =
  /^([A-Z][a-z]{2}) (\d{1,2}), (\d\d):(\d\d) - (?:([A-Z][a-z]{2}) (\d{1,2}), )?(\d\d):(\d\d) UTC$/;
function instant(
  year: number,
  name: string,
  day: string,
  hour: string,
  minute: string,
) {
  const month = months.indexOf(name);
  if (month < 0) throw Error("Unknown UTC month");
  return z.iso
    .datetime()
    .parse(
      year +
        "-" +
        String(month + 1).padStart(2, "0") +
        "-" +
        day.padStart(2, "0") +
        "T" +
        hour +
        ":" +
        minute +
        ":00.000Z",
    );
}

// Read only the public status calendar. Do not persist titles or report text.
export function parseQuarter(
  id: "github" | "vercel",
  html: string,
  now: string,
) {
  const encoded =
    /data-react-class="HistoryIndex" data-react-props="([^"]+)"/.exec(
      html,
    )?.[1];
  if (!encoded) throw Error("Status calendar not found");
  const page = pageSchema.parse(
    JSON.parse(encoded.replaceAll("&quot;", '"').replaceAll("&amp;", "&")),
  );
  const start = Date.parse(page.start_time),
    end = Date.parse(page.end_time);
  const data: CyberEvent[] = [];
  for (const month of page.months) {
    for (const report of month.incidents) {
      if (report.impact === "maintenance" || report.impact === "none") continue;
      const stamp = report.timestamp.replace(/<[^>]*>/g, "").trim();
      const parts = range.exec(stamp);
      if (!parts) {
        // The live JSON feed supplies ongoing incidents.
        if (
          /^[A-Z][a-z]{2} \d{1,2}, \d\d:\d\d UTC$/.test(stamp) &&
          end >= Date.parse(now)
        )
          continue;
        throw Error("Unsupported UTC status range");
      }
      const [, m, d, h, min, m2, d2, h2, min2] = parts;
      const began = instant(month.year, m, d, h, min);
      const ended = instant(
        month.year + Number(m === "Dec" && m2 === "Jan"),
        m2 ?? m,
        d2 ?? d,
        h2,
        min2,
      );
      if (ended < began || Date.parse(began) < start || Date.parse(began) > end)
        throw Error("Invalid status range");
      if (ended > now) continue;
      const source = cyberSources[id];
      data.push({
        id: report.code,
        source: source.name,
        operator: source.name,
        sector: "Cloud infrastructure",
        title: source.name + " " + report.impact + " disruption",
        kind: "outage",
        cause: "unknown",
        url: new URL("/incidents/" + report.code, source.docs).href,
        published: began,
        began,
        ended,
        active: false,
        firstSeen: now,
        confidence: 0.95,
        severity:
          report.impact === "minor" ? 25 : report.impact === "major" ? 55 : 75,
      });
    }
  }
  return { start, end, data };
}

export async function loadCalendar(
  id: "github" | "vercel",
  now: string,
  get: (url: string) => Promise<string>,
) {
  const pages = await Promise.all(
    Array.from({ length: 5 }, async (_, i) =>
      parseQuarter(
        id,
        await get(cyberSources[id].docs + "?page=" + (i + 1)),
        now,
      ),
    ),
  );
  for (let i = 0; i < pages.length; i++) {
    const target = i === 0 ? Date.parse(now) : pages[i - 1].start - 1000;
    if (
      pages[i].start > target ||
      pages[i].end < target ||
      (i && pages[i].end !== target)
    )
      throw Error("Discontinuous status history");
  }
  return { start: pages.at(-1)!.start, data: pages.flatMap((p) => p.data) };
}
