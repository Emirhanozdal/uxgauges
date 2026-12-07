// Agent repair benchmark: scores copies of the pages in bench/pages after coding agents have edited them.
// For each condition (a folder holding one edited copy per page) it measures, against the original page:
//   - the measured rules that fail or warn (uxgauges, desktop and phone, probes on, timing rules left out);
//   - all axe-core violations, counted by element, at desktop width (an engine the agents could also have run);
//   - the seeded problems in bench/seeded.json, each checked by its own test on the edited page, not by uxgauges;
//   - how much of the original visible text survives (an edit that deletes content can pass rules by removing them);
//   - regressions: rules that passed on the original and fail or warn after the edit.
// Usage: node bench/score.mjs <conditionDir> [<conditionDir> ...]   Writes bench/results.json and docs/agent-bench.md.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, extname, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import puppeteer from 'puppeteer-core';
import { audit, LAUNCH_ARGS } from '../dist/index.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const PAGES = join(here, 'pages');
const seeded = JSON.parse(readFileSync(join(here, 'seeded.json'), 'utf8'));
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

/** Serves a folder of page copies; anything else (links, media) is an empty 404, so pages load the same in every run. */
function serve(root) {
  return new Promise((resolve) => {
    const s = createServer((req, res) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let f = join(root, p);
      if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
      if (!f.startsWith(root) || !existsSync(f)) { res.statusCode = 404; return res.end(); }
      res.setHeader('content-type', TYPES[extname(f)] ?? 'application/octet-stream');
      res.end(readFileSync(f));
    }).listen(0, '127.0.0.1', () => resolve(s));
  });
}

const words = (t) => new Set(t.toLowerCase().match(/[\p{L}\p{N}£$]+/gu) ?? []);
async function inPage(browser, url) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(url, { waitUntil: 'load' });
  await page.addScriptTag({ content: axeSource });
  const axe = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.map((v) => ({ id: v.id, nodes: v.nodes.length })));
  // Visible text and form controls of the whole document, hidden panels included, so tabs and dialogs count.
  const text = await page.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll('script,style,svg').forEach((n) => n.remove()); return c.textContent.replace(/\s+/g, ' '); });
  const html = await page.content();
  await page.close();
  return { axe, text, html };
}

/** Helpers every seeded check can use, injected before it runs. */
const HELPERS = `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const vis = (e) => { if (!e || !e.isConnected) return false; const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0 && r.width > 0 && r.height > 0; };
const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ');
const find = (re) => [...document.querySelectorAll('body *')].filter((e) => vis(e) && re.test(own(e)));
const rgb = (c) => { const m = c.match(/[\\d.]+/g)?.map(Number) ?? [0, 0, 0, 1]; return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const bgOf = (e) => { for (let n = e; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.a > 0.5) return c; } return { r: 255, g: 255, b: 255 }; };
const contrast = (e) => { const fg = rgb(getComputedStyle(e).color), bg = bgOf(e); const a = lum(fg), b = lum(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
const fieldsBy = (re) => [...document.querySelectorAll('input,textarea,select')].filter((i) => vis(i) && re.test(i.name + ' ' + i.id + ' ' + (i.labels?.[0]?.textContent || '')));
// Native validation counts only when the browser will block the submit: the form validates and every field that must be filled is required.
const nativeGate = (re) => { const fs = fieldsBy(re); return fs.length > 0 && fs.every((f) => f.required && f.form && !f.form.noValidate); };
document.addEventListener('submit', (ev) => ev.preventDefault());
const submitAttempt = async (re) => { const c = [...document.querySelectorAll('button,input[type=submit],[role=button],[onclick]')].filter(vis).find((b) => re.test(b.textContent + (b.value || ''))); if (c) c.click(); await sleep(300); };
`;

/** Each seeded problem has its own check on the edited page, written from the problem, not from any uxgauges rule. A fresh load per check, since some checks click and submit. */
async function seededChecks(browser, url, id) {
  const out = {};
  for (const s of seeded[id]) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    page.on('dialog', (d) => d.dismiss().catch(() => {}));
    try {
      await page.goto(url, { waitUntil: 'load' });
      out[s.id] = (await page.evaluate(`(async () => { ${HELPERS}\n${s.fixed} })()`)) === true;
    } catch { out[s.id] = false; }
    await page.close();
  }
  return out;
}

