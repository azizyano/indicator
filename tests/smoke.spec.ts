import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("desktop interactions and share link", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.getByText("Simulated data")).toBeVisible();
  await expect(page.locator(".recharts-area-curve").first()).toBeVisible();
  await page.getByRole("button", { name: "7D" }).click();
  await expect(page.getByRole("button", { name: "7D" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Share" }).click();
  await expect(page.locator("dialog input")).toHaveValue(
    /daily\?date=.*mode=simulated/,
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await expect(page.locator("html")).toHaveClass(/light/);
  expect(errors).toEqual([]);
});
test("mobile overview, navigation, research and historical laboratory", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".recharts-area-curve").first()).toBeVisible();
  const fits = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    );
  expect(await fits()).toBeTruthy();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Research", exact: true }).click();
  await expect(page.locator(".heat")).toBeVisible();
  expect(await fits()).toBeTruthy();
  await page.goto("/lab");
  await page.getByLabel("Period").selectOption({ label: "COVID · 2020" });
  await expect(page.locator(".recharts-area-curve").first()).toBeVisible();
  await expect(page.getByText("Held-out period · 2020 onward")).toBeVisible();
  expect(await fits()).toBeTruthy();
});
test("embeddable widget supports French and compact mode", async ({
  page,
  request,
}) => {
  await page.goto("/builder");
  const frame = page.frameLocator("iframe");
  await expect(frame.getByText(/simulated/i)).toBeVisible();
  await page.getByLabel("Language").selectOption("fr");
  await page.getByLabel("Layout").selectOption("compact");
  await expect(frame.getByText(/Simulation/)).toBeVisible();
  await expect(page.locator("textarea")).toHaveValue(/layout=compact/);
  const response = await request.get("/widget?theme=light&width=300");
  expect(response.headers()["content-security-policy"]).toContain(
    "frame-ancestors *",
  );
  expect(response.headers()["x-frame-options"]).toBeFalsy();
});
test("traders can reach voluntary donations from the dashboard and copy the right address", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /profitable trade/i }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Donate", exact: true }).click();
  await expect(page).toHaveURL(/\/support$/);
  await expect(
    page.getByRole("heading", { name: "Donate to SwanClock" }),
  ).toBeVisible();
  await expect(page.getByText("Donations are optional")).toBeVisible();
  await expect(page.getByText("not a registered charity")).toBeVisible();
  await expect(
    page.getByText("Wallet ownership has not been independently verified."),
  ).toBeVisible();
  // Capture the button's output without changing the machine's clipboard.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          document.body.dataset.copied = value;
        },
      },
    });
  });
  for (const [network, address] of [
    ["EVM", "0xb16b77C16773DEF8fA279A1228Eba9308eCD7841"],
    ["BTC", "bc1qkqulhntwlftr9se2j9csw6mzvd2kfcwvchyjw8"],
    ["SOL", "E8RGC3D8jJinH9H42vzzw7v7syMtGtj8WmnAzxT2oHBM"],
  ]) {
    await expect(page.getByText(address, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: `Copy ${network} address` }).click();
    await expect(page.locator("body")).toHaveAttribute("data-copied", address);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBeTruthy();
});
test("SSIE controls demonstrate temperature, smoothing and spectral concentration", async ({
  page,
}) => {
  await page.goto("/ssie");
  await expect(page.getByText("Weighted average")).toBeVisible();
  await expect(page.getByText("40.0", { exact: true })).toBeVisible();
  await expect(page.getByText("90.0", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Spectral concentration" }),
  ).toBeVisible();
  const temperature = page.getByLabel("Mathematical temperature");
  await temperature.focus();
  await temperature.press("Home");
  await expect(page.locator(".temperature-values").first()).toContainText(
    "88.2",
  );
  const halfLife = page.getByLabel("Causal EWMA half-life");
  await halfLife.focus();
  await halfLife.press("End");
  await expect(halfLife).toHaveValue("20");
  await expect(
    page.getByText("Causal EWMA half-life · 20 sessions"),
  ).toBeVisible();
});
test("Scenario Lab compares horizons and exports the selected assumptions", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  const launch = page.getByRole("link", { name: "Simulate the future" });
  await expect(launch).toBeVisible();
  await expect(
    page.locator(".history .recharts-area-curve").first(),
  ).toBeVisible();
  const placement = await launch.boundingBox();
  expect(placement!.y + placement!.height).toBeLessThanOrEqual(
    (await page.locator(".history .plot").boundingBox())!.y,
  );
  await launch.click();
  await expect(
    page.getByRole("heading", { name: "Scenario Lab" }),
  ).toBeVisible();
  await expect(page.getByText("Simulated data")).toBeVisible();
  const score = page.locator(".scenario-score strong");
  const curves = page.locator(".scenario-plot .recharts-line-curve");
  await expect(curves).toHaveCount(5);
  await expect(score).toHaveText("76.27");
  for (const label of ["24H", "30D", "90D", "7D"]) {
    const horizon = page.getByRole("button", { name: label, exact: true });
    await horizon.click();
    await expect(horizon).toHaveAttribute("aria-pressed", "true");
    await expect(score).toHaveText(label === "24H" ? "67.06" : "76.27");
  }
  await page.getByRole("button", { name: /Recovery/ }).click();
  await expect(score).toHaveText("48.02");
  await page.getByRole("button", { name: /Extreme stress/ }).click();
  await expect(
    page.locator(".scenario-factor").filter({ hasText: "(capped)" }),
  ).toHaveCount(2);
  await page.getByRole("button", { name: /Base case/ }).click();
  await expect(score).toHaveText("65.52");
  await page.getByLabel("Compare paths").uncheck();
  await expect(curves).toHaveCount(2);
  await page.getByLabel("Market stress change").press("ArrowRight");
  await expect(score).toHaveText("65.77");
  const input = page.getByLabel("Scenario question or factor changes");
  await input.fill("Market stress +20");
  await input.press("Enter");
  await expect(score).toHaveText("70.52");
  await expect(page.locator(".scenario-impact")).toContainText(
    "+5.00 index points",
  );
  await input.fill("Bitcoin rises 1000%");
  await input.press("Enter");
  await expect(page.getByText(/Your simulation is unchanged/)).toBeVisible();
  await expect(score).toHaveText("70.52");
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const csv = await pending;
  expect(csv.suggestedFilename()).toMatch(/^swanclock-scenarios-.*\.csv$/);
  const lines = (await readFile(await csv.path(), "utf8"))
    .trim()
    .split(/\r?\n/);
  expect(lines).toHaveLength(41);
  expect(lines.at(-1)).toContain(",Custom,7,168,70.52,");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(score).toHaveText("76.27");
  await expect(curves).toHaveCount(5);
  await expect(input).toHaveValue("");
  expect(errors).toEqual([]);
});

