import { command, update } from "@/integrations/telegram";
import { read } from "@/lib/data/read";
import { env } from "@/lib/security/env";
import { authorized } from "@/lib/security/guard";
import { database } from "@/db/client";
export async function POST(req: Request) {
  const c = env();
  if (
    !c.TELEGRAM_TOKEN ||
    !authorized(
      req.headers.get("x-telegram-bot-api-secret-token"),
      c.TELEGRAM_SECRET,
    )
  )
    return new Response(null, { status: 401 });
  const u = update.safeParse(await req.json().catch(() => null));
  if (u.success) await command(database(true), u.data, await read());
  return Response.json({ ok: true });
}
