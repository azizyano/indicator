export const dayMs = 86_400_000;
export const hourMs = 3_600_000;
export const archiveInterval = hourMs;
const dateOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const utc = (date: string) => Date.parse(date + "T00:00:00Z");
const weekday = (date: string) => new Date(utc(date)).getUTCDay();
const shift = (date: string, n: number) => dateOf(utc(date) + n * dayMs);

function easter(y: number) {
  const a = y % 19,
    b = Math.floor(y / 100),
    c = y % 100;
  const d = Math.floor(b / 4),
    e = b % 4,
    f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const l = (32 + 2 * e + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return dateOf(Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1));
}

type Calendar = "us" | "ecb" | "treasury";
export function isSession(date: string, calendar: Calendar) {
  const dow = weekday(date);
  if (dow === 0 || dow === 6) return false;
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  const sunday = easter(year);
  if (calendar === "ecb")
    return (
      !["01-01", "05-01", "12-25", "12-26"].includes(date.slice(5)) &&
      date !== shift(sunday, -2) &&
      date !== shift(sunday, 1)
    );
  // OBS dates use US trading sessions. For Treasury include federal-only
  // closures. Exceptional closures are not inferred.
  const observed = (short: string) => {
    const actual = year + "-" + short;
    const w = weekday(actual);
    return w === 0
      ? shift(actual, 1)
      : w === 6 && short !== "01-01"
        ? shift(actual, -1)
        : actual;
  };
  const fixed = ["01-01", "06-19", "07-04", "12-25"];
  if (calendar === "treasury") {
    fixed.push("11-11");
    if (date.slice(5) === "12-31" && weekday(year + 1 + "-01-01") === 6)
      return false;
  }
  if (fixed.some((s) => observed(s) === date)) return false;
  if (
    dow === 1 &&
    (([1, 2].includes(month) && day >= 15 && day <= 21) ||
      (month === 5 && day >= 25) ||
      (month === 9 && day <= 7) ||
      (calendar === "treasury" && month === 10 && day >= 8 && day <= 14))
  )
    return false;
  if (month === 11 && dow === 4 && day >= 22 && day <= 28) return false;
  return calendar === "treasury" || date !== shift(sunday, -2);
}

const schedules = {
  ofr: { calendar: "us", zone: "America/New_York", hour: 12, lag: 2 },
  ecb: { calendar: "ecb", zone: "Europe/Berlin", hour: 17, lag: 0 },
  treasury: {
    calendar: "treasury",
    zone: "America/New_York",
    hour: 18,
    lag: 0,
  },
} as const;
type ScheduledSource = keyof typeof schedules;
export type FreshnessStatus =
  | "current"
  | "expected_publication_delay"
  | "market_closed"
  | "stale"
  | "unavailable"
  | "simulated";
export const statusLabels: Record<FreshnessStatus, string> = {
  current: "Current",
  expected_publication_delay: "Expected publication delay",
  market_closed: "Market closed",
  stale: "Stale",
  unavailable: "Unavailable",
  simulated: "Simulated",
};
export type FeedState = {
  source: string;
  observedAt: string | null;
  fetchedAt: string | null;
  lastSuccessfulFetch: string | null;
  errorMessage: string | null;
  consecutiveFailures: number;
};
const localDate = (now: number, timeZone: string) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
function deadline(date: string, hour: number, zone: string) {
  const noon = utc(date) + 12 * hourMs;
  // Release windows are in the afternoon, after any local DST transition.
  const label = new Intl.DateTimeFormat("en", {
    timeZone: zone,
    timeZoneName: "longOffset",
  })
    .formatToParts(noon)
    .find((p) => p.type === "timeZoneName")?.value;
  const parts = /^GMT([+-])(\d\d):(\d\d)$/.exec(label ?? "");
  const offset = parts
    ? (parts[1] === "+" ? 1 : -1) * (Number(parts[2]) * 60 + Number(parts[3]))
    : 0;
  return utc(date) + hour * hourMs - offset * 60_000;
}

export function freshness(id: string, feed: FeedState, now = Date.now()) {
  const rule = Object.hasOwn(schedules, id)
    ? schedules[id as ScheduledSource]
    : null;
  let status: FreshnessStatus = "current";
  let expectedNextUpdate: string | null = null;
  let explanation = "Updates arrive when the source publishes.";
  let expectedObservation: string | null = null;
  if (rule) {
    const local = localDate(now, rule.zone);
    let lastDue = local,
      next = local;
    if (
      !isSession(local, rule.calendar) ||
      now < deadline(local, rule.hour, rule.zone)
    )
      lastDue = shift(local, -1);
    while (!isSession(lastDue, rule.calendar)) lastDue = shift(lastDue, -1);
    while (
      !isSession(next, rule.calendar) ||
      deadline(next, rule.hour, rule.zone) <= now
    )
      next = shift(next, 1);
    let observation = lastDue;
    for (let i = 0; i < rule.lag; i++) {
      do observation = shift(observation, -1);
      while (!isSession(observation, rule.calendar));
    }
    expectedObservation = observation;
    expectedNextUpdate = new Date(
      deadline(next, rule.hour, rule.zone),
    ).toISOString();
    explanation = rule.lag
      ? "OFR publishes with a two-business-day delay."
      : "The source publishes on its business days.";
    status = !isSession(local, rule.calendar)
      ? "market_closed"
      : rule.lag
        ? "expected_publication_delay"
        : "current";
    if (
      feed.observedAt &&
      feed.observedAt.slice(0, 10) < observation &&
      now > deadline(lastDue, rule.hour, rule.zone) + archiveInterval
    ) {
      status = "stale";
      explanation =
        "The latest expected observation has not arrived. Showing the last published value.";
    }
  }
  if (!feed.lastSuccessfulFetch || !feed.observedAt) {
    status = "unavailable";
    explanation = "No usable observation has been retrieved.";
  } else if (
    feed.errorMessage ||
    now - Date.parse(feed.lastSuccessfulFetch) > 3 * archiveInterval
  ) {
    status = "stale";
    explanation = feed.errorMessage
      ? "The latest check failed. Showing the last successful retrieval."
      : "A scheduled source check is overdue.";
  }
  return {
    source: feed.source,
    observedAt: feed.observedAt,
    fetchedAt: feed.fetchedAt,
    lastSuccessfulFetch: feed.lastSuccessfulFetch,
    errorMessage: feed.errorMessage,
    consecutiveFailures: feed.consecutiveFailures,
    expectedNextUpdate,
    expectedObservation,
    status,
    explanation,
    dataQuality:
      status === "unavailable"
        ? ("missing" as const)
        : status === "stale"
          ? ("retained" as const)
          : ("published" as const),
  };
}
