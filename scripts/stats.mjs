// Agreement statistics for the validation study. No dependencies.

/**
 * Krippendorff's alpha for units × coders data (null = missing), with the nominal, ordinal or interval metric.
 * Follows Krippendorff (2011), "Computing Krippendorff's alpha-reliability": coincidence matrix over pairable values.
 */
export function krippendorffAlpha(data, metric = 'ordinal') {
  // data: array of units, each an array of coder values (number or null)
  const units = data.map((u) => u.filter((v) => v !== null && v !== undefined)).filter((u) => u.length >= 2);
  const values = [...new Set(units.flat())].sort((a, b) => a - b);
  const idx = new Map(values.map((v, i) => [v, i]));
  const k = values.length;
  const o = Array.from({ length: k }, () => new Array(k).fill(0));
  for (const u of units) {
    const m = u.length;
    for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) if (i !== j) o[idx.get(u[i])][idx.get(u[j])] += 1 / (m - 1);
  }
  const nc = o.map((row) => row.reduce((a, b) => a + b, 0));
  const n = nc.reduce((a, b) => a + b, 0);
  // Krippendorff: alpha is undefined when the data show no variation at all.
  if (n <= 1 || k < 2) return { alpha: NaN, n };
  const delta = (c, d) => {
    if (metric === 'nominal') return c === d ? 0 : 1;
    if (metric === 'interval') return (values[c] - values[d]) ** 2;
    // ordinal: (sum of marginals from c to d) minus half of the two end marginals, squared
    const [a, b] = c <= d ? [c, d] : [d, c];
    let s = 0;
    for (let g = a; g <= b; g++) s += nc[g];
    return (s - (nc[a] + nc[b]) / 2) ** 2;
  };
  let dO = 0, dE = 0;
  for (let c = 0; c < k; c++) for (let d = 0; d < k; d++) {
    const dl = delta(c, d);
    dO += o[c][d] * dl;
    dE += nc[c] * nc[d] * dl;
  }
  dO /= n;
  dE /= n * (n - 1);
  return { alpha: dE === 0 ? NaN : 1 - dO / dE, n };
}

/** Spearman's rank correlation with average ranks for ties. */
export function spearman(x, y) {
  const rank = (a) => {
    const order = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]);
    const r = new Array(a.length);
    for (let i = 0; i < order.length;) {
      let j = i;
      while (j + 1 < order.length && order[j + 1][0] === order[i][0]) j++;
      for (let t = i; t <= j; t++) r[order[t][1]] = (i + j) / 2 + 1;
      i = j + 1;
    }
    return r;
  };
  const rx = rank(x), ry = rank(y), n = x.length;
  const mx = rx.reduce((a, b) => a + b, 0) / n, my = ry.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (rx[i] - mx) * (ry[i] - my); sxx += (rx[i] - mx) ** 2; syy += (ry[i] - my) ** 2; }
  return sxy / Math.sqrt(sxx * syy);
}

/** Percentile bootstrap confidence interval of a statistic over resampled indices. */
export function bootstrap(n, stat, { reps = 2000, level = 0.95, seed = 1 } = {}) {
  let s = seed >>> 0;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const out = [];
  for (let r = 0; r < reps; r++) {
    const idx = Array.from({ length: n }, () => Math.floor(rand() * n));
    const v = stat(idx);
    if (Number.isFinite(v)) out.push(v);
  }
  out.sort((a, b) => a - b);
  const q = (p) => out[Math.min(out.length - 1, Math.max(0, Math.floor(p * out.length)))];
  const ci = out.length ? [q((1 - level) / 2), q(1 - (1 - level) / 2)] : [NaN, NaN];
  ci.valid = out.length; // replicates that gave a number; fewer than reps means some resamples had no variation
  return ci;
}

/** Greedy one-to-one matching of two problem lists; returns precision, recall and F1 of `a` against `b`. */
export function matchProblems(a, b, same) {
  const used = new Set();
  let tp = 0;
  for (const p of a) {
    const j = b.findIndex((q, i) => !used.has(i) && same(p, q));
    if (j >= 0) { used.add(j); tp++; }
  }
  const precision = a.length ? tp / a.length : NaN, recall = b.length ? tp / b.length : NaN;
  return { tp, precision, recall, f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0 };
}

/** Reliability of the mean of k raters from the reliability of one (Spearman-Brown prophecy formula). */
export const spearmanBrown = (rho, k) => (k * rho) / (1 + (k - 1) * rho);

/** A correlation corrected for the unreliability of both measures (Spearman 1904): r / sqrt(rxx * ryy). */
export const disattenuate = (r, rxx, ryy) => r / Math.sqrt(rxx * ryy);

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const variance = (xs) => { const m = mean(xs); return xs.reduce((t, x) => t + (x - m) ** 2, 0) / (xs.length - 1); };
/** Two-sided standard normal quantile for a confidence level (Acklam's rational approximation, |error| < 1.2e-9). */
export function zFor(level) {
  const p = 1 - (1 - level) / 2;
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (p > 0.97575) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/**
 * Prediction-powered inference for a mean (Angelopoulos, Bates, Fannjiang, Jordan and Zrnic, Science 2023): the tool's
 * predictions on many unlabelled pages, corrected by the gap between experts and tool on the labelled pages.
 * predU: tool on unlabelled pages; predL and yL: tool and experts on the labelled pages (0/1 or numbers).
 */
export function ppiMean(predU, predL, yL, level = 0.95) {
  const rect = yL.map((y, i) => y - predL[i]);
  const estimate = mean(predU) + mean(rect);
  const se = Math.sqrt(variance(predU) / predU.length + variance(rect) / rect.length);
  const z = zFor(level);
  // The labelled pages alone, for comparison: the interval PPI has to beat.
  const classical = mean(yL), seC = Math.sqrt(variance(yL) / yL.length);
  return { estimate, ci: [estimate - z * se, estimate + z * se], classical: { estimate: classical, ci: [classical - z * seC, classical + z * seC] } };
}
