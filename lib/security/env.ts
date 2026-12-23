import { z } from "zod";
const db = z
  .string()
  .regex(/^postgres(ql)?:\/\//)
  .optional();
const config = z.object({
  CSI_SWANCLOCK_COMPARISON: z
    .enum(["0", "1"])
    .default("0")
    .transform((v) => v === "1"),
  SWAN_MODE: z.enum(["demo", "live"]).default("demo"),
  DATABASE_URL: db,
  READ_DATABASE_URL: db,
  CRON_SECRET: z.string().min(32).optional(),
  AI_PROVIDER: z.enum(["off", "local", "hosted"]).default("off"),
  AI_ENDPOINT: z.url().optional(),
  AI_MODEL: z.string().optional(),
  AI_API_KEY: z.string().optional(),
  AI_TOKEN_BUDGET: z.coerce.number().int().min(256).max(4096).default(900),
  AI_DAILY_USD: z.coerce.number().min(0).default(0),
  AI_MAX_CALL_USD: z.coerce.number().positive().default(0.1),
  TELEGRAM_TOKEN: z.string().optional(),
  TELEGRAM_SECRET: z
    .string()
    .regex(/^[\w-]{32,256}$/)
    .optional(),
  TELEGRAM_NAME: z
    .string()
    .regex(/^\w{5,32}$/)
    .optional(),
  ALERT_THRESHOLD: z.coerce.number().min(1).max(100).default(60),
  ALERT_ACCELERATION: z.coerce.number().positive().default(10),
  ALERT_SHIFT: z.coerce.number().positive().default(0.8),
  ALERT_COOLDOWN_H: z.coerce.number().positive().default(12),
  REFRESH_MINUTES: z.coerce.number().int().min(60).max(10080).default(360),
});
export function env() {
  const result = config.safeParse(
    Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== "")),
  );
  if (!result.success)
    throw Error(
      "Invalid configuration: " +
        result.error.issues.map((i) => i.path[0]).join(", "),
    );
  return result.data;
}
export const origin = () =>
  process.env.SITE_URL?.replace(/\/$/, "") ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL
    : "http://localhost:3000");
