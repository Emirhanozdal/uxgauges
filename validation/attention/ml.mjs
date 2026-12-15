// Features, logistic regression, gradient-boosted trees and saliency metrics for the attention experiments.
export const BASE = ['sr48', 'sr96', 'sr192', 'mean', 'std', 'edge', 'sat', 'a', 'b', 'chromaVar', 'hEdge', 'vEdge'];

export const blur = (v, gw, gh, s) => { const r = Math.ceil(3 * s), k = []; for (let i = -r; i <= r; i++) k.push(Math.exp(-i * i / (2 * s * s))); const pass = (src, hor) => { const o = new Float64Array(gw * gh); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let a = 0, t = 0; for (let i = -r; i <= r; i++) { const xx = hor ? x + i : x, yy = hor ? y : y + i; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; a += k[i + r] * src[yy * gw + xx]; t += k[i + r]; } o[y * gw + x] = a / t; } return o; }; return pass(pass(v, true), false); };
export const z = (v) => { let m = 0; for (const x of v) m += x; m /= v.length; let s = 0; for (const x of v) s += (x - m) ** 2; s = Math.sqrt(s / v.length) || 1; return Float64Array.from(v, (x) => (x - m) / s); };

/** Picture columns (12 features x as is, blurred, against surround), standardised over the page. */
export function picture(p) {
  if (p._pic) return p._pic; const { gw, gh } = p, cols = [];
  for (const k of BASE) { const v = p.f[k]; cols.push(z(v)); cols.push(z(blur(v, gw, gh, 2))); const bg = blur(v, gw, gh, 6); cols.push(z(Float64Array.from(v, (x, i) => Math.abs(x - bg[i])))); }
  return (p._pic = cols);
}
export const xs = (p) => Float64Array.from({ length: p.gw * p.gh }, (_, c) => ((c % p.gw) + 0.5) / p.gw);
export const ys = (p) => Float64Array.from({ length: p.gw * p.gh }, (_, c) => (Math.floor(c / p.gw) + 0.5) / p.gh);
/** For logistic regression: picture columns and 20 radial position terms. */
export function lrCols(p) {
  if (p._lr) return p._lr; const N = p.gw * p.gh, X = xs(p), Y = ys(p), cols = [...picture(p)];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const cx = (i + 0.5) / 5, cy = (j + 0.5) / 4; cols.push(Float64Array.from({ length: N }, (_, c) => Math.exp(-(((X[c] - cx) / 0.2) ** 2 + ((Y[c] - cy) / 0.25) ** 2) / 2))); }
  return (p._lr = cols);
}
/** For trees: picture columns, x and y. */
export function treeCols(p) { if (p._tr) return p._tr; return (p._tr = [...picture(p), xs(p), ys(p)]); }

let seed = 11; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; export const reseed = (s) => { seed = s; };

