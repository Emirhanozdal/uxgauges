import { readFileSync, writeFileSync } from 'node:fs';
const all = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const seen = new Set(); const pages = all.filter((p) => !seen.has(p.name) && seen.add(p.name));
const GW = pages[0].gw, GH = pages[0].gh, N = GW * GH;
const blur = (v, s) => { if (!s) return v; const r = Math.ceil(3 * s), k = []; for (let i = -r; i <= r; i++) k.push(Math.exp(-i * i / (2 * s * s))); const pass = (src, hor) => { const o = new Float64Array(N); for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let a = 0, t = 0; for (let i = -r; i <= r; i++) { const xx = hor ? x + i : x, yy = hor ? y : y + i; if (xx < 0 || yy < 0 || xx >= GW || yy >= GH) continue; a += k[i + r] * src[yy * GW + xx]; t += k[i + r]; } o[y * GW + x] = a / t; } return o; }; return pass(pass(v, true), false); };
const z = (v) => { let m = 0; for (const x of v) m += x; m /= v.length; let s = 0; for (const x of v) s += (x - m) ** 2; s = Math.sqrt(s / v.length) || 1; return Array.from(v, (x) => (x - m) / s); };
const BASE = ['sr48', 'sr96', 'sr192', 'mean', 'std', 'edge', 'sat', 'a', 'b', 'chromaVar', 'hEdge', 'vEdge'];
// position basis: radial functions on a 5x4 grid over the screen
const pos = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const cx = (i + 0.5) / 5, cy = (j + 0.5) / 4; pos.push(Array.from({ length: N }, (_, c) => { const x = ((c % GW) + 0.5) / GW, y = (Math.floor(c / GW) + 0.5) / GH; return Math.exp(-(((x - cx) / 0.2) ** 2 + ((y - cy) / 0.25) ** 2) / 2); })); }
function featuresOf(p) {
  const cols = [];
  for (const k of BASE) { const v = p.f[k]; cols.push(z(v)); cols.push(z(blur(v, 2))); const bg = blur(v, 6); cols.push(z(Array.from(v, (x, i) => Math.abs(x - bg[i])))); }
  for (const q of pos) cols.push(q);
  return cols;
}
const X = pages.map(featuresOf), D = X[0].length;
const label = pages.map((p) => p.fix);
function train(idx, lambda = 1e-3, epochs = 60) {
  const w = new Float64Array(D + 1), m = new Float64Array(D + 1), v = new Float64Array(D + 1); let t = 0;
  for (let e = 0; e < epochs; e++) {
    for (const pi of idx) {
      const g = new Float64Array(D + 1); const x = X[pi], y = label[pi]; let cnt = 0;
      for (let c = 0; c < N; c++) { const pos = y[c] > 0 ? 1 : 0; if (!pos && Math.random() > 0.15) continue; let s = w[D]; for (let d = 0; d < D; d++) s += w[d] * x[d][c]; const p = 1 / (1 + Math.exp(-s)); const wt = pos ? 1 : 1 / 0.15; const err = (p - pos) * wt; for (let d = 0; d < D; d++) g[d] += err * x[d][c]; g[D] += err; cnt += wt; }
      t++; for (let d = 0; d <= D; d++) { const gd = g[d] / cnt + (d < D ? lambda * w[d] : 0); m[d] = 0.9 * m[d] + 0.1 * gd; v[d] = 0.999 * v[d] + 0.001 * gd * gd; w[d] -= 0.02 * (m[d] / (1 - 0.9 ** t)) / (Math.sqrt(v[d] / (1 - 0.999 ** t)) + 1e-8); }
    }
  }
  return w;
}
const predict = (w, pi, s) => { const x = X[pi]; const o = new Float64Array(N); for (let c = 0; c < N; c++) { let a = w[D]; for (let d = 0; d < D; d++) a += w[d] * x[d][c]; o[c] = a; } return blur(o, s); };
// metrics
const fixCells = (pi) => { const f = []; label[pi].forEach((k, c) => { for (let i = 0; i < k; i++) f.push(c); }); return f; };
function auc(s, fix) { const neg = Array.from(s).sort((a, b) => a - b); const below = (v) => { let lo = 0, hi = neg.length; while (lo < hi) { const m = (lo + hi) >> 1; if (neg[m] < v) lo = m + 1; else hi = m; } let eq = lo; while (eq < neg.length && neg[eq] === v) eq++; return lo + (eq - lo) / 2; }; let t = 0; for (const c of fix) t += below(s[c]) / neg.length; return t / fix.length; }
function nss(s, fix) { const zz = z(s); return fix.reduce((t, c) => t + zz[c], 0) / fix.length; }
function sauc(s, fix, other) { const neg = other.map((c) => s[c]).sort((a, b) => a - b); let t = 0; for (const c of fix) { const v = s[c]; let lo = 0, hi = neg.length; while (lo < hi) { const m = (lo + hi) >> 1; if (neg[m] < v) lo = m + 1; else hi = m; } let eq = lo; while (eq < neg.length && neg[eq] === v) eq++; t += (lo + (eq - lo) / 2) / neg.length; } return t / fix.length; }
const others = pages.map((_, i) => pages.flatMap((_, j) => (j !== i && j % 4 === i % 4 ? fixCells(j) : [])));
const score = (maps) => { let A = 0, S = 0, Nn = 0; maps.forEach((m, i) => { const f = fixCells(i); A += auc(m, f); S += sauc(m, f, others[i]); Nn += nss(m, f); }); return { AUC: +(A / maps.length).toFixed(3), sAUC: +(S / maps.length).toFixed(3), NSS: +(Nn / maps.length).toFixed(3) }; };
// shipped baseline
const prior = (c) => { const x = ((c % GW) + 0.5) / GW, y = (Math.floor(c / GW) + 0.5) / GH; return Math.exp(-(((x - 0.25) / 0.35) ** 2 + ((y - 0.2) / 0.35) ** 2) / 2); };
const shipped = pages.map((p) => p.f.sr96.map((v, c) => v * prior(c)));
console.log('pages', pages.length, 'features', D);
console.log('shipped     ', score(shipped));
// 5-fold CV by page, fixed order (shuffled with a fixed seed)
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const order = pages.map((_, i) => i).sort(() => rnd() - 0.5);
const K = 5, preds = {}; const sigmas = [0, 1, 2, 3];
for (const s of sigmas) preds[s] = new Array(pages.length);
for (let k = 0; k < K; k++) {
  const test = order.filter((_, i) => i % K === k), tr = order.filter((_, i) => i % K !== k);
  const w = train(tr);
  for (const pi of test) for (const s of sigmas) preds[s][pi] = predict(w, pi, s);
  process.stderr.write(`fold ${k + 1} `);
}
console.log('');
for (const s of sigmas) console.log(`learned σ=${s}`, score(preds[s]));
const wAll = train(order);
writeFileSync(process.argv[3], JSON.stringify({ D, w: Array.from(wAll) }));
