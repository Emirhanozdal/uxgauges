// Test-retest reliability: the same pages measured twice, compared rule by rule.
//   node scripts/retest.mjs run a|b [replacements.json]   measure every page in validation/retest/pages.json (candidates.json for run a)
//   node scripts/retest.mjs analyse      compare run-a with run-b, write validation/retest/results.{json,md}
// No dependencies beyond scripts/stats.mjs.
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { krippendorffAlpha, spearman, bootstrap } from './stats.mjs';

// RETEST_DIR measures a second set of runs beside the first, for example a later 24-hour pair.
const DIR = process.env.RETEST_DIR ?? 'validation/retest';
const LIMIT_MS = 180_000; // a measurement that takes longer is skipped and logged
// Judged rules are 'skipped' without --judge and 'info' rules are reported, never scored: both are left out of the
// status comparison (their status cannot change), though info rules still count in the measured values.
const UNSCORED = new Set(['skipped', 'info']);
const scored = (s1, s2) => !UNSCORED.has(s1) && !UNSCORED.has(s2);

export const slug = (url) => url.replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();

function measure(url, out) {
  return new Promise((done) => {
    const t0 = Date.now();
    execFile('node', ['dist/cli.mjs', url, '--json', '--out', out], { timeout: LIMIT_MS, maxBuffer: 1 << 26 }, (err, _stdout, stderr) => {
      const ms = Date.now() - t0;
      if (!err) return done({ url, ok: true, ms });
      const timedOut = err.killed || err.signal === 'SIGTERM';
      done({ url, ok: false, ms, reason: timedOut ? `took longer than ${LIMIT_MS / 1000} s` : (String(stderr).trim().split('\n').pop() || err.message).slice(0, 300) });
    });
  });
}

