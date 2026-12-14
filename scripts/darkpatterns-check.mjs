// uxgauges' urgency/scarcity and confirmshaming text rules against the dark patterns labelled by Mathur et al.
// (CSCW 2019). The regexes are read from src/measure.ts at run time, so the check runs the tool's own rules.
// Pre-registered in .internal/validation-rules.md (section A).
//   node scripts/darkpatterns-check.mjs     (needs .internal/datasets/mathur/dark-patterns.csv)
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';

const src = readFileSync('src/measure.ts', 'utf8');
const literal = (name) => {
  const line = src.split('\n').find((l) => l.includes(`const ${name} = /`));
  if (!line) throw new Error(`no ${name} regex in src/measure.ts`);
  const start = line.indexOf('= /') + 3, end = line.lastIndexOf('/');
  return new RegExp(line.slice(start, end), line.slice(end + 1).replace(/[^a-z]/g, ''));
};
const scarcity = literal('scarcity'), shame = literal('shame');
const urgencyRule = (t) => scarcity.test(t);
const shameRule = (t) => t.length >= 15 && t.length <= 120 && shame.test(t); // the tool's length condition
const clean = (t) => t.replace(/\s+/g, ' ').trim();

function csv(t) { const rows = []; let row = [], f = '', q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; } if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c; } if (f || row.length) { row.push(f); rows.push(row); } const [h, ...b] = rows.filter((r) => r.length > 1); return b.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] ?? '']))); }
const wilson = (k, n) => { if (!n) return [NaN, NaN]; const z = 1.96, p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [(c - m) / d, (c + m) / d]; };
const norm = (s) => s.toLowerCase().replace(/[^a-z]/g, '');

const rows = csv(readFileSync('.internal/datasets/mathur/dark-patterns.csv', 'utf8'));
// Mapping fixed in the pre-registration by category and type names.
const toUrgency = (r) => ['scarcity', 'socialproof', 'urgency'].includes(norm(r['Pattern Category']));
const toShame = (r) => norm(r['Pattern Type']) === 'confirmshaming';
const countdown = (r) => /countdown/i.test(r['Pattern Type']);

const out = { regexFrom: 'src/measure.ts', categories: {}, types: {}, negatives: {} };
for (const r of rows) { const c = r['Pattern Category'], t = r['Pattern Type']; out.categories[c] = (out.categories[c] ?? 0) + 1; out.types[`${c} / ${t}`] = (out.types[`${c} / ${t}`] ?? 0) + 1; }

const byType = {};
for (const r of rows) {
  const t = clean(r['Pattern String']); if (!t) continue;
  const key = `${r['Pattern Category']} / ${r['Pattern Type']}`;
  const e = (byType[key] ??= { n: 0, urgency: 0, shame: 0, mappedTo: toShame(r) ? 'd.confirmshaming' : toUrgency(r) ? (countdown(r) ? 'd.urgency (countdown: not testable from text)' : 'd.urgency') : null, missed: [] });
  e.n++; const u = urgencyRule(t), s = shameRule(t); if (u) e.urgency++; if (s) e.shame++;
  const hit = e.mappedTo?.startsWith('d.confirmshaming') ? s : e.mappedTo === 'd.urgency' ? u : null;
  if (hit === false && e.missed.length < 8) e.missed.push(t.slice(0, 120));
}
for (const e of Object.values(byType)) { const k = e.mappedTo === 'd.confirmshaming' ? e.shame : e.mappedTo === 'd.urgency' ? e.urgency : null; if (k !== null) { e.recall = k / e.n; e.ci = wilson(k, e.n); } }
out.byType = byType;

