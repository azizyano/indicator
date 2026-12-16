import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { subscribers, updates } from "../db/schema";
import type { DB } from "../db/client";
import { env } from "../lib/security/env";
import { readLive, type Dataset } from "../lib/data/read";
import { drivers } from "../lib/api";
export const update = z.object({
  update_id: z.number().int(),
  message: z.object({
    chat: z.object({ id: z.number().int(), type: z.literal("private") }),
    text: z.string().max(200),
  }),
});
async function send(id: string, text: string) {
  const token = env().TELEGRAM_TOKEN;
  if (!token) return;
  const r = await fetch(
    "https://api.telegram.org/bot" + token + "/sendMessage",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: id, text }),
      redirect: "error",
      signal: AbortSignal.timeout(4500),
    },
  );
  if (!r.ok) throw Error("Delivery unavailable");
}
export async function command(
  db: DB,
  u: z.infer<typeof update>,
  d: Dataset,
  deliver = send,
) {
  const id = String(u.message.chat.id),
    cmd = u.message.text.split(/[ @]/)[0];
  const added = await db
    .insert(updates)
    .values({ id: String(u.update_id) })
    .onConflictDoNothing()
    .returning();
  if (!added.length) return;
  const p = d.point;
  let msg =
    "SwanClock AI · /risk /surprise /status /why /subscribe /unsubscribe";
  if (cmd === "/subscribe") {
    await db.insert(subscribers).values({ id }).onConflictDoNothing();
    msg = "Subscribed to live research alerts. Stop with /unsubscribe.";
  } else if (cmd === "/unsubscribe") {
    await db.delete(subscribers).where(eq(subscribers.id, id));
    msg = "Unsubscribed.";
  } else if (cmd === "/risk")
    msg = "SwanClock " + (p.score ?? "—") + " · " + p.classification;
  else if (cmd === "/surprise")
    msg = "Surprise " + (p.surprise ?? "unavailable");
  else if (cmd === "/status")
    msg =
      "Coverage " + p.coverage + "% · " + (d.calculated ?? "No observations");
  else if (cmd === "/why")
    msg =
      p.score === null
        ? "Complete inputs unavailable"
        : drivers(p)
            .map((r) => r.name + " " + r.points + " pts")
            .join("\n");
  await deliver(id, d.mode + " · " + d.freshness + "\n" + msg);
}
export function alert(d: Dataset, verifiedId?: string) {
  if (d.mode !== "live") return;
  if (verifiedId) return "Independently reviewed event " + verifiedId;
  if (d.freshness !== "fresh") return;
  const c = env(),
    p = d.point,
    prev = d.series.at(-2);
  if (
    prev?.score != null &&
    prev.score < c.ALERT_THRESHOLD &&
    p.score !== null &&
    p.score >= c.ALERT_THRESHOLD
  )
    return "Risk crossed " + c.ALERT_THRESHOLD;
  if (p.momentum && p.momentum.acceleration >= c.ALERT_ACCELERATION)
    return "Risk acceleration " + p.momentum.acceleration;
  if (p.shift && p.shift.shift >= c.ALERT_SHIFT)
    return "Divergence " + p.shift.a + " / " + p.shift.b;
}
export async function notify(db: DB, verifiedId?: string) {
  const c = env();
  if (!c.TELEGRAM_TOKEN || c.SWAN_MODE !== "live") return;
  const d = await readLive(db),
    message = alert(d, verifiedId);
  if (!message) return;
  const key = verifiedId ?? d.point.time + message;
  const rows = await db
    .update(subscribers)
    .set({ sent: new Date().toISOString(), alert: key })
    .where(
      sql`alert is distinct from ${key} and (sent is null or sent<now()-${c.ALERT_COOLDOWN_H}*interval '1 hour')`,
    )
    .returning();
  for (const row of rows) {
    try {
      await send(row.id, "SwanClock AI · " + message + " · " + d.point.time);
    } catch {
      console.warn("Alert delivery failed");
    }
    await new Promise((r) => setTimeout(r, 150));
  }
}
