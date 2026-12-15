// How well the attention estimate predicts fixations on phone screens (UEyes mobile, 495 screens), and whether fitting
// with phone screens helps. Every score is on screens the model was not fitted to.
//   node validation/attention/mobile.mjs fiwi.jsonl ueyes-web.jsonl ueyes-mobile.jsonl [ueyes-mobile-w390.jsonl]
import { readFileSync } from 'node:fs';
import { trainGBDT, predictGBDT, score } from './ml.mjs';
const load = (f) => f && readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const [F, U, M, M390] = process.argv.slice(2, 6).map(load);
const prob = (v) => v.map((x) => 1 / (1 + Math.exp(-x)));
const K = 5, fold = (i) => i % K;
const out = {};

// The model as shipped (fitted to desktop web pages only); `map` was made by the runtime when the features were taken.
out['shipped model'] = score(M, M.map((p) => Float64Array.from(p.map)));
// The same with screens scaled to 390 pixels wide first, as the report takes its phone picture.
if (M390) out['shipped model, 390 px wide'] = score(M390, M390.map((p) => Float64Array.from(p.map)));
// A centre bias alone.
out['centre'] = score(M, M.map((p) => Float64Array.from({ length: p.gw * p.gh }, (_, c) => { const x = ((c % p.gw) + 0.5) / p.gw - 0.5, y = (Math.floor(c / p.gw) + 0.5) / p.gh - 0.5; return Math.exp(-(x * x / 0.08 + y * y / 0.08)); })));
// Where people looked on the other phone screens, averaged in relative position (a strong position-only baseline).
{
  const G = 48, maps = [];
  for (let k = 0; k < K; k++) {
    const acc = new Float64Array(G * G);
    M.forEach((p, i) => { if (fold(i) === k) return; const tot = p.fix.reduce((a, b) => a + b, 0) || 1; p.fix.forEach((v, c) => { if (v) acc[Math.min(G - 1, Math.floor((Math.floor(c / p.gw) + 0.5) / p.gh * G)) * G + Math.min(G - 1, Math.floor(((c % p.gw) + 0.5) / p.gw * G))] += v / tot; }); });
    M.forEach((p, i) => { if (fold(i) === k) maps[i] = Float64Array.from({ length: p.gw * p.gh }, (_, c) => acc[Math.min(G - 1, Math.floor((Math.floor(c / p.gw) + 0.5) / p.gh * G)) * G + Math.min(G - 1, Math.floor(((c % p.gw) + 0.5) / p.gw * G))] + 1e-9 * Math.random()); });
  }
  out['mean phone fixations'] = score(M, maps);
}
// Trees fitted to phone screens only, and to all three sets, 5-fold.
const oM = [], oA = [], oF = [], oU = [];
for (let k = 0; k < K; k++) {
  const tr = (S) => S.filter((_, i) => fold(i) !== k);
  const mm = trainGBDT(tr(M));
  const ma = trainGBDT([...tr(F), ...tr(U), ...tr(M)]);
  M.forEach((p, i) => { if (fold(i) === k) { oM[i] = prob(predictGBDT(mm, p)); oA[i] = prob(predictGBDT(ma, p)); } });
  F.forEach((p, i) => { if (fold(i) === k) oF[i] = prob(predictGBDT(ma, p)); });
  U.forEach((p, i) => { if (fold(i) === k) oU[i] = prob(predictGBDT(ma, p)); });
  console.error('fold', k);
}
out['trees, phone only'] = score(M, oM);
out['trees, all three'] = score(M, oA);
out['trees, all three: unseen FiWI'] = score(F, oF);
out['trees, all three: unseen UEyes web'] = score(U, oU);
for (const [k, v] of Object.entries(out)) console.log(k.padEnd(36), JSON.stringify(v));