async function run(which, extra) {
  // extra: a candidates file of replacements, measured and appended to the run's log
  const list = extra ? Object.entries(JSON.parse(readFileSync(extra, 'utf8'))).flatMap(([type, urls]) => urls.map((url) => ({ type, url })))
    : which === 'a' && !existsSync(`${DIR}/pages.json`)
    ? Object.entries(JSON.parse(readFileSync(`${DIR}/candidates.json`, 'utf8'))).flatMap(([type, urls]) => urls.map((url) => ({ type, url })))
    : JSON.parse(readFileSync(`${DIR}/pages.json`, 'utf8')).pages;
  const dir = `${DIR}/run-${which}`;
  mkdirSync(dir, { recursive: true });
  const log = extra && existsSync(`${dir}/log.json`) ? JSON.parse(readFileSync(`${dir}/log.json`, 'utf8')) : [];
  for (const p of list) {
    const r = await measure(p.url, `${dir}/${slug(p.url)}.json`);
    log.push({ ...p, ...r, at: new Date().toISOString() });
    console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${(r.ms / 1000).toFixed(0).padStart(4)} s  ${p.url}${r.ok ? '' : `  ${r.reason}`}`);
    writeFileSync(`${dir}/log.json`, JSON.stringify(log, null, 1));
  }
  const failed = log.filter((x) => !x.ok).length;
  console.log(`${log.length - failed} of ${log.length} measured, ${failed} failed`);
}

// ---------- statistics not in stats.mjs ----------

/** Cohen's kappa for two raters over nominal labels. */
export function cohenKappa(a, b) {
  const n = a.length;
  if (!n) return NaN;
  const cats = [...new Set([...a, ...b])];
  let agree = 0;
  for (let i = 0; i < n; i++) if (a[i] === b[i]) agree++;
  const po = agree / n;
  let pe = 0;
  for (const c of cats) pe += (a.filter((x) => x === c).length / n) * (b.filter((x) => x === c).length / n);
  return pe === 1 ? NaN : (po - pe) / (1 - pe);
}

/**
 * Intraclass correlation from an n subjects x k measurements matrix (Shrout and Fleiss 1979; McGraw and Wong 1996).
 * ICC(2,1): two-way random effects, absolute agreement, single measurement. ICC(1,1) and ICC(1,k): one-way random.
 */
export function icc(rows) {
  rows = rows.filter((r) => r.every(Number.isFinite));
  const n = rows.length, k = rows[0]?.length ?? 0;
  if (n < 2 || k < 2) return { icc21: NaN, icc11: NaN, icc1k: NaN, n };
  const grand = rows.flat().reduce((a, b) => a + b, 0) / (n * k);
  const rowMeans = rows.map((r) => r.reduce((a, b) => a + b, 0) / k);
  const colMeans = Array.from({ length: k }, (_, j) => rows.reduce((a, r) => a + r[j], 0) / n);
  let ssr = 0, ssc = 0, sst = 0;
  for (const m of rowMeans) ssr += k * (m - grand) ** 2;
  for (const m of colMeans) ssc += n * (m - grand) ** 2;
  for (const r of rows) for (const x of r) sst += (x - grand) ** 2;
  const sse = sst - ssr - ssc, ssw = sst - ssr;
  const msr = ssr / (n - 1), msc = ssc / (k - 1), mse = sse / ((n - 1) * (k - 1)), msw = ssw / (n * (k - 1));
  const icc21 = (msr - mse) / (msr + (k - 1) * mse + (k * (msc - mse)) / n);
  const icc11 = (msr - msw) / (msr + (k - 1) * msw);
  const icc1k = (msr - msw) / msr;
  return { icc21, icc11, icc1k, n };
}

// ---------- analysis ----------

const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
/** Every rule result in a report keyed by rule id and viewport. */
function rules(report) {
  const m = new Map();
  for (const h of report.heuristics) for (const r of h.rules) m.set(`${r.rule.id}@${r.rule.at ?? '-'}`, { status: r.status, value: typeof r.value === 'number' ? r.value : null, heuristic: h.id, evidence: r.evidence ?? [] });
  return m;
}

export function analyse(pages) {
  const pairs = [];
  for (const p of pages) {
    const fa = `${DIR}/run-a/${slug(p.url)}.json`, fb = `${DIR}/run-b/${slug(p.url)}.json`;
    if (existsSync(fa) && existsSync(fb)) pairs.push({ ...p, a: read(fa), b: read(fb) });
  }
  const out = { pages: pairs.length, rules: {}, heuristics: {}, overall: {} };
  // 1. Rule status, pooled over every page and rule.
  const sa = [], sb = [];
  const perRule = new Map();
  for (const p of pairs) {
    const ra = rules(p.a), rb = rules(p.b);
    for (const key of new Set([...ra.keys(), ...rb.keys()])) {
      const x = ra.get(key), y = rb.get(key);
      const s1 = x?.status ?? 'absent', s2 = y?.status ?? 'absent';
      const e = perRule.get(key) ?? { heuristic: (x ?? y).heuristic, a: [], b: [], va: [], vb: [], changed: [] };
      if (scored(s1, s2)) { sa.push(s1); sb.push(s2); e.a.push(s1); e.b.push(s2); }
      if (x?.value !== null && x?.value !== undefined && y?.value !== null && y?.value !== undefined) { e.va.push(x.value); e.vb.push(y.value); }
      if (s1 !== s2) e.changed.push({ url: p.url, type: p.type, a: s1, b: s2, va: x?.value ?? null, vb: y?.value ?? null, ea: (x?.evidence ?? []).slice(0, 2), eb: (y?.evidence ?? []).slice(0, 2) });
      perRule.set(key, e);
    }
  }
  const agree = sa.filter((s, i) => s === sb[i]).length;
  out.overall.statusAgreement = agree / sa.length;
  out.overall.statusKappa = cohenKappa(sa, sb);
  const cats = [...new Set([...sa, ...sb])];
  out.overall.statusAlphaNominal = krippendorffAlpha(sa.map((s, i) => [cats.indexOf(s), cats.indexOf(sb[i])]), 'nominal').alpha;
  out.overall.statusCounts = { a: Object.fromEntries(cats.map((c) => [c, sa.filter((x) => x === c).length])), b: Object.fromEntries(cats.map((c) => [c, sb.filter((x) => x === c).length])) };
  out.overall.comparisons = sa.length;
  // Only pages where both runs applied the rule: agreement on the verdict itself, not on whether it applied.
  const app = sa.map((s, i) => [s, sb[i]]).filter(([x, y]) => ['pass', 'warn', 'fail'].includes(x) && ['pass', 'warn', 'fail'].includes(y));
  out.overall.appliedComparisons = app.length;
  out.overall.appliedAgreement = app.filter(([x, y]) => x === y).length / app.length;
  out.overall.appliedKappa = cohenKappa(app.map((x) => x[0]), app.map((x) => x[1]));
  const ci = bootstrap(pairs.length, (idx) => {
    const A = [], B = [];
    for (const i of idx) { const ra = rules(pairs[i].a), rb = rules(pairs[i].b); for (const key of new Set([...ra.keys(), ...rb.keys()])) { const s1 = ra.get(key)?.status ?? 'absent', s2 = rb.get(key)?.status ?? 'absent'; if (scored(s1, s2)) { A.push(s1); B.push(s2); } } }
    return cohenKappa(A, B);
  }, { reps: 1000 });
  out.overall.statusKappaCI = [ci[0], ci[1]];
  out.overall.pagesWithAnyChange = pairs.filter((p) => { const ra = rules(p.a), rb = rules(p.b); return [...new Set([...ra.keys(), ...rb.keys()])].some((k) => ra.get(k)?.status !== rb.get(k)?.status); }).length;
  for (const [key, e] of perRule) {
    if (!e.a.length && e.va.length < 5) continue;
    const numeric = e.va.length >= 5;
    const iccR = numeric ? icc(e.va.map((v, i) => [v, e.vb[i]])) : null;
    out.rules[key] = {
      heuristic: e.heuristic, pages: e.a.length, changed: e.changed.length,
      agreement: e.a.length ? (e.a.length - e.changed.length) / e.a.length : null,
      kappa: e.a.length ? cohenKappa(e.a, e.b) : null,
      numericPages: e.va.length,
      icc21: iccR?.icc21 ?? null,
      spearman: numeric ? spearman(e.va, e.vb) : null,
      identicalValues: e.va.filter((v, i) => v === e.vb[i]).length,
      changes: e.changed,
    };
  }
  // 2. Heuristic scores.
  const hs = [...new Set(pairs.flatMap((p) => p.a.heuristics.map((h) => h.id)))];
  for (const h of hs) {
    const rows = pairs.map((p) => [p.a.heuristics.find((x) => x.id === h)?.score, p.b.heuristics.find((x) => x.id === h)?.score]).filter(([x, y]) => typeof x === 'number' && typeof y === 'number');
    const r = icc(rows);
    const nullFlip = pairs.filter((p) => (typeof p.a.heuristics.find((x) => x.id === h)?.score === 'number') !== (typeof p.b.heuristics.find((x) => x.id === h)?.score === 'number')).length;
    const ciH = rows.length >= 5 ? bootstrap(rows.length, (idx) => icc(idx.map((i) => rows[i])).icc21, { reps: 1000 }) : [NaN, NaN];
    out.heuristics[h] = { pages: rows.length, icc21: r.icc21, ci: [ciH[0], ciH[1]], spearman: rows.length >= 5 ? spearman(rows.map((x) => x[0]), rows.map((x) => x[1])) : NaN, mad: rows.reduce((t, [x, y]) => t + Math.abs(x - y), 0) / rows.length, maxDiff: Math.max(0, ...rows.map(([x, y]) => Math.abs(x - y))), identical: rows.filter(([x, y]) => x === y).length, scoredInOneRunOnly: nullFlip };
  }
  // 3. Pooled numeric values (each rule's values scaled to its own range first, so units do not dominate).
  return out;
}

export function markdown(r, meta) {
  const f = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '–' : x.toFixed(d));
  const volatile = Object.entries(r.rules).filter(([, x]) => x.changed > 0).sort((a, b) => b[1].changed - a[1].changed || a[0].localeCompare(b[0]));
  const numeric = Object.entries(r.rules).filter(([, x]) => x.icc21 !== null && Number.isFinite(x.icc21)).sort((a, b) => a[1].icc21 - b[1].icc21);
  return [
    `## Results`, '',
    `${r.pages} pages measured twice. ${meta}`, '',
    '### Rule status', '',
    '| Measure | Value |', '|---|---|',
    `| Rule results compared (scored rule x viewport x page; judged and report-only rules left out) | ${r.overall.comparisons} |`,
    `| Same status in both runs | ${f(r.overall.statusAgreement * 100, 1)}% |`,
    `| Cohen's kappa, status (pass, warn, fail, n/a, error) | ${f(r.overall.statusKappa, 3)} (95% CI ${f(r.overall.statusKappaCI[0], 3)} to ${f(r.overall.statusKappaCI[1], 3)}, bootstrap over pages) |`,
    `| Krippendorff's alpha, nominal | ${f(r.overall.statusAlphaNominal, 3)} |`,
    `| Results applied in both runs | ${r.overall.appliedComparisons} |`,
    `| Same verdict when applied in both (pass, warn, fail) | ${f(r.overall.appliedAgreement * 100, 1)}% (kappa ${f(r.overall.appliedKappa, 3)}) |`,
    `| Pages with at least one rule changing status | ${r.overall.pagesWithAnyChange} of ${r.pages} |`, '',
    '### Heuristic scores', '',
    'ICC(2,1): two-way random effects, absolute agreement, single measurement. Scores run 0 to 100. A heuristic with no applicable rule on a page has no score; pages scored in one run only are counted separately.', '',
    '| Heuristic | Pages | ICC(2,1) (95% CI) | Spearman | Mean abs. difference | Largest difference | Identical | Scored in one run only |', '|---|---|---|---|---|---|---|---|',
    ...Object.entries(r.heuristics).map(([h, x]) => `| ${h} | ${x.pages} | ${f(x.icc21, 3)} (${f(x.ci[0], 2)} to ${f(x.ci[1], 2)}) | ${f(x.spearman, 3)} | ${f(x.mad, 2)} | ${x.maxDiff} | ${x.identical} | ${x.scoredInOneRunOnly} |`), '',
    '### Measured values', '',
    `${numeric.length} rule-viewport pairs had a numeric value on at least 5 pages in both runs. Median ICC(2,1): ${f(numeric.map((x) => x[1].icc21).sort((a, b) => a - b)[Math.floor(numeric.length / 2)], 3)}. The ten lowest:`, '',
    '| Rule | Pages with a value | ICC(2,1) | Spearman | Identical values |', '|---|---|---|---|---|',
    ...numeric.slice(0, 10).map(([k, x]) => `| ${k} | ${x.numericPages} | ${f(x.icc21, 3)} | ${f(x.spearman, 3)} | ${x.identicalValues} |`), '',
    '### Rules that changed status', '',
    `${volatile.length} rule-viewport pairs changed status on at least one page.`, '',
    '| Rule | Pages changed | Of | Kappa |', '|---|---|---|---|',
    ...volatile.map(([k, x]) => `| ${k} | ${x.changed} | ${x.pages} | ${f(x.kappa, 2)} |`), '',
  ].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === 'run' && ['a', 'b'].includes(arg)) await run(arg, process.argv[4]);
  else if (cmd === 'analyse') {
    const { pages } = read(`${DIR}/pages.json`);
    const r = analyse(pages);
    writeFileSync(`${DIR}/results.json`, JSON.stringify(r, null, 1));
    const when = (w) => { try { const l = read(`${DIR}/run-${w}/log.json`).filter((x) => x.ok).map((x) => x.at).sort(); return [l[0], l.at(-1)]; } catch { return ['?', '?']; } };
    const [a0, a1] = when('a'), [b0, b1] = when('b');
    const md = markdown(r, `Run A ${a0} to ${a1}; run B ${b0} to ${b1}.`);
    writeFileSync(`${DIR}/results.md`, md);
    console.log(md);
  } else { console.error('Usage: node scripts/retest.mjs run a|b | analyse'); process.exit(1); }
}