export function trainLR(pages, lambda = 1e-3, epochs = 60) {
  reseed(11); const D = lrCols(pages[0]).length, w = new Float64Array(D + 1), m = new Float64Array(D + 1), v = new Float64Array(D + 1); let t = 0;
  const order = pages.map((p) => [rnd(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); // mixed, so neither set comes last every epoch
  for (let e = 0; e < epochs; e++) for (const p of order) {
    const x = lrCols(p), y = p.fix, N = p.gw * p.gh, g = new Float64Array(D + 1); let cnt = 0;
    for (let c = 0; c < N; c++) { const pos = y[c] > 0 ? 1 : 0; if (!pos && rnd() > 0.15) continue; let s = w[D]; for (let d = 0; d < D; d++) s += w[d] * x[d][c]; const pr = 1 / (1 + Math.exp(-s)); const wt = pos ? 1 : 1 / 0.15; const err = (pr - pos) * wt; for (let d = 0; d < D; d++) g[d] += err * x[d][c]; g[D] += err; cnt += wt; }
    t++; for (let d = 0; d <= D; d++) { const gd = g[d] / cnt + (d < D ? lambda * w[d] : 0); m[d] = 0.9 * m[d] + 0.1 * gd; v[d] = 0.999 * v[d] + 0.001 * gd * gd; w[d] -= 0.02 * (m[d] / (1 - 0.9 ** t)) / (Math.sqrt(v[d] / (1 - 0.999 ** t)) + 1e-8); }
  }
  return w;
}
export const predictLR = (w, p) => { const x = lrCols(p), D = x.length; return Float64Array.from({ length: p.gw * p.gh }, (_, c) => { let a = w[D]; for (let d = 0; d < D; d++) a += w[d] * x[d][c]; return a; }); };

/**
 * Gradient-boosted trees with logistic loss, second-order gain (as XGBoost), quantile bins, depth-wise growth.
 * Samples: every fixated cell, and non-fixated cells at rate `neg`, weighted back up. Each page weighs the same.
 */
export function trainGBDT(pages, o = {}) {
  const { trees = 300, depth = 4, lr = 0.05, lambda = 1, bins = 32, neg = 0.1, sub = 0.5, minH = 1 } = o;
  reseed(23);
  const F = treeCols(pages[0]).length;
  const rows = []; // [page, cell, label, weight]
  for (const p of pages) {
    const N = p.gw * p.gh, nPos = p.fix.filter((k) => k > 0).length; const pw = 1000 / N;
    for (let c = 0; c < N; c++) { const pos = p.fix[c] > 0; if (!pos && rnd() > neg) continue; rows.push([p, c, pos ? 1 : 0, pw * (pos ? 1 : 1 / neg)]); }
  }
  const n = rows.length;
  // quantile edges per feature from a sample
  const edges = [];
  for (let f = 0; f < F; f++) {
    const s = []; for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 20000))) s.push(treeCols(rows[i][0])[f][rows[i][1]]);
    s.sort((a, b) => a - b); const e = []; for (let b = 1; b < bins; b++) { const v = s[Math.floor((b / bins) * s.length)]; if (!e.length || v > e[e.length - 1]) e.push(v); } edges.push(e);
  }
  const X = new Uint8Array(n * F), raw = new Float32Array(n * F);
  for (let i = 0; i < n; i++) { const cols = treeCols(rows[i][0]); for (let f = 0; f < F; f++) { const v = cols[f][rows[i][1]]; raw[i * F + f] = v; const e = edges[f]; let lo = 0, hi = e.length; while (lo < hi) { const m = (lo + hi) >> 1; if (e[m] < v) lo = m + 1; else hi = m; } X[i * F + f] = lo; } }
  const y = Float64Array.from(rows, (r) => r[2]), w = Float64Array.from(rows, (r) => r[3]);
  let pw = 0, ww = 0; for (let i = 0; i < n; i++) { pw += y[i] * w[i]; ww += w[i]; }
  const base = Math.log(pw / (ww - pw));
  const score = new Float64Array(n).fill(base), out = [];
  const node = new Int32Array(n);
  for (let t = 0; t < trees; t++) {
    const g = new Float64Array(n), h = new Float64Array(n), use = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const p = 1 / (1 + Math.exp(-score[i])); g[i] = (p - y[i]) * w[i]; h[i] = Math.max(1e-12, p * (1 - p)) * w[i]; use[i] = rnd() < sub ? 1 : 0; node[i] = 0; }
    const tree = { f: [], t: [], l: [], r: [], v: [] };
    const make = () => { tree.f.push(-1); tree.t.push(0); tree.l.push(-1); tree.r.push(-1); tree.v.push(0); return tree.f.length - 1; };
    make();
    let level = [0];
    for (let d = 0; d <= depth; d++) {
      const idx = new Map(level.map((id, k) => [id, k]));
      const G = new Float64Array(level.length), H = new Float64Array(level.length);
      const hg = new Float64Array(level.length * F * bins), hh = new Float64Array(level.length * F * bins);
      for (let i = 0; i < n; i++) { if (!use[i]) continue; const k = idx.get(node[i]); if (k === undefined) continue; G[k] += g[i]; H[k] += h[i]; if (d === depth) continue; const b0 = k * F * bins; for (let f = 0; f < F; f++) { const j = b0 + f * bins + X[i * F + f]; hg[j] += g[i]; hh[j] += h[i]; } }
      const next = [], splitOf = new Map();
      level.forEach((id, k) => {
        tree.v[id] = (-G[k] / (H[k] + lambda)) * lr;
        if (d === depth || H[k] < 2 * minH) return;
        const parent = (G[k] * G[k]) / (H[k] + lambda); let best = 0, bf = -1, bb = -1;
        for (let f = 0; f < F; f++) { let gl = 0, hl = 0; const nb = edges[f].length; for (let b = 0; b < nb; b++) { const j = k * F * bins + f * bins + b; gl += hg[j]; hl += hh[j]; const gr = G[k] - gl, hr = H[k] - hl; if (hl < minH || hr < minH) continue; const gain = (gl * gl) / (hl + lambda) + (gr * gr) / (hr + lambda) - parent; if (gain > best) { best = gain; bf = f; bb = b; } } }
        if (bf < 0) return;
        const L = make(), R = make(); tree.f[id] = bf; tree.t[id] = edges[bf][bb]; tree.l[id] = L; tree.r[id] = R; splitOf.set(id, [bf, bb, L, R]); next.push(L, R);
      });
      if (!next.length) break;
      for (let i = 0; i < n; i++) { const s = splitOf.get(node[i]); if (s) node[i] = X[i * F + s[0]] <= s[1] ? s[2] : s[3]; }
      level = next;
    }
    // update scores for all rows by walking the tree on raw values
    for (let i = 0; i < n; i++) { let id = 0; while (tree.f[id] >= 0) id = raw[i * F + tree.f[id]] <= tree.t[id] ? tree.l[id] : tree.r[id]; score[i] += tree.v[id]; }
    out.push(tree);
  }
  return { base, trees: out, F };
}
export function predictGBDT(m, p) {
  const cols = treeCols(p), N = p.gw * p.gh, s = new Float64Array(N).fill(m.base);
  for (const tr of m.trees) for (let c = 0; c < N; c++) { let id = 0; while (tr.f[id] >= 0) id = cols[tr.f[id]][c] <= tr.t[id] ? tr.l[id] : tr.r[id]; s[c] += tr.v[id]; }
  return s;
}

