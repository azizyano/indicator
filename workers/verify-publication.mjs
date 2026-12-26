import { chromium } from "@playwright/test";

const site = "https://swanclock-ai.vercel.app";
const expected = process.env.OFR_OBSERVATION ?? "";
const value = Number(process.env.OFR_VALUE);
if (
  !/^\d{4}-\d{2}-\d{2}$/.test(expected) ||
  !process.env.OFR_VALUE?.trim() ||
  !Number.isFinite(value)
)
  throw Error("A dated OFR observation and value are required");

const browser = await chromium.launch(
  process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {},
);
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 900 },
  });
  await page.goto(site, { timeout: 45_000 });
  const chartDate = page.locator(".dial time");
  await chartDate.waitFor({ timeout: 30_000 });
  const firstDate = await chartDate.getAttribute("datetime");
  // Open the page once. An older chart is allowed to advance only through
  // SwanClock's own timer. No reload, button click or invalidation request.
  await page.waitForFunction(
    (date) => {
      const observation = document
        .querySelector(".dial time")
        ?.getAttribute("datetime");
      return Boolean(observation && observation >= date);
    },
    expected,
    { timeout: 12 * 60_000, polling: 5000 },
  );
  const date = await chartDate.getAttribute("datetime");
  const label = new Date(date).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  });
  await page
    .locator(".history")
    .getByText(label, { exact: true })
    .waitFor({ timeout: 15_000 });
  const response = await page.request.get(site + "/api/v1/markets");
  if (!response.ok())
    throw Error("Production market API returned " + response.status());
  const { data } = await response.json();
  const point = data.ofr?.data?.rows.find((row) => row.date === expected);
  if (point?.value !== value || data.ofr.observedAt < date)
    throw Error("Production API and published OFR observation disagree");
  console.log(
    JSON.stringify({
      officialPrevious: process.env.OFR_PREVIOUS || null,
      officialObservation: expected,
      officialValue: value,
      initialChartDate: firstDate,
      finalChartDate: date,
      advancedInOpenTab: firstDate !== date,
      apiObservation: data.ofr.observedAt,
    }),
  );
} finally {
  await browser.close();
}
