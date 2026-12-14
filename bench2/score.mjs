// Agent benchmark 2: score every run in bench2/runs and compare the conditions, as pre-registered in bench2/PREREG.md.
//   node bench2/score.mjs [pilot|full]
import { createServer } from 'node:http';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
import { audit } from '../dist/index.mjs';

const which = process.argv[2] ?? 'pilot';
const { tasks } = JSON.parse(readFileSync('bench2/tasks.json', 'utf8'));
const index = JSON.parse(readFileSync(`bench2/runs/${which}/index.json`, 'utf8'));
const AXE = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const VIEW = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } };
const PHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

function serve(dir) {
  return new Promise((done) => {
    const s = createServer((req, res) => { const p = decodeURIComponent(req.url.split('?')[0]); const f = join(dir, p.endsWith('/') ? p + 'index.html' : p); if (!f.startsWith(dir) || !existsSync(f)) { res.statusCode = 404; res.end(); return; } res.setHeader('content-type', TYPES[extname(f)] ?? 'application/octet-stream'); res.end(readFileSync(f)); }).listen(0, '127.0.0.1', () => done(s));
  });
}

// Functional check: every listed element present and visible.
const CHECK = (needs) => {
  const shown = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const fieldText = (e) => [e.labels ? [...e.labels].map((l) => l.innerText).join(' ') : '', e.placeholder, e.name, e.id, e.getAttribute('aria-label'), e.getAttribute('aria-labelledby') ? (document.getElementById(e.getAttribute('aria-labelledby'))?.innerText ?? '') : '', e.closest('label')?.innerText ?? '', e.tagName === 'SELECT' ? [...e.options].map((o) => o.text).join(' ') : ''].join(' ');
  return needs.map(([kind, pat]) => {
    const re = new RegExp(pat, 'i');
    let ok = false;
    if (kind === 'field') ok = [...document.querySelectorAll('input, select, textarea, [role=switch], [role=checkbox], [role=combobox], [role=radiogroup], [role=slider], [contenteditable=true]')].some((e) => (shown(e) || (e.type === 'checkbox' || e.type === 'radio' || e.type === 'file') && e.labels?.length && shown(e.labels[0])) && re.test(fieldText(e)))
      // Departure 1 (bench2/PREREG.md): a file field kept hidden behind a visible button in the same container counts,
      // matched by the button's text, as it is the usual way to style an upload.
      || [...document.querySelectorAll('input[type=file]')].some((e) => { const box = e.parentElement?.closest('div, section, fieldset, form, li') ?? e.parentElement; return !!box && [...box.querySelectorAll('button, label, [role=button]')].some((b) => shown(b) && re.test([b.innerText, b.getAttribute('aria-label')].join(' '))); });
    else if (kind === 'button') ok = [...document.querySelectorAll('button, a, input[type=submit], input[type=button], [role=button], [role=tab], [role=switch]')].some((e) => shown(e) && re.test([e.innerText, e.value, e.getAttribute('aria-label'), e.title].join(' ')));
    else ok = re.test(document.body.innerText);
    return { kind, pat, ok };
  });
};

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const rows = [];
for (const meta of index) {
  const dir = resolve('bench2/runs', which, meta.id);
  if (meta.failed || !existsSync(join(dir, 'index.html'))) { rows.push({ ...meta, scored: false }); continue; }
  const task = tasks.find((t) => t.id === meta.task);
  const server = await serve(dir); const url = `http://127.0.0.1:${server.address().port}/`;
  const r = { id: meta.id, task: meta.task, kind: meta.kind, cond: meta.cond, rep: meta.rep, cost: meta.cost, ms: meta.ms, timedOut: meta.timedOut, usage: meta.usage, axe: {}, scored: true };
  for (const [at, vp] of Object.entries(VIEW)) {
    const ctx = await browser.createBrowserContext(); const page = await ctx.newPage();
    if (at === 'phone') await page.setUserAgent(PHONE_UA);
    await page.setViewport(vp);
    // Departure 3 (bench2/PREREG.md): light, whatever the operating system is set to.
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
    await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 }).catch(() => {});
    await new Promise((res) => setTimeout(res, 1000));
    await page.evaluate(AXE);
    const res = await page.evaluate(async (tags) => { const x = await window.axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] }); return x.violations.map((v) => ({ id: v.id, nodes: v.nodes.length })); }, TAGS);
    r.axe[at] = res;
    if (at === 'desktop') r.functional = await page.evaluate(CHECK, task.needs);
    await ctx.close();
  }
  r.axeNodes = Object.values(r.axe).flat().reduce((t, v) => t + v.nodes, 0);
  r.functionalPass = r.functional.every((x) => x.ok);
  // Text size: uxgauges' l.body-size (phone) and l.ui-text-size (desktop), share of text below the bar; averaged.
  const rep = await audit(url, { settle: 500, probes: false, pages: false, pixels: false });
  const val = (id) => rep.heuristics.flatMap((h) => h.rules).find((x) => x.rule.id === id);
  const sizes = [val('l.body-size'), val('l.ui-text-size')].map((x) => (typeof x?.value === 'number' ? x.value : null)).filter((v) => v !== null);
  r.textSize = sizes.length ? sizes.reduce((a, b) => a + b, 0) / sizes.length : 0;
  r.uxgaugesScores = Object.fromEntries(rep.heuristics.map((h) => [h.id, h.score])); // recorded, not a measure here
  server.close();
  rows.push(r);
  console.log(`${r.id}: axe ${r.axeNodes}, text size ${r.textSize.toFixed(3)}, functional ${r.functionalPass ? 'pass' : 'FAIL ' + r.functional.filter((x) => !x.ok).map((x) => x.pat).join('; ')}`);
}
await browser.close();

