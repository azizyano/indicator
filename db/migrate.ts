import postgres from "postgres";
import { readFileSync } from "node:fs";
import { env } from "../lib/security/env";
async function migrate() {
  const url = env().DATABASE_URL;
  if (!url) throw Error("DATABASE_URL is required");
  const db = postgres(url, { max: 1 });
  try {
    await db.begin(async (tx) => {
      await tx.unsafe(readFileSync("db/001.sql", "utf8"));
    });
    console.log("001 applied");
  } finally {
    await db.end();
  }
}
migrate().catch(() => {
  console.error("Migration failed. Check connection and permissions.");
  process.exitCode = 1;
});
