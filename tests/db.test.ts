import { test, expect, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readFileSync, existsSync } from "node:fs";
import { ingest } from "../workers/ingest";
import { readLive } from "../lib/data/read";
import { parse } from "../lib/data/providers";
import { command } from "../integrations/telegram";
import * as t from "../db/schema";
const migration = readFileSync("db/001.sql", "utf8");
const now = new Date().toISOString();
test("migrations, ingestion deduplication, outage, freshness and opt-in", async () => {
  const client = new PGlite();
  await client.exec(migration);
  await client.exec(migration);
  const db = drizzle(client);
  const xml =
    "<rss><channel><item><title>Board announcement</title><link>https://www.federalreserve.gov/a</link><pubDate>" +
    now +
    "</pubDate></item></channel></rss>";
  const fed = {
      id: "fed",
      fetch: vi.fn(async () => parse("fed", xml, now, "")),
    },
    down = {
      id: "nist",
      fetch: async () => {
        throw Error("offline");
      },
    };
  expect((await ingest(db, now, [fed, down])).status).toBe("partial");
  expect((await ingest(db, now, [fed])).status).toBe("duplicate");
  expect(fed.fetch).toHaveBeenCalledTimes(1);
  const tomorrow = new Date(Date.now() + 864e5).toISOString();
  await ingest(db, tomorrow, [fed]);
  expect(await db.select().from(t.news)).toHaveLength(1);
  expect(
    (await ingest(db, new Date(Date.now() + 2 * 864e5).toISOString(), [down]))
      .status,
  ).toBe("failed");
  const d = await readLive(db, Date.now() + 10 * 864e5);
  expect(d.freshness).toBe("stale");
  expect(d.point.score).toBeNull();
  const send = vi.fn(async () => {});
  for (const [i, text] of [
    "/start",
    "/subscribe",
    "/risk",
    "/unsubscribe",
  ].entries()) {
    await command(
      db,
      { update_id: i, message: { text, chat: { type: "private", id: 1 } } },
      d,
      send,
    );
    expect(await db.select().from(t.subscribers)).toHaveLength([0, 1, 1, 0][i]);
  }
  expect(send).toHaveBeenCalledTimes(4);
  await client.close();
});
test.runIf(existsSync(".local/y2026.xml") && existsSync(".local/nist.xml"))(
  "real archived feeds through PostgreSQL without fallback",
  async () => {
    const client = new PGlite();
    await client.exec(migration);
    const db = drizzle(client);
    const feeds = (["treasury", "fed", "nist"] as const).map((id) => ({
      id,
      fetch: async () =>
        parse(
          id,
          readFileSync(
            ".local/" + (id === "treasury" ? "y2026" : id) + ".xml",
            "utf8",
          ),
          now,
          "https://home.treasury.gov/",
        ),
    }));
    expect((await ingest(db, now, feeds)).status).toBe("ok");
    const d = await readLive(db);
    console.log(
      "Archive integration",
      d.events.length,
      d.curve,
      d.sources.map((s) => [s.id, s.state]),
    );
    expect(d.mode).toBe("live");
    expect(d.point.score).toBeNull();
    expect(d.curve?.score).toBeGreaterThanOrEqual(0);
    expect(d.events.length).toBeGreaterThan(0);
    await client.close();
  },
);
