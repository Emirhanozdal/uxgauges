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
