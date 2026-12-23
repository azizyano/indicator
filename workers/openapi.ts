import { writeFileSync } from "node:fs";
import { paths } from "../lib/api";
const n = { type: ["number", "null"] },
  s = { type: "string" },
  obj = { type: "object" },
  list = { type: "array", items: obj };
const fields = {
  score: n,
  status: s,
  modelVersion: s,
  observedAt: { type: ["string", "null"] },
  calculatedAt: { type: ["string", "null"] },
  mode: s,
  coverage: n,
  confidence: n,
  classification: s,
  drivers: list,
  freshness: s,
  surprise: n,
  narrative: n,
  momentum: { type: ["object", "null"] },
};
const point = {
  type: "object",
  required: Object.keys(fields),
  properties: fields,
};
const parameters = ["from", "to", "limit", "offset"].map((name, i) => ({
  name,
  in: "query",
  schema:
    i < 2
      ? { type: "string", format: "date" }
      : {
          type: "integer",
          minimum: i === 2 ? 1 : 0,
          maximum: i === 2 ? 100 : 100000,
        },
}));
const routes = Object.fromEntries(
  [...paths, "markets", "health"].map((p) => {
    const data =
      p === "indicators/latest"
        ? point
        : p === "indicators/history"
          ? { type: "array", items: point }
          : p === "anomalies" || p === "methodology" || p === "markets"
            ? obj
            : list;
    const schema =
      p === "health"
        ? {
            type: "object",
            required: ["status", "mode", "database", "freshness"],
          }
        : {
            type: "object",
            required: ["meta", "data"],
            properties: { meta: obj, data },
          };
    return [
      (p === "health" ? "/api/" : "/api/v1/") + p,
      {
        get: {
          summary: p,
          parameters: p === "health" || p === "markets" ? [] : parameters,
          responses: {
            200: {
              description: "Snapshot response",
              content: { "application/json": { schema } },
            },
            400: { description: "Invalid query" },
            429: { description: "Request limit" },
            503: {
              description:
                p === "markets"
                  ? "All published feeds unavailable"
                  : "Database unavailable",
            },
          },
        },
      },
    ];
  }),
);
writeFileSync(
  "public/openapi.json",
  JSON.stringify(
    {
      openapi: "3.1.0",
      info: { title: "SwanClock AI", version: "1.0.0" },
      paths: {
        ...routes,
        ...Object.fromEntries(
          [
            "/api/cyber-risk",
            "/api/cyber-risk/history",
            "/api/cyber-risk/components",
            "/api/cyber-risk/incidents",
            "/api/sources/status",
            "/api/health/freshness",
          ].map((path) => [
            path,
            {
              get: {
                summary: path,
                parameters: path.startsWith("/api/cyber-risk")
                  ? [
                      {
                        name: "date",
                        in: "query",
                        schema: { type: "string", format: "date" },
                      },
                    ]
                  : [],
                responses: {
                  200: {
                    description: "Current snapshot or requested records",
                    content: { "application/json": { schema: obj } },
                  },
                  ...(path === "/api/health/freshness"
                    ? {
                        503: { description: "Publication overdue or degraded" },
                      }
                    : {}),
                },
              },
            },
          ]),
        ),
      },
    },
    null,
    2,
  ),
);
