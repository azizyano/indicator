import { test, expect } from "@playwright/test";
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
test("voluntary support page shows checked wallet addresses and clear terms", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/support");
  await expect(
    page.getByRole("heading", { name: "Support SwanClock research" }),
  ).toBeVisible();
  await expect(page.getByText("not a registered charity")).toBeVisible();
  await expect(
    page.getByText("Wallet ownership has not been independently verified."),
  ).toBeVisible();
  for (const address of [
    "0xb16b77C16773DEF8fA279A1228Eba9308eCD7841",
    "bc1qkqulhntwlftr9se2j9csw6mzvd2kfcwvchyjw8",
    "E8RGC3D8jJinH9H42vzzw7v7syMtGtj8WmnAzxT2oHBM",
  ])
    await expect(page.getByText(address, { exact: true })).toBeVisible();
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
test("public pages, error handling, API and preview", async ({ request }) => {
  for (const url of [
    "/",
    "/research",
    "/ssie",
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
