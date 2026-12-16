import { database, close } from "../db/client";
import { env } from "../lib/security/env";
import { notify } from "../integrations/telegram";
import { ingest } from "./ingest";
async function run() {
  const config = env();
  if (config.SWAN_MODE !== "live" || !config.DATABASE_URL)
    throw Error("Live configuration required");
  const db = database(true);
  do {
    try {
      const result = await ingest(db);
      console.log(JSON.stringify(result));
      if (["partial", "ok"].includes(result.status)) await notify(db);
      if (result.status === "failed") process.exitCode = 1;
    } catch {
      console.error("Ingestion failed");
      process.exitCode = 1;
    }
    if (!process.argv.includes("--loop")) break;
    await new Promise((r) => setTimeout(r, config.REFRESH_MINUTES * 60000));
  } while (true);
}
run()
  .catch(() => {
    console.error("Check SWAN_MODE and DATABASE_URL");
    process.exitCode = 1;
  })
  .finally(close);
