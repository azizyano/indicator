import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { env } from "../lib/security/env";
export type DB = PgDatabase<PgQueryResultHKT>;
const pools = new Map<string, ReturnType<typeof postgres>>();
export function database(write = false): DB {
  const c = env(),
    url = write ? c.DATABASE_URL : c.READ_DATABASE_URL || c.DATABASE_URL;
  if (!url) throw Error("Database unavailable");
  if (!pools.has(url))
    pools.set(
      url,
      postgres(url, {
        max: 3,
        prepare: false,
        idle_timeout: 10,
        connect_timeout: 5,
      }),
    );
  return drizzle(pools.get(url)!);
}
export async function close() {
  for (const pool of pools.values()) await pool.end();
  pools.clear();
}
