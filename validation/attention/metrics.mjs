import { readFileSync } from 'node:fs';
import { withPrior } from '../../dist/index.mjs';
const all = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const seen = new Set(); const rows = all.filter((r) => !seen.has(r.name) && seen.add(r.name));
const models = {
  sr: (r) => r.sr,
  center: (r) => grid(r, (x, y) => Math.exp(-(((x - 0.5) / 0.3) ** 2 + ((y - 0.5) / 0.3) ** 2) / 2)),
  topleft: (r) => grid(r, (x, y) => Math.exp(-(((x - 0.25) / 0.35) ** 2 + ((y - 0.2) / 0.35) ** 2) / 2)),
  'sr*topleft': (r) => mul(r.sr, models.topleft(r)),
  'sr*center': (r) => mul(r.sr, models.center(r)),
  shipped: (r) => withPrior({ w: r.gw, h: r.gh, v: r.sr }, r.iw, r.ih).v,
};
function grid(r, f) { const v = []; for (let y = 0; y < r.gh; y++) for (let x = 0; x < r.gw; x++) v.push(f((x + 0.5) / r.gw, (y + 0.5) / r.gh)); return v; }
function mul(a, b) { return a.map((v, i) => v * b[i]); }
function cells(r) { return r.fx.map(([x, y]) => Math.min(r.gh - 1, Math.floor(y / r.ih * r.gh)) * r.gw + Math.min(r.gw - 1, Math.floor(x / r.iw * r.gw))); }
function auc(s, fix) { // positives: fixated cells (with repeats); negatives: all cells. Mann-Whitney.
  const neg = [...s].sort((a, b) => a - b); let t = 0;
  const below = (v) => { let lo = 0, hi = neg.length; while (lo < hi) { const m = (lo + hi) >> 1; if (neg[m] < v) lo = m + 1; else hi = m; } let eq = lo; while (eq < neg.length && neg[eq] === v) eq++; return lo + (eq - lo) / 2; };
  for (const c of fix) t += below(s[c]) / neg.length; return t / fix.length;
}
function nss(s, fix) { const m = s.reduce((a, b) => a + b, 0) / s.length; const sd = Math.sqrt(s.reduce((a, b) => a + (b - m) ** 2, 0) / s.length) || 1; return fix.reduce((t, c) => t + (s[c] - m) / sd, 0) / fix.length; }
// shuffled AUC: negatives are fixations from other images (cancels the shared position bias)
function sauc(s, fix, other) { const neg = other.map((c) => s[c]).sort((a, b) => a - b); let t = 0; for (const c of fix) { const v = s[c]; let lo = 0, eq = 0; for (const n of neg) { if (n < v) lo++; else if (n === v) eq++; } t += (lo + eq / 2) / neg.length; } return t / fix.length; }
const out = {};
const cat = (n) => n; 
for (const [k, f] of Object.entries(models)) {
  let A = 0, N = 0, SA = 0;
  rows.forEach((r, i) => { const s = f(r), fix = cells(r); const other = rows.filter((_, j) => j !== i && rows[j].gw === r.gw && rows[j].gh === r.gh).slice(0, 40).flatMap((o) => cells(o)); A += auc(s, fix); N += nss(s, fix); SA += sauc(s, fix, other); });
  out[k] = { AUC: +(A / rows.length).toFixed(3), sAUC: +(SA / rows.length).toFixed(3), NSS: +(N / rows.length).toFixed(3) };
}
console.log(rows.length, 'images'); console.table(out);
