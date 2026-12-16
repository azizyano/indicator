import { defineConfig } from "@playwright/test";
const baseURL = process.env.E2E_URL || "http://127.0.0.1:3200";
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  timeout: 75000,
  expect: { timeout: 20000 },
  workers: 1,
  reporter: "list",
  use: {
    baseURL,
    channel: process.env.CI ? undefined : "chrome",
    trace: "retain-on-failure",
  },
  webServer: process.env.E2E_URL
    ? undefined
    : {
        command:
          "node node_modules/next/dist/bin/next start -p 3200 -H 127.0.0.1",
        url: baseURL + "/api/health",
        reuseExistingServer: false,
        timeout: 90000,
      },
});
