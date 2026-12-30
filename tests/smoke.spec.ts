import { test, expect, type APIRequestContext } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { presets, simulate } from "../lib/scoring/scenarios";

async function dailyBaseline(request: APIRequestContext) {
  const response = await request.get("/api/v1/indicators/latest");
  expect(response.ok()).toBe(true);
  const {
    data,
  }: {
    data: { observedAt: string; score: number; drivers: { value: number }[] };
  } = await response.json();
  expect(data).toMatchObject({ mode: "simulated", status: "available" });
  const date = data.observedAt.slice(0, 10);
  expect(date).toBe(new Date().toISOString().slice(0, 10));
  const start = data.drivers.map(({ value }) => value);
  return { date, start, score: data.score };
}

test("published markets stay separate from the simulation on desktop and mobile", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "Market data", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Published data", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Global stress rank/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Euro reference rates" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Federal Reserve releases" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Stress contributions" }),
  ).toBeVisible();
  await expect(page.getByText("Simulated data", { exact: true })).toHaveCount(
    0,
  );
  const api = await request.get("/api/v1/markets");
  expect([200, 503]).toContain(api.status());
  const { data, meta } = await api.json();
  expect(meta.mode).toBe("published");
  for (const id of ["ofr", "ecb", "treasury", "fed"]) {
    expect(["ok", "stale", "unavailable"]).toContain(data[id].status);
    if (data[id].status === "unavailable") expect(data[id].data).toBeNull();
  }
  if (data.ofr.data) {
    await expect(
      page.locator(".history .recharts-area-curve").first(),
    ).toBeVisible();
    const displayed = await page.locator(".dial time").getAttribute("datetime");
    if (displayed !== data.ofr.observedAt) {
      const refresh = page.waitForResponse(
        (result) =>
          result.url().endsWith("/api/markets/refresh") &&
          result.request().method() === "POST",
      );
      await page
        .getByRole("button", { name: "Refresh data", exact: true })
        .click();
      expect((await refresh).ok()).toBe(true);
    }
    await expect(page.locator(".dial time")).toContainText(
      data.ofr.observedAt.split("-").reverse().join("/"),
    );
    const latestTick = new Date(data.ofr.observedAt).toLocaleDateString(
      "en-US",
      { month: "short", day: "numeric", timeZone: "UTC" },
    );
    for (const label of ["7D", "1M", "3M", "1Y"]) {
      const button = page.getByRole("button", { name: label, exact: true });
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await expect(
        page.locator(".history").getByText(latestTick, { exact: true }),
      ).toBeVisible();
    }
  }
  if (data.ecb.data)
    await expect(page.locator(".fx-block")).toContainText(
      data.ecb.data.rows.at(-1).USD,
    );
  for (const width of [1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      )
      .toBe(true);
  }
  await page.getByRole("link", { name: "Simulation", exact: true }).click();
  await expect(page.getByText("Simulated data", { exact: true })).toBeVisible();
  await expect(page.locator(".fx-block")).toHaveCount(0);
});

