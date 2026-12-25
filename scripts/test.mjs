// Unit checks for scoring and pixel metrics, then fixture pages with known faults through the real browser path.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { krippendorffAlpha, spearman, matchProblems, spearmanBrown, disattenuate, ppiMean, zFor } from './stats.mjs';
import { analyse, markdown } from './agreement.mjs';
import { runProbes, audit, RULES, scoreRule, judge, judgedRules, buildReport, toMarkdown, toHtml, findings } from '../dist/index.mjs';

let failed = 0;
const check = (name, fn) => { try { fn(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); } };

// scoring
const rule = { id: 't', heuristic: 'H1', title: '', measures: '', unit: 'share', good: 0.1, bad: 0.5, basis: 'standard', source: '', at: 'desktop' };
const m = (v) => ({ at: 'desktop', values: { t: v === null ? null : { value: v, evidence: [] } }, errors: {} });
check('score: at good passes', () => assert.equal(scoreRule(rule, m(0.1)).status, 'pass'));
check('score: at bad fails', () => assert.equal(scoreRule(rule, m(0.5)).score, 0));
check('score: halfway warns', () => { const r = scoreRule(rule, m(0.3)); assert.equal(r.status, 'warn'); assert.equal(Math.round(r.score * 100), 50); });
check('score: null is n/a', () => assert.equal(scoreRule(rule, m(null)).status, 'n/a'));
check('catalogue: unique ids', () => assert.equal(new Set(RULES.map((r) => r.id)).size, RULES.length));
check('catalogue: every rule has a source', () => assert.ok(RULES.every((r) => r.source.length > 10)));

// agreement statistics against Krippendorff (2011)'s worked example: nominal .743, ordinal .815, interval .849
{
  const A = [1, 2, 3, 3, 2, 1, 4, 1, 2, null, null, null], B = [1, 2, 3, 3, 2, 2, 4, 1, 2, 5, null, 3], C = [null, 3, 3, 3, 2, 3, 4, 2, 2, 5, 1, null], D = [1, 2, 3, 3, 2, 4, 4, 1, 2, 5, 1, null];
  const units = A.map((_, i) => [A[i], B[i], C[i], D[i]]);
  for (const [m, want] of [['nominal', 0.743], ['ordinal', 0.815], ['interval', 0.849]]) check(`alpha ${m} = ${want}`, () => assert.equal(Number(krippendorffAlpha(units, m).alpha.toFixed(3)), want));
  check('spearman of a perfect order is 1', () => assert.equal(spearman([1, 2, 3], [10, 20, 30]), 1));
  check('problem matching is one-to-one', () => assert.equal(matchProblems([1, 1], [1], (a, b) => a === b).tp, 1));
}

// the study analysis end to end on made-up data: raters who agree, a tool rule that tracks them
{
  const ids = Array.from({ length: 40 }, (_, i) => `p${i}`);
  const bad = (i) => i % 3 === 0;
  const rater = (name, noise) => ({ rater: name, experience: 5, pages: Object.fromEntries(ids.map((id, i) => [id, {
    ratings: { H4: (bad(i) ? 2 : 6) + (noise === 2 && i % 5 === 0 ? 1 : 0) },
    problems: bad(i) ? [{ image: 'desktop', x: 100 + noise * 10, y: 200, heuristic: 'H4', severity: 3, note: '' }] : [],
  }])) });
  const raters = [rater('a', 0), rater('b', 1), rater('c', 2)];
  const reports = Object.fromEntries(ids.map((id, i) => [id, { heuristics: [{ id: 'H4', score: bad(i) ? 40 : 90, rules: [{ rule: { id: 'h4.x', heuristic: 'H4' }, status: bad(i) ? 'fail' : 'pass' }] }] }]));
  const metas = Object.fromEntries(ids.map((id, i) => [id, { url: `https://site${i}.example/` }]));
  const r = analyse(raters, reports, metas);
  check('study: agreeing raters give a high alpha', () => assert.ok(r.heuristics.H4.alpha > 0.8, String(r.heuristics.H4.alpha)));
  check('study: nearby marks match between raters', () => assert.ok(r.raterProblems.meanF1 > 0.99, String(r.raterProblems.meanF1)));
  check('study: a rule that tracks the experts has full precision', () => { const t = r.rules['h4.x']; assert.equal(t.tune.precision ?? t.test.precision, 1); });
  check('study: the held-out split is about 30% of sites', () => { const n = r.rules['h4.x'].test.pages; assert.ok(n >= 6 && n <= 20, String(n)); });
  check('study: results render as Markdown', () => assert.ok(/Krippendorff/.test(markdown(r))));
}

// ceilings and prediction-powered inference
check('stats: Spearman-Brown, two raters at .5 make .667', () => assert.ok(Math.abs(spearmanBrown(0.5, 2) - 2 / 3) < 1e-12));
check('stats: disattenuation, .4 against a panel at .64 is .5', () => assert.ok(Math.abs(disattenuate(0.4, 1, 0.64) - 0.5) < 1e-12));
check('stats: z for 95% is 1.95996', () => assert.ok(Math.abs(zFor(0.95) - 1.959963985) < 1e-6));
check('stats: PPI corrects a tool that under-flags', () => { const p = ppiMean([1, 1, 0, 0], [1, 0], [1, 1]); assert.equal(p.estimate, 1); assert.equal(p.classical.estimate, 1); });
check('stats: PPI interval is narrower than labels alone when the tool is good', () => {
  let s = 7; const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const truth = (n) => Array.from({ length: n }, () => (rnd() < 0.3 ? 1 : 0));
  const yL = truth(150), predL = yL.map((y) => (rnd() < 0.9 ? y : 1 - y)), predU = truth(3000).map((y) => (rnd() < 0.9 ? y : 1 - y));
  const p = ppiMean(predU, predL, yL);
  assert.ok(p.ci[1] - p.ci[0] < p.classical.ci[1] - p.classical.ci[0], JSON.stringify(p));
});
// judged rules, with a stand-in client: aggregation, agreement, cannot-tell, a failed run, and the report
{
  let call = 0;
  const ids = judgedRules().map((r) => r.id);
  const fake = { messages: { parse: async () => {
    const n = call++;
    if (n === 4) throw new Error('rate limited');
    return { stop_reason: 'end_turn', parsed_output: { items: ids.map((id) => ({ id, evidence: 'the header', reason: 'Because.',
      verdict: id === 'h2.wording' ? 'yes' : id === 'h8.relevance' ? (n % 2 ? 'yes' : 'no') : id === 'h9.error-fix' ? 'cannot tell' : 'no' })) } };
  } } };
  const digest = { title: 'T', lang: 'en', headings: [], navigation: [], buttons: [], fields: [], firstScreen: '' };
  const j = await judge(digest, new Uint8Array([1]), [], { client: fake, runs: 5 });
  check('judge: unanimous yes', () => { assert.equal(j.values['h2.wording'].value, 1); assert.equal(j.values['h2.wording'].agreement, 1); });
  check('judge: a 2-2 split is unstable', () => assert.equal(scoreRule(RULES.find((r) => r.id === 'h8.relevance'), { at: 'desktop', values: j.values, errors: {} }).status, 'unstable'));
  check('judge: cannot tell is not applicable', () => assert.equal(j.values['h9.error-fix'], null));
  check('judge: the failed run is reported', () => assert.ok(/1 run failed \(rate limited\)/.test(j.notes[0]), j.notes[0]));
  const rep = buildReport([{ at: 'desktop', url: 'u', title: 't', width: 1440, height: 900, elements: 1, ms: 1, values: j.values, errors: {}, notes: j.notes }]);
  const h2 = rep.heuristics.find((h) => h.id === 'H2');
  check('judge: judged answers do not change the score', () => assert.equal(h2.score, null));
  check('judge: Markdown labels judged answers', () => { const md = toMarkdown(rep); assert.ok(/JUDGED YES\*\* Wording/.test(md) && /UNSTABLE\*\* Only content/.test(md), md.slice(0, 300)); });
}

// robustness audit: a stand-in judge whose wording answer flips when reworded, whose conventions answer flips with the
// second model, and whose padded runs never change anything
{
  const ids = judgedRules().map((r) => r.id);
  const asked = [];
  const fake = { messages: { parse: async (req) => {
    const text = req.messages[0].content[1].text;
    asked.push({ model: req.model, padded: /unrelated to the page/.test(text), reworded: /Would the intended visitor understand/.test(text) });
    const reworded = /Would the intended visitor understand/.test(text), second = req.model !== 'claude-opus-5-5';
    return { stop_reason: 'end_turn', parsed_output: { items: ids.map((id) => ({ id, evidence: 'e', reason: 'r.',
      verdict: id === 'h2.wording' ? (reworded ? 'no' : 'yes') : id === 'h4.conventions' ? (second ? 'no' : 'yes') : 'yes' })) } };
  } } };
  const digest = { title: 'T', lang: 'en', headings: [], navigation: [], buttons: [], fields: [], firstScreen: '' };
  const j = await judge(digest, new Uint8Array([1]), [], { client: fake, runs: 5, audit: true });
  const st = (id) => scoreRule(RULES.find((r) => r.id === id), { at: 'desktop', values: j.values, errors: {} }).status;
  check('audit: 5 main runs and 4 checks of 3 runs each', () => { assert.equal(asked.length, 17); assert.equal(asked.filter((a) => a.padded).length, 3); assert.equal(asked.filter((a) => a.model === 'claude-sonnet-5-5').length, 3); });
  check('audit: an answer that flips when reworded is unstable', () => { assert.equal(j.values['h2.wording'].robust, false); assert.equal(st('h2.wording'), 'unstable'); assert.ok(/reworded \(1\) → no/.test(j.values['h2.wording'].evidence.join(' ')), j.values['h2.wording'].evidence.join(' | ')); });
  check('audit: an answer that flips with the second model is unstable', () => assert.equal(st('h4.conventions'), 'unstable'));
  check('audit: an answer that holds everywhere stays a judgement', () => { assert.equal(j.values['h8.relevance'].robust, true); assert.equal(st('h8.relevance'), 'pass'); });
  check('audit: the note says what the audit did', () => assert.ok(/Robustness audit/.test(j.notes.join(' '))));
}

