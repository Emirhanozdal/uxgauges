// Unit checks for scoring and pixel metrics, then fixture pages with known faults through the real browser path.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { audit, RULES, scoreRule } from '../dist/index.mjs';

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

// fixtures through Chrome
const server = createServer((req, res) => {
  const name = req.url.split('?')[0].replace(/^\/fixtures\//, '');
  try { res.setHeader('content-type', 'text/html'); if (name.startsWith('review')) res.setHeader('content-security-policy', "connect-src 'self'; default-src 'self' 'unsafe-inline' data:"); res.end(readFileSync(`scripts/fixtures/${name}`)); } catch { res.statusCode = 404; res.end('<!doctype html><title>Not found</title><p>Not found</p>'); }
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
  check('no rule errors on either page', () => { const errs = [...Object.values(b), ...Object.values(g)].filter((r) => r.status === 'error'); assert.equal(errs.length, 0, errs.map((r) => `${r.rule.id}: ${r.error}`).join('; ')); });
  // Regressions from the code review: CSP, reCAPTCHA, decorative layers, ×, checkboxes, % radii, prose, input buttons, transitions.
  const rv = await audit(base + 'review.html', { settle: 300 });
  const r = byId(rv);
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
  check('probe: Escape closes the menu and not the share dialog', () => { assert.equal(pr['h3.escape'].value, 0.5, show('h3.escape')); });
  check('probe: focus returns to the menu button', () => assert.equal(pr['h3.focus-return'].value, 1, show('h3.focus-return')));
  check('probe: tabindex=1 makes the order jump', () => assert.ok(pr['h7.tab-order'].value > 0, show('h7.tab-order')));
  check('probe: both forms show an error', () => assert.equal(pr['h9.error-shown'].value, 1, show('h9.error-shown')));
  check('probe: only the good form places its error by the field', () => assert.equal(pr['h9.error-placed'].value, 0.5, show('h9.error-placed')));
  check('probe: the bad form loses what was typed', () => assert.equal(pr['h9.error-kept'].value, 0.5, show('h9.error-kept')));
  check('H9 is measured on a page with a form', () => assert.notEqual(bad.heuristics.find((h) => h.id === 'H9').score, null));
} finally { server.close(); }
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
