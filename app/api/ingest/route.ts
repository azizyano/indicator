import { database } from "@/db/client";
import { env } from "@/lib/security/env";
import { authorized } from "@/lib/security/guard";
import { ingest } from "@/workers/ingest";
import { notify } from "@/integrations/telegram";
export const maxDuration = 60;
export async function POST(req: Request) {
  const c = env(),
    key = req.headers.get("authorization");
  if (!key?.startsWith("Bearer ") || !authorized(key.slice(7), c.CRON_SECRET))
    return new Response(null, { status: 401 });
  if (c.SWAN_MODE !== "live" || !c.DATABASE_URL)
    return Response.json({ status: "disabled" }, { status: 409 });
  try {
    const db = database(true),
      result = await ingest(db);
    if (["ok", "partial"].includes(result.status)) await notify(db);
    return Response.json(result, {
      status: result.status === "failed" ? 503 : 200,
    });
  } catch {
    return Response.json({ status: "failed" }, { status: 503 });
  }
}
export const GET = POST;