// judged heuristic ratings: the median of the runs, unstable when runs are more than a point apart
{
  let n = 0;
  const ids = judgedRules().map((r) => r.id);
  const fake = { messages: { parse: async () => { const k = n++; return { stop_reason: 'end_turn', parsed_output: {
    items: ids.map((id) => ({ id, verdict: 'yes', evidence: 'e', reason: 'r.' })),
    ratings: [{ heuristic: 'H1', score: 3, reason: 'Clear status.' }, { heuristic: 'H6', score: [1, 4, 2, 3, 4][k], reason: 'Mixed.' }, { heuristic: 'H9', score: null, reason: 'No errors seen.' }] } }; } } };
  const digest = { title: 'T', lang: 'en', headings: [], navigation: [], buttons: [], fields: [], firstScreen: '' };
  const j = await judge(digest, new Uint8Array([1]), [], { client: fake, runs: 5 });
  check('rating: agreeing runs give a stable median', () => assert.deepEqual([j.ratings.H1.median, j.ratings.H1.stable], [3, true]));
  check('rating: runs from 1 to 4 are unstable, median 3', () => assert.deepEqual([j.ratings.H6.median, j.ratings.H6.stable, j.ratings.H6.spread], [3, false, 3]));
  check('rating: a heuristic no run could rate is left out', () => assert.equal(j.ratings.H9, undefined));
  const rep = buildReport([{ at: 'desktop', url: 'u', title: 't', width: 1440, height: 900, elements: 1, ms: 1, values: j.values, errors: {}, notes: j.notes, ratings: j.ratings }]);
  check('rating: shown in its own column and never in the score', () => { const md = toMarkdown(rep); assert.ok(/Judged rating \(0-4\)/.test(md) && /3 \(unstable\)/.test(md), md.slice(0, 600)); assert.equal(rep.heuristics.find((h) => h.id === 'H1').score, null); });
}

// source scan: rules read from markup and styles, with file and line
{
  const { scanFiles, scanSarif } = await import('../dist/index.mjs');
  const r = scanFiles(['scripts/fixtures/src']);
  const ids = (file) => r.findings.filter((f) => f.file.endsWith(file)).map((f) => f.rule).sort();
  check('scan: the bad component', () => assert.deepEqual(ids('Bad.tsx'), ['h3.autoplay-sound', 'h3.new-window', 'h5.autocomplete', 'h5.input-types', 'h6.link-purpose', 'h7.pointer-only', 'h7.tab-order'].sort()));
  check('scan: the bad stylesheet', () => assert.deepEqual(ids('bad.css'), ['h1.focus-visible', 'l.justified', 'l.line-height'].sort()));
  check('scan: the good component has no findings', () => assert.deepEqual(ids('Good.tsx'), []));
  check('scan: a style rule is reported on its own line', () => assert.equal(r.findings.find((x) => x.rule === 'l.line-height').line, 2));
  check('scan: findings carry lines and SARIF regions', () => { const f = r.findings.find((x) => x.rule === 'h7.tab-order'); assert.equal(f.line, 8); assert.equal(scanSarif(r).runs[0].results.find((x) => x.ruleId === 'h7.tab-order').locations[0].physicalLocation.region.startLine, 8); });
}

// robots.txt reading for the agent checks (RFC 9309)
{
  const { robotsDisallows: rd } = await import('../dist/index.mjs');
  const txt = 'User-agent: *\nDisallow: /private\nAllow: /private/open\n\nUser-agent: GPTBot\nUser-agent: CCBot\nDisallow: /\n\nUser-agent: ClaudeBot\nDisallow: /*.pdf$\n';
  check('robots: a named group wins over *', () => { assert.equal(rd(txt, 'GPTBot', '/'), true); assert.equal(rd(txt, 'CCBot', '/a'), true); assert.equal(rd(txt, 'PerplexityBot', '/'), false); });
  check('robots: the longest rule wins, allow wins a tie', () => { assert.equal(rd(txt, 'Claude-User', '/private/x'), true); assert.equal(rd(txt, 'Claude-User', '/private/open/x'), false); });
  check('robots: wildcards and end anchors', () => { assert.equal(rd(txt, 'ClaudeBot', '/doc.pdf'), true); assert.equal(rd(txt, 'ClaudeBot', '/doc.pdf?x'), false); assert.equal(rd(txt, 'ClaudeBot', '/private'), false); });
  const t2 = 'User-agent: GPTBot\nDisallow: /a\n\nSitemap: https://x/s.xml\n\nUser-agent: GPTBot\nDisallow: /b\n\nUser-agent: *\nUser-agent: CCBot\nSitemap: https://x/t.xml\nDisallow: /search?q=\nDisallow: /pay$ment\n\nUser-agent: ClaudeBot\nDisallow:\n';
  check('robots: every group naming the agent applies', () => { assert.equal(rd(t2, 'GPTBot', '/a'), true); assert.equal(rd(t2, 'GPTBot', '/b'), true); assert.equal(rd(t2, 'GPTBot', '/c'), false); });
  check('robots: a Sitemap line between user-agent lines keeps the group', () => assert.equal(rd(t2, 'CCBot', '/search?q=x'), true));
  check('robots: the query counts, a $ inside a pattern is literal, an empty Disallow allows', () => { assert.equal(rd(t2, 'PerplexityBot', '/search?q=x'), true); assert.equal(rd(t2, 'PerplexityBot', '/search'), false); assert.equal(rd(t2, 'PerplexityBot', '/pay$ment'), true); assert.equal(rd(t2, 'PerplexityBot', '/payment'), false); assert.equal(rd(t2, 'ClaudeBot', '/anything'), false); });
  // Site files: not found and could not be read are told apart; a robots.txt sent as text/html is still read.
  const { siteFiles: sf } = await import('../dist/robots.mjs');
  const files = createServer((req, res) => {
    const host = req.headers.host ?? '';
    if (req.url === '/llms.txt') { res.statusCode = host.startsWith('127.') ? 403 : 404; res.end('no'); return; }
    if (req.url === '/robots.txt') { res.setHeader('content-type', 'text/html'); res.end('User-agent: ClaudeBot\nDisallow: /\n'); return; }
    res.end('');
  }).listen(0);
  const port = files.address().port;
  const viaIp = await sf(`http://127.0.0.1:${port}/page`), viaName = await sf(`http://localhost:${port}/page`);
  files.close();
  check('site files: a 403 is "could not be read", an error, not "not found"', () => { assert.ok(/could not be read \(HTTP 403\)/.test(viaIp.errors['a.llms-txt'] ?? ''), JSON.stringify(viaIp)); assert.equal(viaIp.values['a.llms-txt'], undefined); });
  check('site files: a 404 is "not found"', () => { assert.equal(viaName.values['a.llms-txt'].value, 0); assert.ok(/not found/.test(viaName.values['a.llms-txt'].evidence[0])); });
  check('site files: a robots.txt sent as text/html is read', () => { assert.equal(viaIp.values['a.robots-agents'].value, 1, JSON.stringify(viaIp.values['a.robots-agents'])); assert.ok(/ClaudeBot/.test(viaIp.values['a.robots-agents'].evidence[0])); });
}