// Paired analysis per task (pre-registered).
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const scored = rows.filter((r) => r.scored);
const byTask = [...new Set(scored.map((r) => r.task))].map((t) => {
  const w = scored.filter((r) => r.task === t && r.cond === 'with'), o = scored.filter((r) => r.task === t && r.cond === 'without');
  if (!w.length || !o.length) return null;
  return { task: t, allPass: [...w, ...o].every((r) => r.functionalPass), axe: [mean(w.map((r) => r.axeNodes)), mean(o.map((r) => r.axeNodes))], text: [mean(w.map((r) => r.textSize)), mean(o.map((r) => r.textSize))], funcWith: mean(w.map((r) => (r.functionalPass ? 1 : 0))), funcWithout: mean(o.map((r) => (r.functionalPass ? 1 : 0))) };
}).filter(Boolean);
const paired = (xs, k) => {
  const d = xs.map((x) => x[k][0] - x[k][1]);
  let s = 1; const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const boots = []; for (let b = 0; b < 10000; b++) { let t = 0; for (let i = 0; i < d.length; i++) t += d[Math.floor(rand() * d.length)]; boots.push(t / d.length); }
  boots.sort((a, b) => a - b);
  const ratios = xs.filter((x) => x[k][1] > 0).map((x) => x[k][0] / x[k][1]);
  return { tasks: d.length, meanWith: mean(xs.map((x) => x[k][0])), meanWithout: mean(xs.map((x) => x[k][1])), meanDiff: mean(d), ci: [boots[249], boots[9749]], meanRatio: ratios.length ? mean(ratios) : null, lower: d.filter((v) => v < 0).length, equal: d.filter((v) => v === 0).length, higher: d.filter((v) => v > 0).length };
};
const main = byTask.filter((x) => x.allPass);
const cost = (c) => { const rs = scored.filter((r) => r.cond === c); return { runs: rs.length, meanCost: mean(rs.map((r) => r.cost ?? 0)), meanSeconds: mean(rs.map((r) => r.ms / 1000)), meanOutputTokens: mean(rs.map((r) => r.usage?.output_tokens ?? 0)), meanInputTokens: mean(rs.map((r) => (r.usage?.input_tokens ?? 0) + (r.usage?.cache_creation_input_tokens ?? 0) + (r.usage?.cache_read_input_tokens ?? 0))), timedOut: rs.filter((r) => r.timedOut).length }; };
const out = { which, runs: rows.length, unscored: rows.filter((r) => !r.scored).map((r) => r.id),
  main: { axe: paired(main, 'axe'), text: paired(main, 'text') }, all: { axe: paired(byTask, 'axe'), text: paired(byTask, 'text') },
  functional: { with: mean(byTask.map((x) => x.funcWith)), without: mean(byTask.map((x) => x.funcWithout)) },
  cost: { with: cost('with'), without: cost('without') }, byTask, rows };
writeFileSync(`bench2/results-${which}.json`, JSON.stringify(out, null, 1));
const f = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '-' : x.toFixed(d));
for (const [name, set] of [['main (all runs pass the functional check)', out.main], ['all tasks', out.all]]) {
  console.log(`\n${name}:`);
  for (const k of ['axe', 'text']) { const p = set[k]; console.log(`  ${k}: ${p.tasks} tasks, with ${f(p.meanWith)} vs without ${f(p.meanWithout)}, paired difference ${f(p.meanDiff)} (95% CI ${f(p.ci[0])} to ${f(p.ci[1])}), ratio ${f(p.meanRatio)}, lower/equal/higher ${p.lower}/${p.equal}/${p.higher}`); }
}
console.log(`\nfunctional pass rate: with ${f(out.functional.with)}, without ${f(out.functional.without)}`);
for (const c of ['with', 'without']) { const x = out.cost[c]; console.log(`cost ${c}: ${x.runs} runs, mean $${f(x.meanCost, 3)}, ${f(x.meanSeconds, 0)} s, input ${f(x.meanInputTokens, 0)} tokens, output ${f(x.meanOutputTokens, 0)} tokens, timed out ${x.timedOut}`); }