// metrics, each cell weighted by its fixation count
export const fixList = (p) => { const f = []; p.fix.forEach((k, c) => { if (k) f.push([c, k]); }); return f; };
export const rel = (p) => fixList(p).map(([c, k]) => [((c % p.gw) + 0.5) / p.gw, (Math.floor(c / p.gw) + 0.5) / p.gh, k]);
const rank = (neg, v) => { let lo = 0, hi = neg.length; while (lo < hi) { const m = (lo + hi) >> 1; if (neg[m] < v) lo = m + 1; else hi = m; } let eq = lo; while (eq < neg.length && neg[eq] === v) eq++; return (lo + (eq - lo) / 2) / neg.length; };
export function auc(s, f) { const neg = Array.from(s).sort((a, b) => a - b); let t = 0, W = 0; for (const [c, k] of f) { t += k * rank(neg, s[c]); W += k; } return t / W; }
export function nss(s, f) { const zz = z(s); let t = 0, W = 0; for (const [c, k] of f) { t += k * zz[c]; W += k; } return t / W; }
export function sauc(s, p, others) { const neg = []; for (const o of others) for (const [x, y] of o) neg.push(s[Math.min(p.gh - 1, Math.floor(y * p.gh)) * p.gw + Math.min(p.gw - 1, Math.floor(x * p.gw))]); neg.sort((a, b) => a - b); let t = 0, W = 0; for (const [c, k] of fixList(p)) { t += k * rank(neg, s[c]); W += k; } return t / W; }
/** Mean AUC, sAUC and NSS of maps over pages; sAUC negatives from a fifth of the other pages of the same set. */
export function score(pages, maps) {
  const R = pages.map(rel); let A = 0, S = 0, N = 0;
  pages.forEach((p, i) => { const f = fixList(p); A += auc(maps[i], f); N += nss(maps[i], f); S += sauc(maps[i], p, R.filter((_, j) => j !== i && j % 5 === i % 5)); });
  const r = (x) => +(x / pages.length).toFixed(3); return { AUC: r(A), sAUC: r(S), NSS: r(N) };
}
