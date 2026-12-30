import { z } from "zod";

const stamp = z.iso.datetime();
const date = z.iso.date();
const when = z.union([stamp, date]);
const nullableStamp = stamp.nullable();
const https = z.url({ protocol: /^https$/ });
const row = z.object({ date: when, value: z.number() });
const group = z
  .array(z.object({ name: z.string(), value: z.number() }))
  .max(10);
const fxRow = z.object({
  date,
  USD: z.string().regex(/^\d+(\.\d+)?$/),
  GBP: z.string().regex(/^\d+(\.\d+)?$/),
  JPY: z.string().regex(/^\d+(\.\d+)?$/),
});
const feed = <T extends z.ZodType>(data: T) =>
  z.object({
    source: https,
    observedAt: when.nullable(),
    fetchedAt: nullableStamp,
    lastSuccessfulFetch: nullableStamp,
    errorMessage: z.string().max(160).nullable(),
    consecutiveFailures: z.number().int().nonnegative(),
    data: data.nullable(),
  });

export const eventSchema = z.object({
  id: z.string().max(200),
  kind: z.enum(["infrastructure", "directive", "pqc", "outage"]),
  cause: z.enum(["confirmed_cyber", "technical", "maintenance", "unknown"]),
  source: z.string().max(80),
  operator: z.string().max(120),
  sector: z.string().max(80),
  published: stamp,
  began: stamp.nullable(),
  ended: stamp.nullable(),
  active: z.boolean().nullable(),
  url: https,
  title: z.string().max(240),
  severity: z.number().min(0).max(100),
  confidence: z.number().min(0).max(1),
  firstSeen: stamp.optional(),
});
export type CyberEvent = z.infer<typeof eventSchema>;
const eventFeed = feed(z.array(eventSchema).max(300));
export const componentIds = ["M", "I", "G", "Q", "D"] as const;
const component = z.enum(componentIds);
export type Component = z.infer<typeof component>;
const signals = z.record(component, z.number().min(0).max(100).nullable());
const measured = z.record(component, z.number().min(0).max(100).nullable());
const scoreSample = z.object({
  reconstructed: z.boolean().optional(),
  time: stamp,
  signals,
  normalized: measured,
  raw: z.number().nullable(),
  smoothed: z.number().nullable(),
  confidence: z.number().min(0).max(100),
  coverage: z.number().min(0).max(100),
  convergence: z.number(),
  alpha: z.number().min(0).max(1),
  confirmed: z.number().int().nonnegative(),
  classification: z.enum([
    "Low",
    "Normal",
    "Elevated",
    "High",
    "Critical",
    "Insufficient data",
  ]),
});
export type CyberSample = z.infer<typeof scoreSample>;
const observationRows = z.array(row).max(400);
export const archiveSchema = z.object({
  version: z.literal(1),
  cyberModel: z.string().optional(),
  publishedAt: stamp,
  feeds: z.object({
    ofr: feed(
      z.object({
        rows: observationRows,
        rank: z.number().nullable(),
        categories: group,
        regions: group,
      }),
    ),
    ecb: feed(
      z.object({ base: z.literal("EUR"), rows: z.array(fxRow).max(400) }),
    ),
    treasury: feed(z.object({ rows: observationRows })),
    fed: feed(
      z
        .array(z.object({ title: z.string(), url: https, published: stamp }))
        .max(100),
    ),
    cloudflare: eventFeed,
    github: feed(z.array(eventSchema).max(500)).optional(),
    vercel: feed(z.array(eventSchema).max(500)).optional(),
    google: eventFeed,
    azure: eventFeed,
    aws: eventFeed,
    cisa: eventFeed,
    nist: eventFeed,
  }),
  cyber: z.array(scoreSample).max(8800),
});
export type Archive = z.infer<typeof archiveSchema>;
export type FeedId = keyof Archive["feeds"];
export type Feed<T> = {
  source: string;
  observedAt: string | null;
  fetchedAt: string | null;
  lastSuccessfulFetch: string | null;
  errorMessage: string | null;
  consecutiveFailures: number;
  data: T | null;
};
