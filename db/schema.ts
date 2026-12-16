import {
  pgTable,
  text,
  jsonb,
  timestamp,
  doublePrecision,
} from "drizzle-orm/pg-core";
const stamp = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "string" });
const id = () => text("id").primaryKey();
const data = () => jsonb("data").notNull();
export const providers = pgTable("providers", {
  id: id(),
  metadata: jsonb("metadata").notNull(),
  checked: stamp("checked"),
  success: stamp("success"),
  observed: stamp("observed"),
  state: text("state"),
});
const common = () => ({
  source: text("source").notNull(),
  observed: stamp("observed").notNull(),
  published: stamp("published"),
  ingested: stamp("ingested").notNull(),
  available: stamp("available").notNull(),
  region: text("region").notNull(),
  category: text("category").notNull(),
  quality: text("quality").notNull(),
  url: text("url").notNull(),
});
export const markets = pgTable("market_observations", {
  ...common(),
  asset: text("asset").notNull(),
  value: doublePrecision("value").notNull(),
  currency: text("currency"),
  unit: text("unit").notNull(),
  provenance: jsonb("provenance").notNull(),
});
export const news = pgTable("news_events", {
  id: id(),
  ...common(),
  data: data(),
});
export const executions = pgTable("worker_executions", {
  id: id(),
  started: stamp("started").notNull(),
  status: text("status").notNull(),
  data: data(),
});
export const snapshots = pgTable("indicator_snapshots", {
  id: id(),
  calculated: stamp("calculated").notNull(),
  version: text("version").notNull(),
  data: data(),
});
const docs = (name: string) => pgTable(name, { id: id(), data: data() });
export const clusters = docs("event_clusters"),
  science = docs("scientific_developments"),
  assessments = docs("risk_assessments"),
  hypotheses = docs("hypotheses"),
  aiResults = docs("ai_results"),
  backtests = docs("backtests");
export const evidence = pgTable("evidence", {
  id: id(),
  hypothesis: text("hypothesis"),
  event: text("event"),
  position: text("position"),
  data: data(),
});
export const subscribers = pgTable("subscribers", {
  id: id(),
  sent: stamp("sent"),
  alert: text("alert"),
});
export const updates = pgTable("telegram_updates", {
  id: id(),
  received: stamp("received"),
});
