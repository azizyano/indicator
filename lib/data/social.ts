import { z } from "zod";
import type { Story } from "../indicators/news";
export async function timeline(
  source: "reddit" | "x" | "mastodon",
  token: string,
  query: string,
): Promise<Story[]> {
  if (process.env.VERCEL || process.env.NODE_ENV === "production" || !token)
    throw Error("Private access only");
  const term = encodeURIComponent(z.string().min(1).max(80).parse(query));
  const urls = {
    reddit: "https://oauth.reddit.com/search?limit=10&q=" + term,
    x:
      "https://api.x.com/2/tweets/search/recent?tweet.fields=created_at&query=" +
      term,
    mastodon: "https://mastodon.social/api/v1/timelines/public?limit=10",
  };
  const r = await fetch(urls[source], {
    headers: {
      Authorization: "Bearer " + token,
      "User-Agent": "SwanClockPrivate/0.1",
    },
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) throw Error("Private feed unavailable");
  const body = await r.json(),
    rows =
      source === "reddit"
        ? body.data.children.map((v: { data: unknown }) => v.data)
        : source === "x"
          ? body.data
          : body;
  return z
    .array(z.record(z.string(), z.unknown()))
    .parse(rows ?? [])
    .map((v) => ({
      id: source + "-" + String(v.id),
      title: z
        .string()
        .parse(v.title ?? v.text ?? v.content)
        .slice(0, 250),
      url: urls[source],
      source,
      kind: "social",
      topic: "Unverified",
      published: new Date(
        v.created_utc ? Number(v.created_utc) * 1000 : String(v.created_at),
      ).toISOString(),
      available: new Date().toISOString(),
      region: "Unknown",
      severity: 0,
    }));
}
