import { clamp } from "./math";

export function temperatureScore(risks: number[], temperature: number) {
  if (
    risks.length < 2 ||
    risks.some((x) => !Number.isFinite(x) || x < 0 || x > 100) ||
    !Number.isFinite(temperature) ||
    temperature <= 0
  ) {
    throw Error("Temperature aggregation requires valid risks and T > 0");
  }
  const maximum = Math.max(...risks);
  const logMeanExp =
    maximum +
    temperature *
      Math.log(
        risks.reduce(
          (sum, x) => sum + Math.exp((x - maximum) / temperature),
          0,
        ) / risks.length,
      );
  return clamp(logMeanExp);
}

function eigenvalues(input: number[][]) {
  const n = input.length;
  if (
    n < 2 ||
    input.some((r) => r.length !== n || r.some((v) => !Number.isFinite(v))) ||
    input.some((r, i) => r.some((v, j) => Math.abs(v - input[j][i]) > 1e-7))
  ) {
    throw Error("Spectral entropy requires a finite symmetric matrix");
  }
  const a = input.map((r) => [...r]);
  for (let iteration = 0; iteration < 100 * n * n; iteration++) {
    let p = 0;
    let q = 1;
    let largest = 0;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (Math.abs(a[i][j]) > largest) {
          largest = Math.abs(a[i][j]);
          p = i;
          q = j;
        }
      }
    }
    if (largest < 1e-12) break;
    const apq = a[p][q];
    const phi = 0.5 * Math.atan2(2 * apq, a[q][q] - a[p][p]);
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const app = a[p][p];
    const aqq = a[q][q];
    a[p][p] = c * c * app - 2 * s * c * apq + s * s * aqq;
    a[q][q] = s * s * app + 2 * s * c * apq + c * c * aqq;
    a[p][q] = a[q][p] = 0;
    for (let k = 0; k < n; k++) {
      if (k === p || k === q) continue;
      const akp = a[k][p];
      const akq = a[k][q];
      a[k][p] = a[p][k] = c * akp - s * akq;
      a[k][q] = a[q][k] = s * akp + c * akq;
    }
  }
  return a.map((r, i) => Math.max(0, r[i]));
}

export function spectralMetrics(matrix: number[][]) {
  const values = eigenvalues(matrix);
  const total = values.reduce((sum, x) => sum + x, 0);
  if (total <= 1e-12) throw Error("Spectral trace must be positive");
  const p = values.map((x) => x / total).filter((x) => x > 1e-12);
  const entropy = -p.reduce((sum, x) => sum + x * Math.log(x), 0);
  const maximumEntropy = Math.log(values.length);
  return {
    concentration: clamp(100 * (1 - entropy / maximumEntropy)),
    effectiveDimensions: Math.exp(entropy),
    eigenvalues: [...values].sort((a, b) => b - a),
  };
}

export function causalEwma(values: number[], halfLife: number) {
  if (
    !values.length ||
    values.some((x) => !Number.isFinite(x)) ||
    !Number.isFinite(halfLife) ||
    halfLife < 1
  ) {
    throw Error(
      "EWMA requires finite observations and a half-life of 1 or more",
    );
  }
  const alpha = 1 - Math.exp(-Math.LN2 / halfLife);
  return values.reduce<number[]>((out, value, i) => {
    out.push(i === 0 ? value : alpha * value + (1 - alpha) * out[i - 1]);
    return out;
  }, []);
}