// fixtures through Chrome
const fixesMod = await import('../dist/index.mjs');
const hung = [];
const server = createServer((req, res) => {
  const name = req.url.split('?')[0].replace(/^\/fixtures\//, '');
  if (name === 'walled') { res.statusCode = 403; res.end(); return; } // an empty 403: Chrome shows its own error page
  if (name === 'hang.png') { hung.push(res); return; } // never answered: the page's load event never fires
  try { res.setHeader('content-type', name.endsWith('.txt') ? 'text/plain' : 'text/html'); if (name.startsWith('review')) res.setHeader('content-security-policy', "connect-src 'self'; default-src 'self' 'unsafe-inline' data:"); res.end(readFileSync(`scripts/fixtures/${name}`)); } catch { res.statusCode = 404; res.end('<!doctype html><title>Not found</title><p>Not found</p>'); }
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}/fixtures/`;
const byId = (rep) => Object.fromEntries(rep.heuristics.flatMap((h) => h.rules).map((r) => [r.rule.id, r]));
try {
  const [bad, good] = await Promise.all([audit(base + 'bad.html', { settle: 300 }), audit(base + 'good.html', { settle: 300 })]);
  const b = byId(bad), g = byId(good);
  const expectBad = ['h1.page-title:warn', 'h2.raw-values:fail', 'h2.lang:fail', 'h2.sentence-length', 'h3.new-window', 'h4.headings', 'h4.logo-home:fail', 'h4.link-distinct', 'h4.same-name:fail', 'h5.input-types:fail', 'h5.autocomplete:fail', 'h5.required-marked:fail', 'h5.target-size', 'h6.unlabelled-fields:fail', 'h6.link-purpose:fail', 'h6.nav-visible:fail', 'h7.zoom:fail', 'h7.pointer-only', 'h8.motion', 'l.contrast', 'h10.help:fail'];
  for (const e of expectBad) {
    const [id, want] = e.split(':');
    check(`bad page: ${id} ${want ?? 'not pass'}`, () => { const r = b[id]; assert.ok(r, 'missing'); assert.ok(want ? r.status === want : ['warn', 'fail'].includes(r.status), `${r.status} ${r.value} ${r.error ?? ''} ${r.evidence.join(' | ')}`); });
  }
  for (const id of ['h1.page-title', 'h1.current-location', 'h2.lang', 'h3.new-window', 'h4.logo-home', 'h4.headings', 'h5.input-types', 'h5.autocomplete', 'h5.required-marked', 'h6.unlabelled-fields', 'h7.bypass', 'h7.zoom', 'l.contrast', 'h10.help']) {
    check(`good page: ${id} passes`, () => { const r = g[id]; assert.ok(r, 'missing'); assert.equal(r.status, 'pass', `${r.status} ${r.value} ${r.error ?? ''} ${r.evidence.join(' | ')}`); });
  }
  check('every scored rule has a fix', () => { const { FIXES } = fixesMod; const missing = RULES.filter((r) => (r.kind ?? 'scored') === 'scored' && r.good !== r.bad && !FIXES[r.rule ? r.rule.id : r.id]).map((r) => r.id); assert.deepEqual(missing, []); });
  check('a failing rule shows its fix in Markdown', () => assert.ok(/Fix: Set <html lang/.test(toMarkdown(bad))));
  check('no rule errors on either page', () => { const errs = [...Object.values(b), ...Object.values(g)].filter((r) => r.status === 'error'); assert.equal(errs.length, 0, errs.map((r) => `${r.rule.id}: ${r.error}`).join('; ')); });
  {
    const f = byId(await audit(base + 'formats.html', { settle: 300, mobile: false, probes: false }));
    const sh = (id) => `${f[id].status} ${f[id].value} ${f[id].error ?? ''} | ${f[id].evidence.join(' | ')}`;
    check('formats: a Turkish page with point decimals and a month/day date fails', () => { assert.equal(f['h2.formats'].status, 'fail', sh('h2.formats')); assert.equal(f['h2.formats'].n, 5, sh('h2.formats')); assert.ok(Math.abs(f['h2.formats'].value - 3 / 5) < 1e-9, sh('h2.formats')); });
    check('formats: the English passage and the code are left out', () => assert.ok(!/\$1,299/.test(sh('h2.formats')) && !/version/.test(sh('h2.formats')), sh('h2.formats')));
    check('constraints: a text quantity and a text birth date fail, a picker passes', () => { assert.equal(f['h5.constraints'].n, 3, sh('h5.constraints')); assert.ok(Math.abs(f['h5.constraints'].value - 2 / 3) < 1e-9, sh('h5.constraints')); });
    check('good page: formats and constraints pass', () => { assert.equal(g['h2.formats'].status, 'pass', `${g['h2.formats'].status} ${g['h2.formats'].evidence}`); assert.equal(g['h5.constraints'].status, 'pass', `${g['h5.constraints'].status} ${g['h5.constraints'].evidence}`); });
  }
  {
    const n = byId(await audit(base + 'nav-home.html', { settle: 200, mobile: false, probes: false }));
    const sh = `${n['h4.across-pages'].status} ${n['h4.across-pages'].value} ${n['h4.across-pages'].error ?? ''} | ${n['h4.across-pages'].evidence.join(' | ')}`;
    check('across pages: one of three linked pages keeps the navigation', () => { assert.equal(n['h4.across-pages'].n, 3, sh); assert.ok(Math.abs(n['h4.across-pages'].value - 1 / 3) < 1e-9, sh); });
    check('across pages: the reordered and the stripped navigation are named', () => assert.ok(/nav-b.*order changes/.test(sh) && /nav-c.*only 1 of the 4/.test(sh), sh));
  }
  {
    const rd = byId(await audit(base + 'read-tr.html', { settle: 200, mobile: false, probes: false, pages: false }));
    const sh = `${rd['h2.readability'].status} ${rd['h2.readability'].value} | ${rd['h2.readability'].evidence.join(' | ')}`;
    check('readability: short Turkish sentences read as easy on Ateşman', () => { assert.equal(rd['h2.readability'].status, 'info', sh); assert.ok(rd['h2.readability'].value >= 70, sh); assert.ok(/Bezirci-Yılmaz/.test(sh), sh); });
    check('readability: the English good page is too short to rate', () => assert.equal(g['h2.readability'].status, 'n/a', `${g['h2.readability'].status}`));
  }
  {
    const lb = byId(await audit(base + 'labels.html', { settle: 200, mobile: false, probes: false, pages: false }));
    const sh = `${lb['h6.label-proximity'].status} ${lb['h6.label-proximity'].value} | ${lb['h6.label-proximity'].evidence.join(' | ')}`;
    check('label proximity: the Street label sits on the city field', () => { assert.equal(lb['h6.label-proximity'].n, 3, sh); assert.ok(Math.abs(lb['h6.label-proximity'].value - 1 / 3) < 1e-9, sh); assert.ok(/Street/.test(sh), sh); });
    check('label proximity: the good form passes', () => assert.equal(g['h6.label-proximity'].status, 'pass', `${g['h6.label-proximity'].status} ${g['h6.label-proximity'].evidence}`));
  }
  // continuous integration on the bad page's report
  {
    const ci = await import('../dist/index.mjs');
    const today = new Date('2026-12-05');
    const out = ci.applyIgnores(bad, [{ rule: 'h2.lang', reason: 'set by the CMS' }, { rule: 'h1.focus-visible', reason: 'old' }, { rule: 'h9.nope', reason: 'typo' }, { rule: 'h6.link-purpose', reason: 'campaign', until: '2026-01-01' }], today);
    check('ci: an ignore matches a failing rule', () => assert.deepEqual(out.ignored.map((i) => i.entry.rule), ['h2.lang']));
    check('ci: stale, unknown and expired ignores are reported', () => { assert.deepEqual(out.stale.map((e) => e.rule), ['h1.focus-visible']); assert.deepEqual(out.unknown.map((e) => e.rule), ['h9.nope']); assert.deepEqual(out.expired.map((e) => e.rule), ['h6.link-purpose']); });
    const g1 = ci.gate(bad, { failOn: 'fail' }, out.ignored);
    check('ci: the gate fails on failing rules but not on the ignored one', () => { assert.equal(g1.ok, false); assert.ok(g1.reasons.some((r) => r.startsWith('h2.raw-values'))); assert.ok(!g1.reasons.some((r) => r.startsWith('h2.lang'))); });
    check('ci: fail-on none with fail-under 0 passes', () => assert.equal(ci.gate(bad, { failOn: 'none', failUnder: 0 }).ok, true));
    check('ci: fail-under names the low heuristics', () => { const g = ci.gate(bad, { failOn: 'none', failUnder: 101 }); assert.equal(g.ok, false); assert.ok(g.reasons.every((r) => /under 101/.test(r))); });
    check('ci: an identical report has no changes and passes fail-on new', () => { assert.equal(ci.diff(bad, bad).changes.length, 0); assert.equal(ci.gate(bad, { failOn: 'new' }, [], bad).ok, true); });
    const better = structuredClone(bad);
    const fixed = better.heuristics.flatMap((h) => h.rules).find((r) => r.rule.id === 'h2.raw-values');
    Object.assign(fixed, { status: 'pass', value: 0, score: 1 });
    check('ci: a fixed rule shows as better, and the old report against the new one as worse', () => { assert.ok(ci.diff(bad, better).changes.some((c) => c.rule === 'h2.raw-values' && !c.worse)); const g = ci.gate(bad, { failOn: 'new' }, [], better); assert.equal(g.ok, false); assert.ok(/h2.raw-values is worse/.test(g.reasons.join(' ')), g.reasons.join(' | ')); });
    const sarif = ci.toSarif(bad, out.ignored);
    const flaggedCount = bad.heuristics.flatMap((h) => h.rules).filter((r) => (r.rule.kind ?? 'scored') === 'scored' && r.rule.good !== r.rule.bad && ['fail', 'warn'].includes(r.status)).length;
    check('ci: SARIF has a result per failing or warning rule, the ignored one suppressed', () => { assert.equal(sarif.version, '2.1.0'); assert.equal(sarif.runs[0].results.length, flaggedCount); assert.equal(sarif.runs[0].results.find((r) => r.ruleId === 'h2.lang').suppressions[0].justification, 'set by the CMS'); });
    check('ci: GitHub annotations escape newlines and skip ignored rules', () => { const a = ci.githubAnnotations(bad, out.ignored); assert.ok(a.length && a.every((l) => /^::(error|warning) title=/.test(l) && !l.includes('\n'))); assert.ok(!a.some((l) => l.includes('[h2.lang]'))); });
    // repeated runs: the median decides, one odd load does not
    const runsOf = [0.0, 0.0, 1].map((v) => { const c = structuredClone(bad); Object.assign(c.heuristics.flatMap((h) => h.rules).find((r) => r.rule.id === 'h2.raw-values'), { value: v, score: v ? 0 : 1, status: v ? 'fail' : 'pass' }); return c; });
    const med = ci.medianReport(runsOf);
    const mr = med.heuristics.flatMap((h) => h.rules).find((r) => r.rule.id === 'h2.raw-values');
    check('repeat: two clean loads outvote one odd load', () => { assert.equal(mr.status, 'pass'); assert.equal(mr.value, 0); assert.ok(/median of 3 runs/.test(mr.evidence[0]), mr.evidence[0]); });
    check('repeat: identical runs say so', () => { const same = ci.medianReport([bad, bad]).heuristics.flatMap((h) => h.rules).find((r) => r.rule.id === 'h2.lang'); assert.ok(/the same in all 2 runs/.test(same.evidence[0]), same.evidence[0]); });
    // fix plan: failing rules as ordered tasks, standards first
    const plan = ci.fixPlan(bad);
    check('plan: one task per failing or warning rule, each with a fix', () => { assert.equal(plan.tasks.length, flaggedCount); assert.ok(plan.tasks.every((x) => x.fix)); });
    check('plan: standards come first', () => { const order = { standard: 0, research: 1, guideline: 2, reference: 3, provisional: 4 }; assert.ok(plan.tasks.every((x, i) => i === 0 || order[plan.tasks[i - 1].basis] <= order[x.basis])); });
    // MCP over stdio: initialize, list tools, call the catalogue and a fix plan
    {
      const { spawn } = await import('node:child_process');
      const child = spawn('node', ['dist/cli.mjs', 'mcp'], { stdio: ['pipe', 'pipe', 'ignore'] });
      const replies = new Map();
      let buf = '';
      child.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); if (line.trim()) { const m = JSON.parse(line); replies.set(m.id, m); } } });
      const ask = (id, method, params) => new Promise((res) => { child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); const t0 = Date.now(); const poll = () => (replies.has(id) ? res(replies.get(id)) : Date.now() - t0 > 90000 ? res(null) : setTimeout(poll, 50)); poll(); });
      const init0 = await ask(1, 'initialize', { protocolVersion: '2025-06-18' });
      const list = await ask(2, 'tools/list', {});
      const rules = await ask(3, 'tools/call', { name: 'ux_rules', arguments: { heuristic: 'L' } });
      const fp = await ask(4, 'tools/call', { name: 'ux_fix_plan', arguments: { url: base + 'bad.html', format: 'json' } });
      child.stdin.end();
      check('mcp: initializes and lists four tools', () => { assert.equal(init0.result.serverInfo.name, 'uxgauges'); assert.deepEqual(list.result.tools.map((x) => x.name), ['ux_audit', 'ux_check', 'ux_fix_plan', 'ux_rules']); });
      check('mcp: the catalogue for legibility', () => assert.ok(/l\.contrast/.test(rules.result.content[0].text) && !/h1\./.test(rules.result.content[0].text)));
      check('mcp: a fix plan for the bad page', () => { const p = JSON.parse(fp.result.content[0].text); assert.ok(p.tasks.length > 5 && p.tasks[0].fix); });
    }
    // lenses: the same results through ISO 9241-110, Shneiderman and Norman
    check('lens: every rule a lens names exists in the catalogue', () => { const ids = new Set(RULES.map((r) => r.id)); for (const l of ci.LENSES) for (const p of l.principles) for (const id of p.rules) assert.ok(ids.has(id), `${l.id}: ${id}`); });
    check('lens: COGA has its eight objectives and reads the clutter and wording rules', () => { const r = ci.applyLens(bad, 'coga'); assert.equal(r.principles.length, 8); assert.ok(r.principles.find((p) => p.name === 'Help users focus').rules.length > 0); assert.ok(/W3C COGA/.test(ci.lensMarkdown(r))); });
    check('lens: ISO 9241-110 has its seven principles, each with a score or coverage', () => { const r = ci.applyLens(bad, 'iso9241-110'); assert.equal(r.principles.length, 7); assert.ok(r.principles.some((p) => p.score !== null && p.score < 100)); assert.ok(/Use error robustness/.test(ci.lensMarkdown(r))); });
    const run = promisify(execFile);
    const sarifFile = `${process.env.TMPDIR || '/tmp'}/lbx-test.sarif`;
    const res = await run('node', ['dist/cli.mjs', base + 'bad.html', '--desktop-only', '--no-probes', '--no-pages', '--fail-on', 'fail', '--sarif', sarifFile, '--out', '/dev/null']).then(() => ({ code: 0 }), (e) => ({ code: e.code, stderr: e.stderr }));
    check('ci: the CLI exits 2 when the gate fails and writes SARIF', () => { assert.equal(res.code, 2, res.stderr); assert.ok(JSON.parse(readFileSync(sarifFile, 'utf8')).runs[0].results.length > 0); });
    const plain = await run('node', ['dist/cli.mjs', base + 'bad.html', '--desktop-only', '--no-probes', '--no-pages', '--out', '/dev/null']).then(() => 0, (e) => e.code);
    check('ci: a plain run never fails on findings', () => assert.equal(plain, 0));
  }
  {
    const ty = byId(await audit(base + 'type.html', { settle: 200, probes: false, pages: false }));
    const sh = (id) => `${ty[id].status} ${ty[id].value} | ${ty[id].evidence.join(' | ')}`;
    check('type: the justified paragraph is found', () => { assert.ok(ty['l.justified'].value > 0.15 && ty['l.justified'].value < 0.4, sh('l.justified')); assert.ok(/is justified/.test(sh('l.justified'))); });
    check('type: the capitals paragraph is found', () => assert.ok(/set in capitals/.test(sh('l.all-caps')) && ty['l.all-caps'].value > 0.15, sh('l.all-caps')));
    check('type: the cut-off label is found, the ellipsis one is not', () => { assert.ok(/far too long/i.test(sh('l.text-clipped')), sh('l.text-clipped')); assert.ok(!/ellipsis on purpose/i.test(sh('l.text-clipped')), sh('l.text-clipped')); });
    check('type: text drawn over text is found', () => assert.ok(/Overlapping badge|Price label/.test(sh('l.text-overlap')) && ty['l.text-overlap'].status !== 'pass', sh('l.text-overlap')));
    check('type: the tight wrapped heading is found', () => assert.ok(/too tight/.test(sh('l.heading-leading')) && !/Settings/.test(sh('l.heading-leading')), sh('l.heading-leading')));
    check('good page: type rules pass or do not apply', () => { for (const id of ['l.justified', 'l.all-caps', 'l.text-clipped', 'l.text-overlap']) assert.ok(['pass', 'n/a'].includes(g[id].status), `${id} ${g[id].status} ${g[id].evidence}`); });
  }
  // agents: init writes the skill and hook; check reports what an edit made worse
  {
    const { init, check: quickCheck } = await import('../dist/index.mjs');

    const dir = mkdtempSync(`${process.env.TMPDIR || '/tmp/'}lbx-init-`);
    writeFileSync(`${dir}/AGENTS.md`, '# Project rules\n\nUse pnpm.\n');
    const r = init({ cwd: dir, url: 'http://localhost:5173' });
    check('init: skill for three agents, config and hook', () => { for (const f of ['.claude/skills/ux-heuristics/SKILL.md', '.agents/skills/ux-heuristics/SKILL.md', '.cursor/rules/ux-heuristics.mdc', '.uxgauges.json']) assert.ok(r.written.includes(f), r.written.join(', ')); const st = JSON.parse(readFileSync(`${dir}/.claude/settings.json`, 'utf8')); assert.ok(/uxgauges check --hook/.test(JSON.stringify(st.hooks.PostToolUse))); assert.ok(/^---\ndescription: /.test(readFileSync(`${dir}/.cursor/rules/ux-heuristics.mdc`, 'utf8'))); });
    const again = init({ cwd: dir });
    check('init: twelve agent targets, shared files get a marked section and keep their own text', () => { for (const f of ['.windsurf/rules/ux-heuristics.md', '.clinerules/ux-heuristics.md', '.github/instructions/ux-heuristics.instructions.md', '.kiro/steering/ux-heuristics.md', '.roo/rules/ux-heuristics.md', '.continue/rules/ux-heuristics.md', 'GEMINI.md', '.junie/guidelines.md']) assert.ok(r.written.some((w) => w.startsWith(f)), f); const a = readFileSync(`${dir}/AGENTS.md`, 'utf8'); assert.ok(a.startsWith('# Project rules') && /Use pnpm/.test(a) && a.includes('<!-- uxgauges:begin -->')); });
    check('init: MCP server entries for Claude Code, Cursor and VS Code', () => { assert.ok(JSON.parse(readFileSync(`${dir}/.mcp.json`, 'utf8')).mcpServers['uxgauges']); assert.ok(JSON.parse(readFileSync(`${dir}/.cursor/mcp.json`, 'utf8')).mcpServers['uxgauges']); assert.equal(JSON.parse(readFileSync(`${dir}/.vscode/mcp.json`, 'utf8')).servers['uxgauges'].type, 'stdio'); });
    check('init: a second run keeps files and does not add the hook twice', () => { assert.equal(again.written.length, 0, again.written.join(', ')); const st = JSON.parse(readFileSync(`${dir}/.claude/settings.json`, 'utf8')); assert.equal(st.hooks.PostToolUse.length, 1); });
    let html = readFileSync('scripts/fixtures/good.html', 'utf8');
    const dev = createServer((q, res) => { res.setHeader('content-type', 'text/html'); res.end(html); }).listen(0);
    const devUrl = `http://127.0.0.1:${dev.address().port}/`;
    const state = `${dir}/state`;
    const first = await quickCheck({ url: devUrl, stateDir: state, editedFile: 'src/App.tsx' });
    html = html.replace('<html lang="en">', '<html>').replace(/<label for="e">[^<]*<\/label>/, '');
    const second = await quickCheck({ url: devUrl, stateDir: state, editedFile: 'src/App.tsx' });
    const css = await quickCheck({ url: devUrl, stateDir: state, editedFile: 'README.md' });
    dev.close();
    check('check: the first run sets the reference', () => assert.ok(first.ran && /first measurement/.test(first.why), JSON.stringify(first.why)));
    check('check: removing lang and a label shows up as worse, with fixes', () => { const w = second.worse.join('\n'); assert.ok(/h2.lang/.test(w) && /Fix: Set <html lang/.test(w), w); assert.ok(/h6.unlabelled-fields/.test(w), w); });
    check('check: edits to non-UI files are not measured', () => assert.equal(css.ran, false));
    const down = await quickCheck({ url: 'http://127.0.0.1:9/', stateDir: state });
    check('check: no server, no measurement and no complaint', () => assert.ok(!down.ran && /nothing is listening/.test(down.why)));
    rmSync(dir, { recursive: true, force: true });
  }
  {
    // highlight: the elements behind a rule's evidence are outlined on the page
    const puppeteer = (await import('puppeteer-core')).default;
    const br = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
    const pg = await br.newPage();
    await pg.goto(base + 'labels.html');
    await pg.evaluate(readFileSync('dist/page.js', 'utf8'));
    await pg.evaluate(() => window.__uxgauges.measure('desktop'));
    const marked = await pg.evaluate(() => window.__uxgauges.highlight('h6.label-proximity'));
    const boxes = await pg.evaluate(() => document.querySelectorAll('[data-lbx-mark]').length);
    const cleared = await pg.evaluate(() => { window.__uxgauges.highlight(); return document.querySelectorAll('[data-lbx-mark]').length; });
    await br.close();
    check('highlight: the misplaced label and its field are outlined, then cleared', () => { assert.ok(marked >= 1 && boxes === marked, `${marked} ${boxes}`); assert.equal(cleared, 0); });
  }
  {
    const [dx, fx] = await Promise.all(['deceptive.html', 'fair.html'].map((f) => audit(base + f, { settle: 200, mobile: false, probes: false, pages: false }).then(byId)));
    const sh = (r, id) => `${r[id].status} ${r[id].value} | ${r[id].evidence.join(' | ')}`;
    check('deceptive: accept-only cookie bar fails, accept and reject side by side passes', () => { assert.equal(dx['d.cookie-reject'].value, 0, sh(dx, 'd.cookie-reject')); assert.equal(fx['d.cookie-reject'].value, 1, sh(fx, 'd.cookie-reject')); });
    check('deceptive: a pre-ticked newsletter box is found, the unticked one is not', () => { assert.equal(dx['d.preselected'].value, 1, sh(dx, 'd.preselected')); assert.equal(fx['d.preselected'].value, 0, sh(fx, 'd.preselected')); });
    check('deceptive: confirmshaming is found, a plain "No thanks" is not', () => { assert.equal(dx['d.confirmshaming'].value, 1, sh(dx, 'd.confirmshaming')); assert.equal(fx['d.confirmshaming'].value, 0, sh(fx, 'd.confirmshaming')); });
    check('deceptive: the ticking countdown and the scarcity lines are reported', () => { assert.ok(/counts down/.test(sh(dx, 'd.urgency')) && dx['d.urgency'].value >= 2, sh(dx, 'd.urgency')); assert.equal(fx['d.urgency'].value, 0, sh(fx, 'd.urgency')); });
  }
  {
    const tr = byId(await audit(base + 'trust.html', { settle: 200, mobile: false, probes: false, pages: false }));
    const sh = (id) => `${tr[id].status} ${tr[id].value} | ${tr[id].evidence.join(' | ')}`;
    check('trust: contact, about and privacy links are found', () => { for (const id of ['t.contact', 't.about', 't.privacy']) assert.equal(tr[id].value, 1, sh(id)); });
    check('trust: a local address is not judged for HTTPS', () => assert.equal(tr['t.https'].status, 'n/a', sh('t.https')));
    check('i18n: fixed-width buttons stop fitting when text grows, free ones do not', () => { assert.ok(/Subscribe|Save now/.test(sh('i.expansion')) && !/Continue/.test(sh('i.expansion')), sh('i.expansion')); });
    check('i18n: the text is put back after the expansion test', () => assert.ok(!/xx/.test(JSON.stringify(tr['h4.button-styles'].evidence)) && !/Subscribex/.test(sh('l.contrast'))));
    check('forms and menus: label position, form length and choices are reported', () => { assert.equal(tr['h5.label-position'].value, 0, sh('h5.label-position')); assert.equal(tr['h5.form-length'].value, 2, sh('h5.form-length')); assert.equal(tr['h6.choices'].value, 3, sh('h6.choices')); });
  }
  // Behaviour: dead clicks, controls that do nothing, false floors and script errors, against a clean twin of the page.
  {
    const bhRep = await audit(base + 'behaviour.html', { settle: 300, mobile: false, pages: false, visual: true });
    const bh = byId(bhRep);
    const ok = byId(await audit(base + 'behaviour-ok.html', { settle: 300, mobile: false, pages: false }));
    const s = (r, id) => `${r[id].status} ${r[id].value} ${r[id].error ?? ''} | ${r[id].evidence.join(' | ')}`;
    check('behaviour: text styled like the links and a box styled like the buttons are found; a heading in the link colour is not', () => { assert.equal(bh['h4.false-affordance'].value, 2, s(bh, 'h4.false-affordance')); assert.ok(/#fakelink/.test(s(bh, 'h4.false-affordance')) && /#fakebtn/.test(s(bh, 'h4.false-affordance')) && !/#brandheading/.test(s(bh, 'h4.false-affordance'))); assert.equal(ok['h4.false-affordance'].value, 0, s(ok, 'h4.false-affordance')); });
    check('behaviour: a button that changes nothing is found, a toggle that opens its panel is not', () => { assert.ok(/#deadbtn/.test(s(bh, 'h1.no-response')) && !/#toggle/.test(bh['h1.no-response'].evidence.join(' ')), s(bh, 'h1.no-response')); assert.equal(ok['h1.no-response'].value, 0, s(ok, 'h1.no-response')); });
    check('behaviour: a first screen ending in an empty band is a false floor, one with a block across its bottom is not', () => { assert.equal(bh['h8.false-floor'].value, 1, s(bh, 'h8.false-floor')); assert.equal(ok['h8.false-floor'].value, 0, s(ok, 'h8.false-floor')); });
    check('visual: the dead button, the look-alikes and the empty band are placed on the picture, the working toggle is not', () => {
      const v = bhRep.visual; assert.ok(v && /^data:image\/jpeg;base64,/.test(v.image) && v.height > 900, 'no picture');
      const at = (id) => JSON.stringify(v.marks[id] ?? []);
      assert.equal(v.marks['h1.no-response']?.length, 1, at('h1.no-response'));
      assert.equal(v.marks['h4.false-affordance']?.length, 2, at('h4.false-affordance'));
      const band = v.marks['h8.false-floor']?.[0]; assert.ok(band && band[1] < 900 && band[1] + band[3] > 900, at('h8.false-floor'));
      assert.ok(v.attention.w === 96 && v.attention.v.length === v.attention.w * v.attention.h && Math.max(...v.attention.v) === 1, 'attention grid');
      const html = toHtml(bhRep); assert.ok(html.includes('Every control does something') && html.includes('"b":[[') && html.split('</script>').length === 2, 'html');
      assert.equal(findings(bhRep)[0].r.status, 'fail');
    });
    {
      const both = await audit(base + 'behaviour.html', { settle: 300, probes: false, pages: false, visual: true });
      check('visual: a phone-width picture comes with the desktop one, with its own attention estimate, and phone rules are listed against it', () => {
        const ph = both.visual?.phone; assert.ok(ph && ph.width === 390 && /^data:image\/jpeg/.test(ph.image) && ph.attention?.w === 96 && Math.max(...ph.attention.v) === 1, 'phone picture');
        const html = toHtml(both); assert.ok(html.includes('id="view-phone"') && html.includes('data-view="phone"'), 'phone view');
        assert.ok(findings(both).every((f) => f.at === f.r.rule.at), 'findings carry their viewport');
      });
    }
    check('behaviour: an uncaught script error is counted, with its message', () => { assert.equal(bh['p.script-errors'].value, 1, s(bh, 'p.script-errors')); assert.ok(/notDefinedAnywhere/.test(s(bh, 'p.script-errors'))); assert.equal(ok['p.script-errors'].value, 0, s(ok, 'p.script-errors')); });
  }
  // Regressions from the code review: CSP, reCAPTCHA, decorative layers, ×, checkboxes, % radii, prose, input buttons, transitions.
  const rv = await audit(base + 'review.html', { settle: 300 });
  const r = byId(rv);
  {
    // The frozen public surface (docs/stability.md): within a major version nothing listed in surface.json may go.
    const { surface, reportFields, missing } = await import('./surface.mjs');
    if (process.env.WRITE_SURFACE) { const f = JSON.parse(readFileSync('surface.json', 'utf8')); f.report = [...new Set([...(f.report ?? []), ...reportFields(rv)])].sort(); writeFileSync('surface.json', `${JSON.stringify(f, null, 2)}\n`); }
    const gone = missing(JSON.parse(readFileSync('surface.json', 'utf8')), await surface(rv));
    check('surface: rule ids, report fields, CLI options, MCP inputs, Action inputs and exports in surface.json are all still there', () => assert.deepEqual(gone, []));
  }
  check('review: pixel rules run under a strict CSP', () => assert.ok(r['h8.contour-density'].value !== undefined, `${r['h8.contour-density'].status} ${r['h8.contour-density'].error ?? ''}`));
  check('review: a reCAPTCHA form is not a bot wall', () => assert.ok(rv.heuristics.length));
  check('review: × closes the dialog', () => assert.equal(r['h3.dialog-close'].status, 'pass', r['h3.dialog-close'].evidence.join(' | ')));
  check('review: a z-index -1 backdrop is not an overlay', () => assert.ok(!r['h8.overlays'].evidence.some((e) => e.startsWith('div.bg')), r['h8.overlays'].evidence.join(' | ')));
  check('review: checkboxes are not email fields', () => assert.notEqual(r['h5.input-types'].status, 'fail', r['h5.input-types'].evidence.join(' | ')));
  check('review: 50% radius counts as fully rounded', () => assert.ok(!/50px/.test(r['h4.radii'].evidence.join(' ')), r['h4.radii'].evidence.join(' | ')));
  check('review: prose "undefined behavior" and "Nan" are not raw values', () => assert.equal(r['h2.raw-values'].value, 0, r['h2.raw-values'].evidence.join(' | ')));
  check('review: input buttons count as buttons', () => assert.ok(r['h4.button-styles'].status !== 'n/a', r['h4.button-styles'].status));
  check('review: a transitioned focus ring is seen', () => assert.ok(!r['h1.focus-visible'].evidence.some((e) => /Focus me/.test(e)), r['h1.focus-visible'].evidence.join(' | ')));
  // Probes against a page with known behaviour.
  const pr = byId(await audit(base + 'probes.html', { settle: 300, mobile: false }));
  const show = (id) => `${pr[id].status} ${pr[id].value} ${pr[id].error ?? ''} | ${pr[id].evidence.join(' | ')}`;
  check('probe: response time sees the fast toggle and the slow one', () => { assert.ok(/Details.*changed after \d+ ms/.test(show('h1.response-time')), show('h1.response-time')); assert.ok(/Slow toggle.*changed after [5-9]\d\d ms/.test(show('h1.response-time')), show('h1.response-time')); });
  check('probe: busy state credits the spinner and not the silent fetch', () => { assert.equal(pr['h1.busy-state'].n, 2, show('h1.busy-state')); assert.equal(pr['h1.busy-state'].value, 0.5, show('h1.busy-state')); assert.ok(/Load more.*showed progress/.test(show('h1.busy-state')) && /Show more results.*no sign/.test(show('h1.busy-state')), show('h1.busy-state')); });
  check('probe: Escape closes the menu and not the share dialog', () => { assert.equal(pr['h3.escape'].value, 0.5, show('h3.escape')); });
  check('probe: focus returns to the menu button', () => assert.equal(pr['h3.focus-return'].value, 1, show('h3.focus-return')));
  check('probe: tabindex=1 makes the order jump', () => assert.ok(pr['h7.tab-order'].value > 0, show('h7.tab-order')));
  check('probe: both forms show an error', () => assert.equal(pr['h9.error-shown'].value, 1, show('h9.error-shown')));
  check('probe: only the good form places its error by the field', () => assert.equal(pr['h9.error-placed'].value, 0.5, show('h9.error-placed')));
  check('probe: the bad form loses what was typed', () => assert.equal(pr['h9.error-kept'].value, 0.5, show('h9.error-kept')));
  // A page whose load event never fires: the probes must still finish inside their limit (edition.cnn.com in the retest).
  const hg = await audit(base + 'hang.html', { settle: 300, mobile: false, pages: false });
  const hgRule = (id) => hg.heuristics.flatMap((h) => h.rules).find((r) => r.rule.id === id);
  check('probe: a page whose load event never fires is still probed', () => { const r = hgRule('h1.response-time'); assert.notEqual(r.status, 'error', r.error); assert.equal(r.n, 3, JSON.stringify(r)); });
  // A fixed layer over the first screen: the clutter metrics would measure the layer, so they are not reported.
  const ist = await audit(base + 'interstitial.html', { settle: 200, mobile: false, probes: false, pages: false });
  check('pixels: a full-screen fixed layer stops the clutter metrics, with the reason', () => { const r = ist.heuristics.flatMap((h) => h.rules).find((x) => x.rule.id === 'h8.contour-density'); assert.equal(r.status, 'error', JSON.stringify(r)); assert.ok(/fixed layer covered 100%/.test(r.error), r.error); });
  // Agent experience: names, roles, structured data, llms.txt and robots.txt (served at the fixture server's root).
  const ag = byId(await audit(base + 'agents.html', { settle: 200, mobile: false, probes: false, pages: false }));
  check('agents: the icon-only button has no accessible name', () => { assert.ok(ag['a.control-names'].value > 0, JSON.stringify(ag['a.control-names'])); assert.ok(ag['a.control-names'].evidence.some((e) => /^button.*no accessible name/.test(e)), JSON.stringify(ag['a.control-names'])); });
  check('agents: an unlabelled select and textarea are unnamed whatever they contain; a bare submit is named', () => { const ev = ag['a.control-names'].evidence.join(' | '); assert.ok(/select#qty/.test(ev) && /textarea#note/.test(ev), ev); assert.ok(!/input/.test(ev), ev); });
  check('agents: a link named by ::after content and a link in a skipped content-visibility section are named; an icon-font glyph, a CSS counter and visibility:hidden text are not names (as in Chrome\'s accessibility tree)', () => { const ev = ag['a.control-names'].evidence.join(' | '); assert.ok(!/#backlink|#cvlink/.test(ev), ev); assert.ok(/#iconfont/.test(ev) && /#hiddentext/.test(ev) && /#ctrlink/.test(ev), ev); });
  const [lightRep, darkRep] = await Promise.all([audit(base + 'dark-theme.html', { settle: 100, mobile: false, probes: false, pages: false, pixels: false }), audit(base + 'dark-theme.html', { settle: 100, mobile: false, probes: false, pages: false, pixels: false, colorScheme: 'dark' })]);
  check('colour scheme: light by default whatever the system is set to; dark when asked', () => { const l = byId(lightRep)['l.contrast'], d = byId(darkRep)['l.contrast']; assert.equal(l.value, 0, JSON.stringify(l)); assert.ok(d.value > 0, JSON.stringify(d)); });
  const walled = await audit(base + 'walled', { settle: 100, mobile: false, probes: false, pages: false }).then(() => 'measured', (e) => e);
  check('load: an empty 403 is reported as an access wall, not as a failed load', () => assert.ok(/access wall.*answered 403/.test(String(walled?.message ?? walled)), String(walled?.message ?? walled)));
  const closedPort = await new Promise((r) => { const t = createServer().listen(0, () => { const { port } = t.address(); t.close(() => r(port)); }); });
  const refused = await audit(`http://127.0.0.1:${closedPort}/`, { settle: 100, mobile: false, probes: false, pages: false }).then(() => 'measured', (e) => e);
  check('load: a page that cannot be reached says why', () => assert.ok(/Could not load http:\/\/127\.0\.0\.1:\d+\/: net::ERR_CONNECTION_REFUSED/.test(String(refused?.message ?? refused)), String(refused?.message ?? refused)));
  const agm = (await audit(base + 'agents-modal.html', { settle: 200, mobile: false, probes: false, pages: false }));
  check('agents: a modal dialog hiding the page is reported, not measured as the page', () => { const r = byId(agm)['a.control-names'], e = r.error ?? JSON.stringify(r); assert.ok(/modal dialog.*hid 5 of 7 controls/.test(e), e); });
  check('agents: a pointer overlay under a stretched card link is not counted', () => assert.ok(!ag['a.semantic-controls'].evidence.some((e) => /overlay/.test(e)), JSON.stringify(ag['a.semantic-controls'])));
  check('agents: the same card below the first screen is not counted either', () => assert.ok(!ag['a.semantic-controls'].evidence.some((e) => /overlay-far/.test(e)), JSON.stringify(ag['a.semantic-controls'])));
  check('agents: a clickable image outside a link has no control role', () => assert.ok(ag['a.semantic-controls'].evidence.some((e) => /^img/.test(e)), JSON.stringify(ag['a.semantic-controls'])));
  check('agents: the clickable div has no control role', () => assert.ok(ag['a.semantic-controls'].evidence.some((e) => /Save for later/.test(e)), JSON.stringify(ag['a.semantic-controls'])));
  check('agents: JSON-LD and every microdata type are read', () => { const e = ag['a.structured-data'].evidence[0]; assert.ok(/Product/.test(e) && /Offer/.test(e) && /Event/.test(e) && /Thing/.test(e), e); assert.equal(ag['a.structured-data'].value, 4, e); });
  check('agents: llms.txt is found', () => assert.equal(ag['a.llms-txt'].value, 1, JSON.stringify(ag['a.llms-txt'])));
  check('agents: robots.txt disallows GPTBot only', () => { assert.equal(ag['a.robots-agents'].value, 1, JSON.stringify(ag['a.robots-agents'])); assert.ok(/GPTBot/.test(ag['a.robots-agents'].evidence[0])); });
  // A carousel slide drawn long after load is not the page's largest contentful paint.
  const lc = byId(await audit(base + 'lcp-carousel.html', { settle: 9000, probes: false, pages: false }));
  check('p.lcp: a larger slide drawn more than 5 s after load is left out', () => { assert.ok(lc['p.lcp'].value < 2, JSON.stringify(lc['p.lcp'])); assert.ok(lc['p.lcp'].evidence.some((e) => /left out/.test(e)), JSON.stringify(lc['p.lcp'])); });
  // A control that reloads the page mid-probe (a locale switch) is skipped, not turned into an error for every rule.
  const rl = await audit(base + 'reload.html', { settle: 300, mobile: false, pages: false });
  const rlById = byId(rl);
  check('probe: a control that reloads the page is skipped, the others are measured', () => { const e = rl.heuristics.flatMap((h) => h.rules).find((r) => r.rule.id === 'h3.escape'); assert.notEqual(e.status, 'error', e.error); assert.equal(rlById['h3.escape'].n, 1, JSON.stringify(e)); assert.equal(rlById['h3.escape'].value, 1, JSON.stringify(e)); });
  // The guard against a page that tries every way out: nothing it does may reach the server.
  {
    const seen = [];
    const hostile = createServer((req, res) => {
      seen.push(`${req.method} ${req.url}`);
      const name = req.url.split('?')[0].slice(1);
      if (name === 'hostile.html' || name === 'sw.js') { res.setHeader('content-type', name.endsWith('.js') ? 'text/javascript' : 'text/html'); res.end(readFileSync(`scripts/fixtures/${name}`)); return; }
      res.end('ok');
    });
    hostile.on('upgrade', (req, sock) => {
      const accept = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
      sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
      sock.on('data', (b) => { const op = b[0] & 0x0f; if (op === 1 || op === 2) seen.push('WEBSOCKET message'); });
    });
    await new Promise((r) => hostile.listen(0, '127.0.0.1', r));
    const puppeteer = (await import('puppeteer-core')).default;
    const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
    const pr = await runProbes(b, `http://127.0.0.1:${hostile.address().port}/hostile.html`, 500);
    await b.close();
    check('guard: the probes did run on the hostile page', () => assert.ok(Object.keys(pr.values).length >= 3, JSON.stringify(pr.errors)));
    hostile.close();
    const leaked = seen.filter((x) => /mutate|WEBSOCKET/i.test(x));
    check('guard: nothing a hostile page tries reaches the server', () => assert.deepEqual(leaked, []));
  }
  {
    // signed-in pages: a login script signs in once, every page the audit opens carries the session, a GET link that
    // signs out is never followed, and a session that no longer holds is reported instead of measuring the sign-in page
    const hits = { app: 0, appSigned: 0, logout: 0, api: 0 };
    const page = (title, body) => `<!doctype html><html lang="en"><head><title>${title}</title></head><body><header><nav><a href="/app">Home</a> <a href="/app/reports">Reports</a> <a href="/app/team">Team</a> <a href="/logout">Log out</a></nav></header><main><h1>${title}</h1>${body}</main></body></html>`;
    const app = createServer((req, res) => {
      const signed = /(^|;\s*)sid=ok/.test(req.headers.cookie ?? '');
      const u = new URL(req.url, 'http://x');
      if (u.pathname === '/logout') { hits.logout++; res.writeHead(302, { location: '/login', 'set-cookie': 'sid=; Max-Age=0' }); return res.end(); }
      if (u.pathname === '/login' && req.method === 'POST') { res.writeHead(302, { location: '/app', 'set-cookie': 'sid=ok; Path=/; HttpOnly' }); return res.end(); }
      if (u.pathname === '/login') { res.setHeader('content-type', 'text/html'); return res.end('<!doctype html><html lang="en"><title>Sign in</title><form method="post" action="/login"><label>Email <input name="e" type="email"></label><label>Password <input name="p" type="password"></label><button>Sign in</button></form></html>'); }
      if (u.pathname === '/api-app') { hits.api++; if (req.headers.authorization !== 'Bearer t0k') { res.writeHead(401); return res.end(); } res.setHeader('content-type', 'text/html'); return res.end(page('Token dashboard', '<p>Signed in by header.</p>')); }
      if (u.pathname.startsWith('/app')) { hits.app++; if (!signed) { res.writeHead(302, { location: '/login' }); return res.end(); } hits.appSigned++; res.setHeader('content-type', 'text/html'); return res.end(page('Dashboard', '<p>Signed in.</p><form><label>Note <input name="n" required></label><button>Save</button></form>')); }
      res.writeHead(404); res.end();
    });
    await new Promise((r) => app.listen(0, '127.0.0.1', r));
    const root = `http://127.0.0.1:${app.address().port}`;
    const dir = mkdtempSync(join(tmpdir(), 'uxg-login-'));
    const script = join(dir, 'login.mjs');
    writeFileSync(script, `export default async (page) => { await page.goto(new URL('/login', page.url()).href); await page.type('input[name=e]', 'a@b.c'); await page.type('input[name=p]', process.env.UXG_TEST_PW); await Promise.all([page.waitForNavigation(), page.click('button')]); };`);
    process.env.UXG_TEST_PW = 'x';
    let made = null;
    const r = await audit(`${root}/app`, { settle: 200, mobile: true, login: script, onSession: (s) => { made = s; hits.app = hits.appSigned = 0; } });
    check('session: the login script signs in and the app page is measured, not the sign-in page', () => { assert.ok(made?.cookies?.some((c) => c.name === 'sid'), JSON.stringify(made)); assert.ok(r.notes?.some((n) => /signed in/i.test(n)) || JSON.stringify(r).includes('Measured signed in')); });
    check('session: every visit to the app carried the session', () => assert.equal(hits.app, hits.appSigned, JSON.stringify(hits)));
    check('session: the "Log out" link in the navigation was never followed', () => assert.equal(hits.logout, 0));
    const stale = await audit(`${root}/app`, { settle: 200, mobile: false, probes: false, pages: false, session: { cookies: [{ name: 'sid', value: 'old', domain: '127.0.0.1', path: '/' }] } }).then(() => '', (e) => e.message);
    check('session: a session that no longer holds is reported, not measured', () => assert.match(stale, /did not hold/));
    const signedRep = await audit(`${root}/api-app`, { settle: 200, mobile: false, probes: false, pages: false, session: { headers: { Authorization: 'Bearer t0k' } } }).catch((e) => e);
    const byHeader = signedRep instanceof Error ? signedRep.message : 'ok';
    check('session: a header session reaches a page that needs it', () => assert.equal(byHeader, 'ok'));
    // The same page has no contact, about or privacy link: signed in those are reported, not scored; HTTPS still is.
    const trust = (rep) => Object.fromEntries(rep.heuristics.find((h) => h.id === 'T').rules.map((r) => [r.rule.id, r.status]));
    check('session: public-site trust rules are reported, not scored, when signed in', () => {
      const t = trust(signedRep); assert.ok(['t.contact', 't.about', 't.privacy'].every((id) => t[id] === 'info'), JSON.stringify(t));
      assert.ok(signedRep.notes.some((n) => /reported, not scored/.test(n)), 'note');
    });
    const publicRep = await audit(`${root}/login`, { settle: 200, mobile: false, probes: false, pages: false });
    check('session: without one, the same trust rules are scored', () => { const t = trust(publicRep); assert.equal(t['t.contact'], 'fail', JSON.stringify(t)); });
    app.close();
    rmSync(dir, { recursive: true, force: true });
  }
  {
    // a steps script: an app that keeps its view in memory shows Home at any address; the script opens Reports, whose
    // raw "undefined" is what gets measured, at both widths and in the probe copies
    const spa = createServer((req, res) => {
      res.setHeader('content-type', 'text/html');
      res.end(`<!doctype html><html lang="en"><head><title>Panel</title></head><body><nav><button id="go">Reports</button> <button role="combobox" aria-expanded="false" aria-controls="mods">All modules</button> <button aria-haspopup="dialog" aria-expanded="false" aria-controls="acct">TU Test User</button></nav><main><h1>Home</h1><p>Welcome.</p></main>
<script>document.getElementById('go').onclick = () => { document.title = 'Reports'; history.pushState({}, '', '/reports'); document.querySelector('main').innerHTML = '<h1>Reports</h1><p>Total: undefined</p>'; };</script></body></html>`);
    });
    await new Promise((r) => spa.listen(0, '127.0.0.1', r));
    const root = `http://127.0.0.1:${spa.address().port}/`;
    const dir = mkdtempSync(join(tmpdir(), 'uxg-steps-'));
    const script = join(dir, 'steps.mjs');
    writeFileSync(script, `export default async (page) => { globalThis.__uxgSteps = (globalThis.__uxgSteps ?? 0) + 1; await page.click('#go'); };`);
    const raw = (rep) => rep.heuristics.flatMap((h) => h.rules).find((r) => r.rule.id === 'h2.raw-values');
    const plain = await audit(root, { settle: 200, mobile: false, probes: false, pages: false, pixels: false });
    const stepped = await audit(root, { settle: 200, mobile: true, pages: false, pixels: false, steps: script });
    check('steps: without the script the view at the address is measured', () => assert.equal(raw(plain).status, 'pass'));
    check('h6.nav-visible: a select trigger or an account button at the top is not a hidden-navigation menu button', () => assert.notEqual(plain.heuristics.flatMap((h) => h.rules).find((r) => r.rule.id === 'h6.nav-visible').status, 'fail'));
    check('steps: with it the view it opens is measured', () => assert.equal(raw(stepped).status, 'fail', JSON.stringify(raw(stepped).evidence)));
    check('steps: it ran at both widths and on the probe copies', () => assert.ok(globalThis.__uxgSteps >= 3, String(globalThis.__uxgSteps)));
    const broken = join(dir, 'broken.mjs');
    writeFileSync(broken, `export default async (page) => { await page.click('#missing', { timeout: 500 }); };`);
    const failed = await audit(root, { settle: 200, mobile: false, probes: false, pages: false, pixels: false, steps: broken }).then(() => '', (e) => e.message);
    check('steps: a script that fails stops the audit and says so', () => assert.match(failed, /steps script failed/));
    spa.close();
    rmSync(dir, { recursive: true, force: true });
  }
  {
    // h6.menu-opens on a phone: a language picker (a select trigger with aria-expanded) comes before the menu button;
    // the rule must click the menu button, not the picker, and find the hidden links shown
    const site = createServer((req, res) => {
      res.setHeader('content-type', 'text/html');
      res.end(`<!doctype html><html lang="en"><head><title>Shop</title><meta name="viewport" content="width=device-width"></head><body><header><button role="combobox" aria-expanded="false" aria-controls="langs">English</button> <button id="menu" aria-expanded="false" aria-controls="nav">Menu</button><nav id="nav" style="display:none"><a href="/a">Shoes</a> <a href="/b">Bags</a> <a href="/c">Coats</a></nav></header><main><h1>Shop</h1><p>New in this week.</p></main>
<script>const m = document.getElementById('menu'), n = document.getElementById('nav'); m.onclick = () => { const open = n.style.display === 'none'; n.style.display = open ? 'block' : 'none'; m.setAttribute('aria-expanded', String(open)); };</script></body></html>`);
    });
    await new Promise((r) => site.listen(0, '127.0.0.1', r));
    const rep = await audit(`http://127.0.0.1:${site.address().port}/`, { settle: 200, mobile: true, probes: false, pages: false, pixels: false });
    const menu = rep.heuristics.flatMap((h) => h.rules).find((r) => r.rule.id === 'h6.menu-opens');
    check('h6.menu-opens: a language picker before the menu button is not clicked as the menu', () => assert.equal(menu?.status, 'pass', JSON.stringify(menu?.evidence)));
    site.close();
  }
  {
    // An app panel built the way Radix and shadcn build one: none of these is a problem, and each was once reported as one.
    const site = createServer((req, res) => {
      res.setHeader('content-type', 'text/html');
      res.end(`<!doctype html><html lang="en"><head><title>Panel</title><meta name="viewport" content="width=device-width">
<style>body{margin:0;font:16px sans-serif} .side{position:fixed;left:0;top:0;bottom:0;width:220px} main{margin-left:240px;padding:16px} #open{display:none} @media (max-width:700px){.side{display:none} main{margin-left:0} #open{display:inline-block}}</style></head><body>
<header><button aria-haspopup="menu" aria-expanded="false">RA Retail analytics</button> <button id="open" aria-label="Open sidebar" aria-haspopup="dialog" aria-expanded="false" aria-controls="side">=</button></header>
<div class="side" id="side" data-sidebar="sidebar"><a class="peer/menu-button" href="/">Acme Inc.</a><nav><a href="/overview">Overview</a> <a href="/details" aria-current="page">Details</a> <a href="/settings">Settings</a></nav></div>
<main><h1>Details</h1><p>Usage for this workspace over the last thirty days, by team.</p>
<form><p><button type="button" role="checkbox" aria-checked="false" id="digest"><svg width="12" height="12"></svg></button> <label for="digest">Weekly digest</label></p>
<p><button type="button" role="checkbox" aria-checked="true" id="requests"><svg width="12" height="12"></svg></button> <label for="requests">Team join requests</label></p>
<p><label for="birthyear">Birth year</label> <input type="number" id="birthyear" placeholder="1994"></p>
<div><input placeholder="Filter tasks..."> <button type="button">View</button></div>
<table><thead><tr><th>Team</th><th>Target</th></tr></thead><tbody><tr><td>Ops</td><td><input id="t1" aria-label="Ops target" value="40"></td></tr><tr><td>Sales</td><td><input id="t2" aria-label="Sales target" value="60"></td></tr></tbody></table>
<button type="button">Save</button></form></main>
<script>const o = document.getElementById('open'), s = document.getElementById('side'); o.onclick = () => { s.style.display = 'block'; o.setAttribute('aria-expanded', 'true'); };</script></body></html>`);
    });
    await new Promise((r) => site.listen(0, '127.0.0.1', r));
    const rep = await audit(`http://127.0.0.1:${site.address().port}/team/details`, { settle: 200, mobile: true, probes: false, pages: false, pixels: false });
    const at = (id, vp = 'desktop') => rep.heuristics.flatMap((h) => h.rules).find((r) => r.rule.id === id && r.rule.at === vp);
    const stat = (id, vp) => { const r = at(id, vp); return `${r?.status} ${JSON.stringify(r?.evidence)}`; };
    check('panel: buttons named by <label for> have an accessible name', () => assert.equal(at('a.control-names')?.status, 'pass', stat('a.control-names')));
    check('panel: a labelled checkbox drawn as a button is not an icon-only control', () => assert.ok(!(at('h6.icon-only')?.evidence ?? []).some((e) => /checkbox|digest|requests/.test(e)), stat('h6.icon-only')));
    check('panel: a sidebar is visible navigation, and "menu-button" in a class name is not a hamburger', () => assert.equal(at('h6.nav-visible')?.status, 'pass', stat('h6.nav-visible')));
    check('panel: "Details" in the sidebar names a page, not a generic link', () => assert.ok(!(at('h6.link-purpose')?.evidence ?? []).some((e) => /Details/.test(e)), stat('h6.link-purpose')));
    check('panel: a birth year as type=number is constrained', () => assert.notEqual(at('h5.constraints')?.status, 'fail', stat('h5.constraints')));
    check('panel: a filter field and fields under a column header are not unlabelled', () => assert.ok(['pass', 'n/a', undefined].includes(at('h6.unlabelled-fields')?.status), stat('h6.unlabelled-fields')));
    check('panel: a deep URL with the current page marked in the navigation needs no breadcrumbs', () => assert.equal(at('h6.breadcrumbs')?.status, 'pass', stat('h6.breadcrumbs')));
    check('panel: on a phone the sidebar button is clicked, not the workspace dropdown before it', () => assert.equal(at('h6.menu-opens', 'mobile')?.status, 'pass', stat('h6.menu-opens', 'mobile')));
    site.close();
  }
  check('H9 is measured on a page with a form', () => assert.notEqual(bad.heuristics.find((h) => h.id === 'H9').score, null));
} finally { for (const r of hung) r.destroy(); server.closeAllConnections?.(); server.close(); }
check('plugin: its skill is the published one, and its hook passes the exit code through', () => {
  assert.equal(readFileSync('plugin/skills/ux-heuristics/SKILL.md', 'utf8'), readFileSync('skill/SKILL.md', 'utf8'));
  const cmd = JSON.parse(readFileSync('plugin/hooks/hooks.json', 'utf8')).hooks.PostToolUse[0].hooks[0].command;
  assert.ok(/uxgauges check --hook/.test(cmd) && !/\|\|\s*true/.test(cmd), cmd);
});
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
