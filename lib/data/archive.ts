import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { archiveSchema, type Archive } from "./archive-format";
import { archiveInterval, freshness } from "./freshness";

const source =
  "https://raw.githubusercontent.com/azizyano/indicator/observations/latest.json";
export const usesPublishedArchive = () =>
  process.env.VERCEL === "1" || process.env.SWAN_READ_ARCHIVE === "1";
async function read() {
  const response = await fetch(source, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw Error("Archive unavailable");
  const raw = await response.text();
  if (raw.length > 1_000_000) throw Error("Archive too large");
  const archive = archiveSchema.parse(JSON.parse(raw));
  if (Date.parse(archive.publishedAt) > Date.now() + 60_000)
    throw Error("Archive timestamp in the future");
  return archive;
}
const cached = unstable_cache(read, ["observations-archive-v1"], {
  revalidate: 60,
  tags: ["observations-archive"],
});
export const getArchive = cache(async () => {
  if (!usesPublishedArchive()) return null;
  try {
    return await cached();
  } catch {
    console.warn(JSON.stringify({ event: "observations_archive_unavailable" }));
    return null;
  }
});
export function checkArchive(archive: Archive | null, now = Date.now()) {
  const publicationOverdue =
    archive === null ||
    now - Date.parse(archive.publishedAt) > 3 * archiveInterval;
  const staleSources = archive
    ? Object.entries(archive.feeds)
        .filter(
          ([id, feed]) =>
            freshness(id, feed, now).status === "stale" ||
            freshness(id, feed, now).status === "unavailable",
        )
        .map(([id]) => id)
    : [];
  return {
    publishedAt: archive?.publishedAt ?? null,
    publicationOverdue,
    staleSources,
    status: publicationOverdue
      ? ("overdue" as const)
      : staleSources.length
        ? ("degraded" as const)
        : ("current" as const),
  };
}
