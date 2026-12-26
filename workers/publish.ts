import { appendFile, readFile, writeFile, rename } from "node:fs/promises";
import { archiveSchema } from "../lib/data/archive-format";
import { refreshArchive } from "../lib/data/publisher";

const branch = "observations";
const file = "latest.json";
async function run() {
  const repo = process.env.GITHUB_REPOSITORY;
  const token = process.env.GH_TOKEN;
  const local = process.argv[2];
  if (local && !token) {
    const old = await readFile(local, "utf8").then(
      (raw) => archiveSchema.parse(JSON.parse(raw)),
      (e) => {
        if (e.code !== "ENOENT") throw e;
        return null;
      },
    );
    const archive = await refreshArchive(old, new Date().toISOString());
    await writeFile(local + ".tmp", JSON.stringify(archive) + "\n");
    await rename(local + ".tmp", local);
    return;
  }
  if (
    !repo ||
    !token ||
    !/^[-\w.]+\/[-\w.]+$/.test(repo) ||
    !process.env.GITHUB_SHA
  )
    throw Error("Missing publisher identity");
  const api = (route: string, method = "GET", data?: unknown) =>
    fetch("https://api.github.com/repos/" + repo + route, {
      method,
      body: data ? JSON.stringify(data) : undefined,
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: "Bearer " + token,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
    });
  const ref = await api("/git/ref/heads/" + branch);
  if (ref.status === 404) {
    const created = await api("/git/refs", "POST", {
      ref: "refs/heads/" + branch,
      sha: process.env.GITHUB_SHA,
    });
    if (!created.ok)
      throw Error(
        "Cannot initialize observations branch. HTTP " + created.status,
      );
  } else if (!ref.ok)
    throw Error("Cannot read observations branch. HTTP " + ref.status);
  const response = await api("/contents/" + file + "?ref=" + branch);
  if (!response.ok && response.status !== 404)
    throw Error("Cannot read observations archive. HTTP " + response.status);
  const existing = response.ok ? await response.json() : null;
  let old = null;
  if (existing) {
    if (typeof existing.content !== "string" || !existing.sha)
      throw Error("Invalid archive response");
    old = archiveSchema.parse(
      JSON.parse(Buffer.from(existing.content, "base64").toString("utf8")),
    );
  }
  const now = new Date().toISOString();
  if (old && Date.parse(now) - Date.parse(old.publishedAt) > 3 * 3600_000)
    console.log(
      JSON.stringify({
        event: "missed_scheduled_updates",
        prior: old.publishedAt,
        now,
      }),
    );
  const archive = await refreshArchive(old, now);
  const saved = await api("/contents/" + file, "PUT", {
    message: "Publish source observations " + now,
    branch,
    sha: existing?.sha,
    content: Buffer.from(JSON.stringify(archive) + "\n").toString("base64"),
  });
  if (!saved.ok)
    throw Error("Cannot persist observations. HTTP " + saved.status);
  const previous = old?.feeds.ofr.observedAt ?? "";
  const ofr = archive.feeds.ofr;
  const value = ofr.data?.rows.at(-1)?.value;
  if (
    process.env.GITHUB_OUTPUT &&
    ofr.observedAt &&
    value !== undefined &&
    !ofr.errorMessage
  ) {
    await appendFile(
      process.env.GITHUB_OUTPUT,
      [
        `ofr_date=${ofr.observedAt}`,
        `ofr_value=${value}`,
        `ofr_previous=${previous}`,
        `ofr_advanced=${Boolean(previous && ofr.observedAt > previous)}`,
      ].join("\n") + "\n",
    );
  }
  console.log(
    JSON.stringify({
      event: "observations_published",
      publishedAt: now,
      sha: (await saved.json()).commit?.sha,
    }),
  );
}
run().catch((error: unknown) => {
  console.error(
    JSON.stringify({
      event: "publication_failed",
      message:
        error instanceof Error
          ? error.name + ": " + error.message.split("\n")[0]
          : "Unknown error",
    }),
  );
  process.exitCode = 1;
});