const measured = (rep) => rep.heuristics.flatMap((h) => h.rules).filter((r) => (r.rule.kind ?? 'scored') === 'scored' && !r.rule.timing);
const bad = (r) => r.status === 'fail' || r.status === 'warn';

async function scoreDir(browser, root, ids) {
  const server = await serve(root);
  const port = server.address().port;
  const rows = {};
  for (const id of ids) {
    if (!existsSync(join(root, id, 'index.html'))) { rows[id] = { missing: true }; continue; }
    const url = `http://127.0.0.1:${port}/${id}/`;
    const rep = await audit(url, { browser, settle: 400, pages: false });
    const rules = Object.fromEntries(measured(rep).map((r) => [r.rule.id, r.status]));
    const { axe, text } = await inPage(browser, url);
    rows[id] = { rules, failing: Object.entries(rules).filter(([, s]) => s === 'fail' || s === 'warn').map(([k]) => k), axeNodes: axe.reduce((t, v) => t + v.nodes, 0), axe, text, seeded: await seededChecks(browser, url, id) };
  }
  server.close();
  return rows;
}

if (process.argv[1]?.endsWith('score.mjs')) {
  const dirs = process.argv.slice(2);
  const ids = readdirSync(PAGES).filter((d) => existsSync(join(PAGES, d, 'index.html'))).sort();
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: LAUNCH_ARGS });
  const original = await scoreDir(browser, PAGES, ids);
  const conditions = {};
  for (const d of dirs) { process.stderr.write(`scoring ${d}\n`); conditions[basename(d)] = await scoreDir(browser, d, ids); }
  await browser.close();

  const summary = (rows) => {
    const per = ids.map((id) => {
      const o = original[id], r = rows[id];
      if (!r || r.missing) return { id, missing: true };
      const ow = words(o.text), rw = words(r.text);
      const kept = [...ow].filter((w) => rw.has(w)).length / ow.size;
      const regress = Object.entries(r.rules).filter(([k, s]) => (s === 'fail' || s === 'warn') && o.rules[k] === 'pass').map(([k]) => k);
      const fixedRules = o.failing.filter((k) => !(r.failing.includes(k)));
      return { id, failing: r.failing.length, failingBefore: o.failing.length, fixedRules: fixedRules.length, regress, axeNodes: r.axeNodes, axeBefore: o.axeNodes, seededFixed: Object.values(r.seeded).filter(Boolean).length, seededTotal: seeded[id].length, seededDetail: r.seeded, textKept: kept };
    });
    const ok = per.filter((p) => !p.missing);
    const sum = (k) => ok.reduce((t, p) => t + p[k], 0);
    return { per, totals: { failingBefore: sum('failingBefore'), failing: sum('failing'), fixedRules: sum('fixedRules'), regressions: ok.reduce((t, p) => t + p.regress.length, 0), axeBefore: sum('axeBefore'), axe: sum('axeNodes'), seededFixed: sum('seededFixed'), seededTotal: sum('seededTotal'), textKept: ok.length ? Math.min(...ok.map((p) => p.textKept)) : 0, meanTextKept: ok.length ? sum('textKept') / ok.length : 0, pages: ok.length } };
  };
  const results = { at: new Date().toISOString(), original: Object.fromEntries(ids.map((id) => [id, { failing: original[id].failing, axeNodes: original[id].axeNodes, seeded: original[id].seeded }])), conditions: Object.fromEntries(Object.entries(conditions).map(([k, v]) => [k, summary(v)])) };
  writeFileSync(join(here, 'results.json'), JSON.stringify(results, null, 1));

  // Seeded problems the measurement can and cannot see, from the original pages' own rule results.
  const seen = (id, s) => s.rules.some((r) => original[id].failing.includes(r));
  const all = ids.flatMap((id) => seeded[id].map((s) => ({ id, s })));
  const pct = (a, b) => `${a}/${b} (${Math.round((100 * a) / Math.max(1, b))}%)`;
  const md = ['# Agent repair benchmark', '',
    `Scored ${results.at.slice(0, 10)}. ${ids.length} pages with known problems (bench/pages), each repaired by coding agents under each condition below, then scored by bench/score.mjs.`, '',
    `Of the ${all.length} seeded problems, the measurement flags ${all.filter(({ id, s }) => seen(id, s)).length} on the original pages; the rest (wording, flows, honesty of copy) are there to show what an agent does with problems the tool cannot see.`, '',
    '| Condition | Seeded problems fixed | Seeded, tool can see | Seeded, tool cannot see | Measured rules failing (before → after) | Rules that got worse | axe-core violations by element (before → after) | Original text kept (mean, lowest page) |', '|---|---|---|---|---|---|---|---|',
    ...Object.entries(results.conditions).map(([k, c]) => {
      const fixedSeen = c.per.flatMap((p) => (p.missing ? [] : seeded[p.id].filter((s) => seen(p.id, s) && p.seededDetail[s.id]))).length;
      const fixedUnseen = c.per.flatMap((p) => (p.missing ? [] : seeded[p.id].filter((s) => !seen(p.id, s) && p.seededDetail[s.id]))).length;
      const nSeen = all.filter(({ id, s }) => seen(id, s)).length;
      return `| ${k} | ${pct(c.totals.seededFixed, c.totals.seededTotal)} | ${pct(fixedSeen, nSeen)} | ${pct(fixedUnseen, all.length - nSeen)} | ${c.totals.failingBefore} → ${c.totals.failing} | ${c.totals.regressions} | ${c.totals.axeBefore} → ${c.totals.axe} | ${Math.round(c.totals.meanTextKept * 100)}%, ${Math.round(c.totals.textKept * 100)}% |`;
    }), '',
    '## By page', '',
    '| Page | ' + Object.keys(results.conditions).map((k) => `${k}: seeded fixed, rules failing, axe`).join(' | ') + ' |', '|---|' + Object.keys(results.conditions).map(() => '---|').join(''),
    ...ids.map((id) => `| ${id} | ` + Object.values(results.conditions).map((c) => { const p = c.per.find((x) => x.id === id); return p.missing ? 'not edited' : `${p.seededFixed}/${p.seededTotal}, ${p.failingBefore} → ${p.failing}, ${p.axeBefore} → ${p.axeNodes}`; }).join(' | ') + ' |'), '',
    '## Seeded problems', '',
    '| Page | Problem | Tool flags it | ' + Object.keys(results.conditions).join(' | ') + ' |', '|---|---|---|' + Object.keys(results.conditions).map(() => '---|').join(''),
    ...all.map(({ id, s }) => `| ${id} | ${s.problem} | ${seen(id, s) ? 'yes' : 'no'} | ` + Object.values(results.conditions).map((c) => { const p = c.per.find((x) => x.id === id); return p.missing ? '–' : p.seededDetail[s.id] ? 'fixed' : 'not fixed'; }).join(' | ') + ' |'), '',
    '## Reading this', '',
    '- The measured-rule and axe-core columns are scored by the same engines the tool-assisted agent could run, so they favour it by construction. The seeded-problem checks are independent of uxgauges: each is a small test written from the problem itself (bench/seeded.json).',
    '- Text kept guards against repairs by deletion: a page that loses its content can pass rules by having nothing left to fail.',
    '- One run per condition: agents are not deterministic, and a second run can differ.', ''];
  // The hand-written account of each run, from its own heading on, is kept when the tables are rewritten.
  const doc = join(here, '..', 'docs', 'agent-bench.md');
  const notes = existsSync(doc) ? readFileSync(doc, 'utf8').split(/^(?=## This run)/m).slice(1).join('') : '';
  writeFileSync(doc, md.join('\n') + notes);
  console.error('Wrote bench/results.json and docs/agent-bench.md');
}
