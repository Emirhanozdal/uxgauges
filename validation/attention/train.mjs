// Fit the attention model and write src/attention-model.json, with how well each kind of model predicts fixations on
// pages it was not fitted to. Input: per-page feature files (JSONL) from features.mjs (FiWI) and ueyes.mjs (UEyes).
//   node validation/attention/train.mjs fiwi.jsonl ueyes.jsonl [--write]
import { readFileSync, writeFileSync } from 'node:fs';
import { trainLR, predictLR, trainGBDT, predictGBDT, score } from './ml.mjs';
const load = (f) => readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const [fiwiFile, ueyesFile] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const F = load(fiwiFile), U = load(ueyesFile);
const kinds = { logistic: [trainLR, predictLR], trees: [trainGBDT, predictGBDT] };
const prob = (v) => v.map((x) => 1 / (1 + Math.exp(-x)));
const results = {};
for (const [kind, [fit, pred]] of Object.entries(kinds)) {
  const r = (results[kind] = {});
  // Across data sets: fitted on one, scored on the other.
  const mf = fit(F), mu = fit(U);
  r['FiWI -> UEyes'] = score(U, U.map((p) => prob(pred(mf, p))));
  r['UEyes -> FiWI'] = score(F, F.map((p) => prob(pred(mu, p))));
  // 5-fold cross-validation over both, folds taken within each set; scored per set on the unseen fold.
  const K = 5, oF = [], oU = [];
  for (let k = 0; k < K; k++) {
    const m = fit([...F.filter((_, i) => i % K !== k), ...U.filter((_, i) => i % K !== k)]);
    F.forEach((p, i) => { if (i % K === k) oF[i] = prob(pred(m, p)); });
    U.forEach((p, i) => { if (i % K === k) oU[i] = prob(pred(m, p)); });
  }
  r['both, unseen FiWI'] = score(F, oF);
  r['both, unseen UEyes'] = score(U, oU);
  console.log(kind, JSON.stringify(r));
}
if (process.argv.includes('--write')) {
  const meanAuc = (k) => Object.values(results[k]).reduce((t, s) => t + s.AUC, 0) / 4;
  const kind = meanAuc('trees') > meanAuc('logistic') ? 'trees' : 'logistic';
  const all = [...F, ...U], m = kinds[kind][0](all);
  const r4 = (x) => Math.round(x * 1e4) / 1e4;
  const model = kind === 'trees'
    ? { kind, version: `fiwi-ueyes-trees-${m.trees.length}`, base: r4(m.base), trees: m.trees.map((t) => ({ f: t.f, t: t.t.map(r4), l: t.l, r: t.r, v: t.v.map((x) => Math.round(x * 1e5) / 1e5) })) }
    : { kind, version: 'fiwi-ueyes-logistic', weights: Array.from(m, r4) };
  model.trainedOn = [`FiWI (Shen and Zhao 2014), ${F.length} pages`, `UEyes (Jiang et al. 2023), ${U.length} web pages`];
  model.scores = results;
  writeFileSync(new URL('../../src/attention-model.json', import.meta.url), JSON.stringify(model));
  console.log('wrote src/attention-model.json:', kind);
}