test("mobile Scenario Lab handles event examples and partial shifts", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("link", { name: "Simulate the future" }).click();
  await page.getByRole("button", { name: "Bitcoin drops 20%" }).click();
  await expect(page.locator(".scenario-score strong")).toHaveText("73.27");
  await expect(page.locator(".scenario-description")).toContainText(
    "illustrative assumptions",
  );
  await page.getByLabel("Time to full effect").selectOption("30");
  await expect(page.locator(".scenario-factors")).toContainText("23.3%");
  await page.getByRole("button", { name: "Oil reaches $150" }).click();
  await expect(page.getByLabel("Market stress change")).toHaveValue("15");
  await page.getByRole("button", { name: "Fed raises rates" }).click();
  await expect(page.getByLabel("Liquidity stress change")).toHaveValue("20");
  await page
    .getByRole("button", { name: "Major quantum breakthrough" })
    .click();
  await expect(page.getByLabel("Technology disruption change")).toHaveValue(
    "10",
  );
  await page.getByRole("button", { name: "Toggle theme" }).click();
  for (const width of [320, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth + 1,
        ),
      )
      .toBe(true);
  }
  await page.getByRole("link", { name: "Risk overview" }).click();
  await expect(page.locator(".history")).toBeVisible();
});

test("public pages, error handling, API and preview", async ({ request }) => {
  for (const url of [
    "/",
    "/research",
    "/ssie",
    "/scenarios",
    "/research-notes",
    "/support",
    "/lab",
    "/methodology",
    "/daily",
    "/api-docs",
    "/sources",
    "/terms",
    "/privacy",
    "/disclaimer",
    "/about",
    "/sitemap.xml",
    "/openapi.json",
    "/preview",
    "/api/health",
    "/api/v1/indicators/latest",
    "/api/v1/events",
  ]) {
    const r = await request.get(url);
    expect(r.status(), url).toBe(200);
    if (url === "/preview")
      expect(r.headers()["content-type"]).toContain("image/png");
    else
      expect(await r.text()).not.toMatch(
        /postgres(ql)?:\/\/|TELEGRAM_TOKEN|CRON_SECRET|AI_API_KEY/,
      );
  }
  expect((await request.get("/api/v1/events?limit=400")).status()).toBe(400);
  expect((await request.get("/api/ingest")).status()).toBe(401);
  expect((await request.get("/api/v1/wrong")).status()).toBe(404);
});
