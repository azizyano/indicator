export const round = (x: number) => Math.round(x * 100) / 100 + 0;
export const clamp = (x: number) => Math.min(100, Math.max(0, x));
export const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
export function median(a: number[]) {
  const b = [...a].sort((x, y) => x - y),
    m = Math.floor(b.length / 2);
  return b.length % 2 ? b[m] : (b[m] + b[m - 1]) / 2;
}
export const sd = (a: number[]) => {
  const m = mean(a);
  return Math.sqrt(mean(a.map((v) => (v - m) ** 2)));
};
export function robust(x: number, a: number[]) {
  const m = median(a),
    mad = median(a.map((v) => Math.abs(v - m)));
  return Math.max(-10, Math.min(10, (x - m) / (1.4826 * mad || sd(a) || 1e-8)));
}
export const percentile = (x: number, a: number[]) =>
  100 * mean(a.map((v) => (v < x ? 1 : v === x ? 0.5 : 0)));
const dot = (a: number[], b: number[]) =>
  a.reduce((s, v, i) => s + v * b[i], 0);
function columns(rows: number[][]) {
  return rows[0].map((_, i) => rows.map((r) => r[i]));
}
function correlation(rows: number[][]) {
  const norm = columns(rows).map((c) => {
    const m = mean(c),
      s = sd(c) || 1;
    return c.map((v) => (v - m) / s);
  });
  return norm.map((a) => norm.map((b) => dot(a, b) / rows.length));
}
// Positive ridge guarantees nonzero pivots, even for identical columns.
function solve(a: number[][], b: number[]) {
  const rows = a.map((r, i) => [...r, b[i]]);
  rows.forEach((r, i) => {
    const p = r[i];
    for (let k = i; k < r.length; k++) r[k] /= p;
    rows.forEach((q, j) => {
      if (i !== j) {
        const f = q[i];
        for (let k = i; k < q.length; k++) q[k] -= r[k] * f;
      }
    });
  });
  return rows.map((r) => r[b.length]);
}
export type Pair = {
  a: string;
  b: string;
  current: number;
  normal: number;
  shift: number;
};
export function anomaly(rows: number[][], names: string[]) {
  if (
    rows.length < 81 ||
    rows.some((r) => r.length !== names.length || !r.every(Number.isFinite))
  )
    return null;
  const past = rows.slice(-81, -1),
    today = rows.at(-1)!,
    cols = columns(past);
  const z = cols.map((c, i) => robust(today[i], c));
  const base = correlation(past.slice(0, 60)),
    matrix = correlation(rows.slice(-20));
  const ridge = base.map((r, i) =>
    r.map((v, j) => 0.85 * v + (i === j ? 0.15 : 0)),
  );
  const distance = Math.sqrt(
    Math.max(0, dot(z, solve(ridge, z))) / names.length,
  );
  let pc = names.map((_, i) => 1 / (1 + i));
  for (let k = 0; k < 24; k++) {
    const p = ridge.map((r) => dot(pc, r));
    const len = Math.hypot(...p);
    pc = p.map((v) => v / len);
  }
  const residual = Math.sqrt(
    Math.max(0, dot(z, z) - dot(z, pc) ** 2) / names.length,
  );
  const pairs: Pair[] = [];
  matrix.forEach((r, i) =>
    r.slice(i + 1).forEach((v, k) => {
      const j = i + k + 1;
      pairs.push({
        a: names[i],
        b: names[j],
        current: round(v),
        normal: round(base[i][j]),
        shift: round(Math.abs(v - base[i][j])),
      });
    }),
  );
  pairs.sort((a, b) => b.shift - a.shift);
  const change = mean(
    cols.map(
      (c) => Math.abs(mean(c.slice(-5)) - mean(c.slice(0, -5))) / (sd(c) || 1),
    ),
  );
  const volatility = mean(
    cols.map((c, i) => sd([...c.slice(-9), today[i]]) / (sd(c) || 1)),
  );
  const raw =
    distance +
    0.45 * residual +
    2 * pairs[0].shift +
    0.4 * change +
    0.5 * volatility;
  return {
    raw,
    distance,
    residual,
    change,
    volatility,
    z,
    pairs,
    matrix: matrix.map((row) => row.map(round)),
  };
}
export function momentum(scores: number[]) {
  if (scores.length < 22) return null;
  const delta = (n: number) => scores.at(-1)! - scores.at(-1 - n)!;
  const v = (offset: number) =>
    mean(
      [0, 1, 2].map(
        (k) => scores.at(-1 - offset - k)! - scores.at(-2 - offset - k)!,
      ),
    );
  let persistence = 0;
  for (const s of scores.slice().reverse()) {
    if (s < 60) break;
    persistence++;
  }
  return {
    short: round(delta(1)),
    medium: round(delta(20)),
    velocity: round(v(0)),
    acceleration: round(v(0) - v(3)),
    persistence,
  };
}