test("Cyber Risk exposes source confidence, date selection and responsive chart controls", async ({
  page,
  request,
}) => {
  await page.goto("/cyber-risk");
  await expect(
    page.getByRole("heading", { name: "Cyber Risk", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Infrastructure availability",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Cyber source health", exact: true }),
  ).toBeVisible();
  const raw = page.getByRole("button", { name: "Raw", exact: true });
  await raw.click();
  await expect(raw).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("button", { name: "7-session average", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "7-session average", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const api = await request.get("/api/cyber-risk/components");
  expect(api.status()).toBe(200);
  const response = await api.json();
  expect(response.mode).toBe("experimental");
  expect(response.data).toHaveLength(5);
  const sourceResponse = await request.get("/api/sources/status");
  expect((await sourceResponse.json()).sources).toHaveLength(12);
  await page.setViewportSize({ width: 320, height: 720 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    )
    .toBe(true);
  await page.getByLabel("Observation date").fill("2000-01-01");
  await page.getByRole("button", { name: "View", exact: true }).click();
  await expect(page).toHaveURL(/date=2000-01-01/);
  await expect(
    page.getByText(/No Cyber Stress observation is available for this date/),
  ).toBeVisible();
});

test("published CSI matches the gauge, all ranges, daily averages and historical snapshots", async ({
  page,
  request,
}) => {
  test.skip(
    !process.env.SWAN_READ_ARCHIVE,
    "Requires the public observation archive",
  );
  const latest = (await (await request.get("/api/cyber-risk/latest")).json())
    .data;
  expect(latest.point.smoothed).toEqual(expect.any(Number));
  expect(latest.point.coverage).toBeGreaterThanOrEqual(60);
  const history = (await (await request.get("/api/cyber-risk/history")).json())
    .data;
  const historical = history.findLast(
    (s: { reconstructed?: boolean; smoothed: number | null }) =>
      s.reconstructed && s.smoothed != null,
  );
  await page.goto("/cyber-risk");
  const gauge = page.locator(".dial .gauge");
  await expect(gauge).toHaveAttribute(
    "aria-label",
    "Score " + latest.point.smoothed + " " + latest.point.classification,
  );
  const panel = page.locator(".cyber-history");
  for (const [label, count] of [
    ["7D", 7],
    ["1M", 30],
    ["3M", 90],
    ["1Y", 365],
  ] as const) {
    await panel.getByRole("button", { name: label, exact: true }).click();
    await expect(panel.locator(".legend")).toContainText(count + " days");
    await expect(panel.locator(".recharts-area-curve")).toBeVisible();
  }
  for (const label of ["Raw", "7-session average"]) {
    await panel.getByRole("button", { name: label, exact: true }).click();
    await expect(panel.locator(".legend")).toContainText(label);
    await expect(panel.locator(".recharts-area-curve")).toBeVisible();
  }
  if (historical) {
    await page.goto("/cyber-risk?date=" + historical.time.slice(0, 10));
    await expect(gauge).toHaveAttribute(
      "aria-label",
      "Score " + historical.smoothed + " " + historical.classification,
    );
    await expect(page.locator(".dial-bottom")).toContainText("Reconstructed");
  }
});

test("desktop interactions and share link", async ({ page, request }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?view=simulation");
  const { date } = await dailyBaseline(request);
  await expect(page.getByText("Simulated data", { exact: true })).toBeVisible();
  await expect(page.locator(".heading .time")).toContainText(
    date.split("-").reverse().join("/"),
  );
  await expect(
    page.getByRole("heading", { name: "U.S. 10-year Treasury yield" }),
  ).toBeVisible();
  const history = page.locator(".history");
  await expect(history.locator(".recharts-area-curve").first()).toBeVisible();
  const lastTick = new Date(date).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  await expect(history.getByText(lastTick, { exact: true })).toBeVisible();
  const week = history.getByRole("button", { name: "7D" });
  await week.click();
  await expect(week).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Share" }).click();
  await expect(page.locator("dialog input")).toHaveValue(
    new URL(`/daily?date=${date}&mode=simulated`, page.url()).href,
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await expect(page.locator("html")).toHaveClass(/light/);
  expect(errors).toEqual([]);
});
test("the widget follows today's point while dated links preserve the original score", async ({
  page,
  request,
}) => {
  const { date } = await dailyBaseline(request);
  await page.goto("/widget?layout=compact");
  await expect(page.locator(".widget .accent").first()).toContainText(date);
  await page.goto("/daily?date=2026-11-30&mode=simulated");
  await expect(page.getByRole("heading", { name: /2026-11-30/ })).toBeVisible();
  const history = await request.get(
    "/api/v1/indicators/history?from=2026-11-30&to=2026-11-30",
  );
  expect((await history.json()).data).toMatchObject([
    { observedAt: "2026-11-30T21:00:00.000Z", score: 65.52, mode: "simulated" },
  ]);
});
test("an open chart refreshes across UTC midnight and keeps its range", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-12-16T23:58:00Z") });
  await page.goto("/?view=simulation");
  const history = page.locator(".history");
  const week = history.getByRole("button", { name: "7D" });
  await week.click();
  await expect(week).toHaveAttribute("aria-pressed", "true");
  const refreshed = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/" &&
      response.request().headers().rsc === "1" &&
      response.ok(),
  );
  await page.clock.fastForward(125_000);
  await refreshed;
  await expect(week).toHaveAttribute("aria-pressed", "true");
  await expect(history.locator(".recharts-area-curve").first()).toBeVisible();
});
test("the open published chart refreshes automatically and keeps the selected range", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-12-26T10:32:00Z") });
  await page.goto("/");
  const range = page
    .locator(".history")
    .getByRole("button", { name: "7D", exact: true });
  await range.click();
  await expect(range).toHaveAttribute("aria-pressed", "true");
  const automatic = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/" &&
      response.request().headers().rsc === "1" &&
      response.ok(),
  );
  await page.clock.fastForward(185_000);
  await automatic;
  await expect(range).toHaveAttribute("aria-pressed", "true");
});

