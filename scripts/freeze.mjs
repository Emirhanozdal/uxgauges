// Freeze the study pages: for each row of validation/pages.csv, save what experts and the tool will both look at.
//   validation/snapshots/<id>/page.mhtml     the page as loaded (Chrome MHTML), for re-opening offline
//   validation/snapshots/<id>/desktop.png    first screen at 1440×900
//   validation/snapshots/<id>/full.png       the whole page at 1440 wide (capped at 12000 px)
//   validation/snapshots/<id>/mobile.png     first screen at 390×844
//   validation/snapshots/<id>/report.json    the tool's report, from its own load right after (dynamic pages can differ)
// Snapshots hold third parties' pages: they stay out of the repository and are not redistributed.
// Usage: node scripts/freeze.mjs [id ...]
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { audit } from '../dist/index.mjs';

const rows = readFileSync('validation/pages.csv', 'utf8').trim().split('\n').slice(1).map((l) => { const p = l.split(','); return { id: p[0], url: p.slice(1, -2).join(','), type: p[p.length - 2], lang: p[p.length - 1] }; });
const only = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-first-run', '--hide-scrollbars'] });
const log = [];
for (const r of rows.filter((x) => !only.length || only.includes(x.id))) {
  const dir = `validation/snapshots/${r.id}`;
  if (existsSync(`${dir}/report.json`) && !process.argv.includes('--again')) continue;
  mkdirSync(dir, { recursive: true });
  try {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
    await page.goto(r.url, { waitUntil: 'networkidle2', timeout: 45000 }).catch((e) => { if (!/timeout/i.test(String(e))) throw e; });
    await new Promise((res) => setTimeout(res, 2000));
    const cdp = await page.createCDPSession();
    writeFileSync(`${dir}/page.mhtml`, (await cdp.send('Page.captureSnapshot', { format: 'mhtml' })).data);
    await page.screenshot({ path: `${dir}/desktop.png` });
    const h = Math.min(12000, await page.evaluate(() => document.documentElement.scrollHeight));
    await page.setViewport({ width: 1440, height: h, deviceScaleFactor: 1 });
    await page.screenshot({ path: `${dir}/full.png` });
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await page.reload({ waitUntil: 'networkidle2', timeout: 45000 }).catch(() => {});
    await page.screenshot({ path: `${dir}/mobile.png` });
    await ctx.close();
    writeFileSync(`${dir}/meta.json`, JSON.stringify({ ...r, frozen: new Date().toISOString() }));
    const report = await audit(r.url, { browser });
    writeFileSync(`${dir}/report.json`, JSON.stringify(report)); // written last: its presence marks a complete snapshot
    console.error(`ok ${r.id} ${r.url}`);
  } catch (e) { log.push(`${r.id} ${r.url}: ${e.message}`); console.error(`FAILED ${r.id}: ${e.message}`); }
}
await browser.close();
if (log.length) writeFileSync('validation/snapshots/failed.txt', log.join('\n'));