const pooled = (rule, sel) => { const xs = rows.filter(sel).map((r) => clean(r['Pattern String'])).filter(Boolean); const k = xs.filter(rule).length; return { n: xs.length, k, recall: k / xs.length, ci: wilson(k, xs.length) }; };
out.recall = { urgency: pooled(urgencyRule, (r) => toUrgency(r) && !countdown(r)), confirmshaming: pooled(shameRule, toShame) };
// Negatives (a): texts of categories the rule is not mapped to.
const negA = (rule, sel) => { const xs = rows.filter((r) => !sel(r)).map((r) => clean(r['Pattern String'])).filter(Boolean); const hits = xs.filter(rule); return { n: xs.length, k: hits.length, rate: hits.length / xs.length, ci: wilson(hits.length, xs.length), hits: hits.slice(0, 10) }; };
out.negatives.otherCategories = { urgency: negA(urgencyRule, toUrgency), confirmshaming: negA(shameRule, toShame) };
// Negatives (b): every visible text in the Rico hierarchies of the UICrit screens.
const dir = '.internal/uicrit/rico/combined';
if (existsSync(dir)) {
  const texts = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const walk = (n) => { if (!n) return; if (typeof n.text === 'string' && n.text.trim() && n['visible-to-user'] !== false) texts.push(clean(n.text)); for (const c of n.children ?? []) walk(c); };
    walk(JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).activity?.root);
  }
  const fp = (rule) => { const hits = texts.filter(rule); return { n: texts.length, k: hits.length, rate: hits.length / texts.length, ci: wilson(hits.length, texts.length), hits: hits.slice(0, 20) }; };
  out.negatives.rico = { urgency: fp(urgencyRule), confirmshaming: fp(shameRule) };
}
writeFileSync('.internal/datasets/mathur/results.json', JSON.stringify(out, null, 1));

const f = (x, d = 3) => (x === null || x === undefined || Number.isNaN(x) ? '-' : x.toFixed(d));
console.log('categories:', JSON.stringify(out.categories));
console.log(`\nrecall, d.urgency (scarcity, social proof, limited-time; countdown left out): ${out.recall.urgency.k}/${out.recall.urgency.n} = ${f(out.recall.urgency.recall)} (${f(out.recall.urgency.ci[0])} to ${f(out.recall.urgency.ci[1])})`);
console.log(`recall, d.confirmshaming: ${out.recall.confirmshaming.k}/${out.recall.confirmshaming.n} = ${f(out.recall.confirmshaming.recall)} (${f(out.recall.confirmshaming.ci[0])} to ${f(out.recall.confirmshaming.ci[1])})`);
console.log('\nby type (mapped ones):');
for (const [k, e] of Object.entries(byType).filter(([, e]) => e.mappedTo)) console.log(`  ${k} -> ${e.mappedTo}: ${e.n} texts, recall ${f(e.recall)} (${f(e.ci?.[0])} to ${f(e.ci?.[1])})`);
for (const [name, x] of Object.entries(out.negatives.otherCategories)) console.log(`\nfalse positives on other dark-pattern categories, ${name}: ${x.k}/${x.n} = ${f(x.rate)}; ${JSON.stringify(x.hits.slice(0, 5))}`);
if (out.negatives.rico) for (const [name, x] of Object.entries(out.negatives.rico)) console.log(`false positives on Rico UI text, ${name}: ${x.k}/${x.n} = ${f(x.rate, 4)} (${f(x.ci[0], 4)} to ${f(x.ci[1], 4)}); ${JSON.stringify(x.hits.slice(0, 10))}`);

// Added after the first run (recorded under "Sapmalar"): the same string appears on many sites, so recall is also
// given over distinct strings.
const distinct = (rule, sel) => { const xs = [...new Set(rows.filter(sel).map((r) => clean(r['Pattern String'])).filter(Boolean))]; const k = xs.filter(rule).length; return { n: xs.length, k, recall: k / xs.length, ci: wilson(k, xs.length) }; };
const du = distinct(urgencyRule, (r) => toUrgency(r) && !countdown(r)), ds = distinct(shameRule, toShame);
console.log(`\ndistinct strings: d.urgency ${du.k}/${du.n} = ${f(du.recall)} (${f(du.ci[0])} to ${f(du.ci[1])}); d.confirmshaming ${ds.k}/${ds.n} = ${f(ds.recall)} (${f(ds.ci[0])} to ${f(ds.ci[1])})`);