test("mobile overview, navigation, research and historical laboratory", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?view=simulation");
  await expect(
    page.locator(".history .recharts-area-curve").first(),
  ).toBeVisible();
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
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/?view=simulation");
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
  const { start, score: baseline, date } = await dailyBaseline(request);
  const bearish = simulate(
    start,
    presets.bearish.deltas,
    7,
    7,
  ).endScore.toFixed(2);
  const firstDay = simulate(
    start,
    presets.bearish.deltas,
    1,
    7,
  ).endScore.toFixed(2);
  const score = page.locator(".scenario-score strong");
  const curves = page.locator(".scenario-plot .recharts-line-curve");
  await expect(curves).toHaveCount(5);
  await expect(score).toHaveText(bearish);
  for (const label of ["24H", "30D", "90D", "7D"]) {
    const horizon = page.getByRole("button", { name: label, exact: true });
    await horizon.click();
    await expect(horizon).toHaveAttribute("aria-pressed", "true");
    await expect(score).toHaveText(label === "24H" ? firstDay : bearish);
  }
  await page.getByRole("button", { name: /Recovery/ }).click();
  await expect(score).toHaveText(
    simulate(start, presets.recovery.deltas, 7, 7).endScore.toFixed(2),
  );
  await page.getByRole("button", { name: /Extreme stress/ }).click();
  await expect(score).toHaveText(
    simulate(start, presets.extreme.deltas, 7, 7).endScore.toFixed(2),
  );
  const capped = presets.extreme.deltas.filter(
    (delta, i) => start[i] + delta > 100,
  );
  await expect(
    page.locator(".scenario-factor").filter({ hasText: "(capped)" }),
  ).toHaveCount(capped.length);
  await page.getByRole("button", { name: /Base case/ }).click();
  await expect(score).toHaveText(baseline.toFixed(2));
  await page.getByLabel("Compare paths").uncheck();
  await expect(curves).toHaveCount(2);
  await page.getByLabel("Market stress change").press("ArrowRight");
  const marketShift = (points: number) =>
    simulate(start, [points, 0, 0, 0, 0, 0], 7, 7);
  await expect(score).toHaveText(marketShift(1).endScore.toFixed(2));
  const input = page.getByLabel("Scenario question or factor changes");
  await input.fill("Market stress +20");
  await input.press("Enter");
  const custom = marketShift(20);
  await expect(score).toHaveText(custom.endScore.toFixed(2));
  await expect(page.locator(".scenario-impact")).toContainText(
    custom.impacts[0] === 0
      ? "All factors stay at their starting levels"
      : `+${custom.impacts[0].toFixed(2)} index points`,
  );
  await input.fill("Bitcoin rises 1000%");
  await input.press("Enter");
  await expect(page.getByText(/Your simulation is unchanged/)).toBeVisible();
  await expect(score).toHaveText(custom.endScore.toFixed(2));
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const csv = await pending;
  expect(csv.suggestedFilename()).toBe(`swanclock-scenarios-${date}.csv`);
  const lines = (await readFile(await csv.path(), "utf8"))
    .trim()
    .split(/\r?\n/);
  expect(lines).toHaveLength(41);
  expect(lines.at(-1)).toContain(`,Custom,7,168,${custom.endScore},`);
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(score).toHaveText(bearish);
  await expect(curves).toHaveCount(5);
  await expect(input).toHaveValue("");
  expect(errors).toEqual([]);
});

test("mobile Scenario Lab handles event examples and partial shifts", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("link", { name: "Simulate the future" }).click();
  await page.getByRole("button", { name: "Bitcoin drops 20%" }).click();
  const { start } = await dailyBaseline(request);
  const bitcoin = [15, 10, 5, 0, 0, 10];
  const score = page.locator(".scenario-score strong");
  await expect(score).toHaveText(
    simulate(start, bitcoin, 7, 7).endScore.toFixed(2),
  );
  await expect(page.locator(".scenario-description")).toContainText(
    "illustrative assumptions",
  );
  await page.getByLabel("Time to full effect").selectOption("30");
  await expect(page.locator(".scenario-factors")).toContainText("23.3%");
  await expect(score).toHaveText(
    simulate(start, bitcoin, 7, 30).endScore.toFixed(2),
  );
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
  for (const width of [320, 390, 768, 1024, 1100, 1101, 1280]) {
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
