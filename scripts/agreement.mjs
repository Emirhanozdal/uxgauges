// Analyse the validation study: expert agreement first, then the tool against the experts.
// Reads validation/ratings/*.json (one file per rater, from validation/form.html) and validation/snapshots/<id>/report.json.
// Writes validation/results.md and validation/results.json. Usage: node scripts/agreement.mjs
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { bootstrap, krippendorffAlpha, matchProblems, spearman, spearmanBrown, disattenuate } from './stats.mjs';

const HEURISTICS = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'H8', 'H9', 'H10', 'L'];
/** Held-out split, fixed by the host name before any label is seen: about 30% of sites. */
export const heldOut = (url) => createHash('sha256').update(new URL(url).hostname.replace(/^www\./, '')).digest()[0] % 10 < 3;
const PIN_DISTANCE = 48; // px on the same screenshot: two marks this close name the same problem
const PRECISION_BAR = 0.9, MIN_PAGES = 30;

export function analyse(raters, reports, metas) {
  // A page counts for a rater only once they rated something on it; opening a page is not rating it.
  const rated = (r, id) => Object.keys(r.pages[id]?.ratings ?? {}).length > 0;
  raters = raters.map((r) => ({ ...r, pages: Object.fromEntries(Object.entries(r.pages).filter(([id]) => rated(r, id))) }));
  const ids = Object.keys(reports).filter((id) => raters.some((r) => r.pages[id]));
  const out = { raters: raters.map((r) => ({ name: r.rater, experience: r.experience, pages: Object.keys(r.pages).length })), pages: ids.length, heuristics: {}, raterProblems: {}, rules: {} };
  // 1. Experts with each other: ratings (Krippendorff's alpha, ordinal) and located problems (pairwise F1).
  for (const h of HEURISTICS) {
    const units = ids.map((id) => raters.map((r) => r.pages[id]?.ratings?.[h] ?? null));
    const { alpha, n } = krippendorffAlpha(units, 'ordinal');
    const ci = bootstrap(units.length, (idx) => krippendorffAlpha(idx.map((i) => units[i]), 'ordinal').alpha, { reps: 500 });
    out.heuristics[h] = { alpha, ci, validReplicates: ci.valid, pairable: n };
  }
  const problems = (r, id) => (r.pages[id]?.problems ?? []).filter((p) => p.heuristic && p.severity !== null);
  const same = (a, b) => a.heuristic === b.heuristic && a.image === b.image && Math.hypot(a.x - b.x, a.y - b.y) <= PIN_DISTANCE;
  const pairs = [];
  for (let i = 0; i < raters.length; i++) for (let j = i + 1; j < raters.length; j++) {
    let tp = 0, na = 0, nb = 0;
    for (const id of ids) { const a = problems(raters[i], id), b = problems(raters[j], id); tp += matchProblems(a, b, same).tp; na += a.length; nb += b.length; }
    const p = na ? tp / na : NaN, r = nb ? tp / nb : NaN;
    pairs.push({ a: raters[i].rater, b: raters[j].rater, f1: p + r ? (2 * p * r) / (p + r) : 0 });
  }
  out.raterProblems = { pairs, meanF1: pairs.length ? pairs.reduce((t, x) => t + x.f1, 0) / pairs.length : NaN };
  // 2. The tool against the experts. Experts flag a heuristic on a page when at least two raters (or one, with a single
  // rater) marked a problem of severity 2 or more under it.
  const need = Math.min(2, raters.length);
  const expertFlags = (id, h) => raters.filter((r) => problems(r, id).some((p) => p.heuristic === h && p.severity >= 2)).length >= need;
  const meanRating = (id, h) => { const v = raters.map((r) => r.pages[id]?.ratings?.[h]).filter((x) => typeof x === 'number'); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  for (const h of HEURISTICS) {
    for (const split of ['tune', 'test']) {
      const rows = ids.filter((id) => (split === 'test') === heldOut(metas[id].url)).map((id) => [reports[id].heuristics.find((x) => x.id === h)?.score, meanRating(id, h)]).filter(([a, b]) => a !== null && a !== undefined && b !== null);
      out.heuristics[h][split] = rows.length >= 10 ? { spearman: spearman(rows.map((r) => r[0]), rows.map((r) => r[1])), ci: bootstrap(rows.length, (idx) => spearman(idx.map((i) => rows[i][0]), idx.map((i) => rows[i][1])), { reps: 1000 }), pages: rows.length } : { pages: rows.length };
    }
  }
  // 3. Ceilings: how well the mean of k raters could correlate with anything. One rater's reliability is the mean
  // pairwise Spearman between raters; Spearman-Brown lifts it to the mean of k; its square root bounds any correlation
  // with that mean. The tool is deterministic on a frozen snapshot, so its own reliability is taken as 1.
  for (const h of HEURISTICS) {
    const rs = [];
    for (let i = 0; i < raters.length; i++) for (let j = i + 1; j < raters.length; j++) {
      const both = ids.map((id) => [raters[i].pages[id]?.ratings?.[h], raters[j].pages[id]?.ratings?.[h]]).filter(([a, b]) => typeof a === 'number' && typeof b === 'number');
      if (both.length >= 10) { const r = spearman(both.map((x) => x[0]), both.map((x) => x[1])); if (Number.isFinite(r)) rs.push(r); }
    }
    if (!rs.length) continue;
    const one = rs.reduce((a, b) => a + b, 0) / rs.length;
    const k = raters.length, meanRel = one > 0 ? spearmanBrown(one, k) : NaN;
    const x = out.heuristics[h];
    x.ceiling = { oneRater: one, meanOfK: meanRel, k, maxCorrelation: meanRel > 0 ? Math.sqrt(meanRel) : NaN };
    if (x.test?.spearman !== undefined && meanRel > 0) x.test.corrected = disattenuate(x.test.spearman, 1, meanRel);
  }
  const allRules = new Map();
  for (const id of ids) for (const h of reports[id].heuristics) for (const r of h.rules) {
    if (!['pass', 'warn', 'fail'].includes(r.status)) continue;
    const e = allRules.get(r.rule.id) ?? { heuristic: r.rule.heuristic, kind: r.rule.kind ?? 'scored', tune: [], test: [] };
    e[heldOut(metas[id].url) ? 'test' : 'tune'].push({ tool: r.status !== 'pass', expert: expertFlags(id, r.rule.heuristic) });
    allRules.set(r.rule.id, e);
  }
  for (const [id, e] of allRules) {
    const stats = (xs) => { const tp = xs.filter((x) => x.tool && x.expert).length, fp = xs.filter((x) => x.tool && !x.expert).length, fn = xs.filter((x) => !x.tool && x.expert).length; return { pages: xs.length, precision: tp + fp ? tp / (tp + fp) : null, recall: tp + fn ? tp / (tp + fn) : null, tp, fp, fn }; };
    const test = stats(e.test);
    out.rules[id] = { heuristic: e.heuristic, kind: e.kind, tune: stats(e.tune), test, validated: test.pages >= MIN_PAGES && test.precision !== null && test.precision >= PRECISION_BAR };
  }
  return out;
}

export function markdown(r) {
  const f = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '–' : x.toFixed(d));
  return [`# Validation results`, '', `${r.raters.length} raters (${r.raters.map((x) => `${x.name}, ${x.experience ?? '?'} years`).join('; ')}), ${r.pages} pages.`, '',
    '## Experts with each other', '', '| Heuristic | Krippendorff alpha (ordinal) | 95% CI |', '|---|---|---|',
    ...Object.entries(r.heuristics).map(([h, x]) => `| ${h} | ${Number.isNaN(x.alpha) ? 'no variation' : f(x.alpha)} | ${f(x.ci[0])} to ${f(x.ci[1])} |`), '',
    `Located problems, mean pairwise F1 between raters: ${f(r.raterProblems.meanF1)} (marks within ${PIN_DISTANCE}px under the same heuristic count as the same problem).`, '',
    '## Ceilings', '', 'One rater\'s reliability is the mean pairwise Spearman between raters; the mean of k raters is more reliable (Spearman-Brown), and the square root of that reliability is the highest correlation any tool could reach with the experts\' mean.', '',
    '| Heuristic | One rater | Mean of k raters | Highest reachable correlation |', '|---|---|---|---|',
    ...Object.entries(r.heuristics).filter(([, x]) => x.ceiling).map(([h, x]) => `| ${h} | ${f(x.ceiling.oneRater)} | ${f(x.ceiling.meanOfK)} (k = ${x.ceiling.k}) | ${f(x.ceiling.maxCorrelation)} |`), '',
    '## Tool against the experts', '', 'Spearman needs at least 10 pages in a split. The corrected figure divides by the square root of the experts\' reliability: what the correlation would be against a perfectly reliable panel.', '', '| Heuristic | Spearman, tuning split | Spearman, held-out split (95% CI) | Held-out, corrected for panel reliability |', '|---|---|---|---|',
    ...Object.entries(r.heuristics).map(([h, x]) => `| ${h} | ${f(x.tune?.spearman)} (${x.tune?.pages ?? 0}) | ${f(x.test?.spearman)}${x.test?.ci ? ` (${f(x.test.ci[0])} to ${f(x.test.ci[1])})` : ''} (${x.test?.pages ?? 0}) | ${f(x.test?.corrected)} |`), '',
    'Rule-level figures compare each rule with the experts\' judgement of its whole heuristic, so a problem another rule of the same heuristic catches counts against this one: read them as a lower bound until experts tag problems by checklist item.', '',
    `| Rule | Held-out precision | Held-out recall | Pages | Validated (precision ≥ ${PRECISION_BAR} on ≥ ${MIN_PAGES} pages) |`, '|---|---|---|---|---|',
    ...Object.entries(r.rules).sort((a, b) => a[0].localeCompare(b[0])).map(([id, x]) => `| ${id} | ${f(x.test.precision)} | ${f(x.test.recall)} | ${x.test.pages} | ${x.validated ? 'yes' : 'no'} |`), ''].join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = 'validation/ratings';
  const raters = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))) : [];
  if (raters.length < 2) { console.error('Put at least two ratings files in validation/ratings.'); process.exit(1); }
  const reports = {}, metas = {};
  for (const id of readdirSync('validation/snapshots').filter((d) => existsSync(`validation/snapshots/${d}/report.json`))) {
    reports[id] = JSON.parse(readFileSync(`validation/snapshots/${id}/report.json`, 'utf8'));
    metas[id] = JSON.parse(readFileSync(`validation/snapshots/${id}/meta.json`, 'utf8'));
  }
  const r = analyse(raters, reports, metas);
  writeFileSync('validation/results.json', JSON.stringify(r, null, 1));
  writeFileSync('validation/results.md', markdown(r));
  console.log(markdown(r));
}
