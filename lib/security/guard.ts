import { timingSafeEqual } from "node:crypto";
export function authorized(input: string | null, secret?: string) {
  if (!input || !secret || secret.length < 32) return false;
  const a = Buffer.from(input),
    b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function external(value: string, hosts: string[]) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      hosts.includes(u.hostname)
      ? u.href
      : null;
  } catch {
    return null;
  }
}
const requests = new Map<string, { at: number; count: number }>();
export function allow(request: Request, limit = 100, scope = "api") {
  const ip = process.env.VERCEL
    ? (request.headers.get("x-vercel-forwarded-for")?.split(",")[0] ?? "shared")
    : "local";
  const key = scope + ":" + ip;
  const now = Date.now();
  if (requests.size > 5000) {
    for (const [k, v] of requests) if (v.at <= now) requests.delete(k);
    if (requests.size > 5000 && !requests.has(key)) return false;
  }
  const prev = requests.get(key);
  if (!prev || prev.at <= now) {
    requests.set(key, { at: now + 60000, count: 1 });
    return true;
  }
  return ++prev.count <= limit;
}
