// Runs the audit over reference/sites.txt and writes derived values to reference/values.json, then prints percentiles.
// Usage: node scripts/reference.mjs [concurrency]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { audit, RULES } from '../dist/index.mjs';

const sites = readFileSync('reference/sites.txt', 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const out = existsSync('reference/values.json') ? JSON.parse(readFileSync('reference/values.json', 'utf8')) : {};
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-first-run', '--hide-scrollbars'] });
const queue = sites.filter((s) => !out[s] || process.argv.includes('--again'));
const n = Number(process.argv[2]) || 3;
await Promise.all(Array.from({ length: n }, async () => {
  for (let url; (url = queue.shift());) {
    const t = Date.now();
    try {
      const rep = await Promise.race([audit(url, { browser, probes: false }), new Promise((_, r) => setTimeout(() => r(new Error('timeout')), 150000))]);
      const values = {}, errors = {};
      for (const h of rep.heuristics) for (const r of h.rules) { if (r.value !== undefined) values[r.rule.id] = r.value; if (r.error) errors[r.rule.id] = r.error; }
      out[url] = { at: rep.at, title: rep.title.slice(0, 80), scores: Object.fromEntries(rep.heuristics.map((h) => [h.id, h.score])), values, errors };
      console.error(`ok ${url} ${Math.round((Date.now() - t) / 1000)}s${Object.keys(errors).length ? ` errors: ${Object.keys(errors).join(', ')}` : ''}`);
    } catch (e) { out[url] = { failed: String(e?.message ?? e).slice(0, 200), blocked: e?.name === 'BlockedError' }; console.error(`FAILED ${url}: ${out[url].failed}`); }
    writeFileSync('reference/values.json', JSON.stringify(out, null, 1));
  }
}));
await browser.close();
const ok = Object.values(out).filter((v) => v.values);
const blocked = Object.values(out).filter((v) => v.blocked).length;
console.log(`\n${ok.length} pages measured, ${blocked} served a bot check, ${Object.keys(out).length - ok.length - blocked} failed to load\n`);
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))))]; };
for (const r of RULES) {
  const xs = ok.map((v) => v.values[r.id]).filter((x) => typeof x === 'number');
  if (!xs.length) { console.log(`${r.id.padEnd(22)} no values`); continue; }
  console.log(`${r.id.padEnd(22)} n=${String(xs.length).padStart(2)}  p10 ${pct(xs, 10)}  p25 ${pct(xs, 25)}  p50 ${pct(xs, 50)}  p75 ${pct(xs, 75)}  p90 ${pct(xs, 90)}`);
}
