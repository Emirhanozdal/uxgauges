// Side-by-side first screens of the same task, with and without uxgauges, nodes failing axe-core outlined in red.
// node bench2/screenshots.mjs <run-id-without-suffix> [out.png]   e.g. landing-2-1 -> landing-2-with-1, landing-2-without-1
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = dirname(fileURLToPath(import.meta.url));
const [pair = 'landing-2-1', out = join(here, '..', 'docs', 'img', 'bench2-side-by-side.png')] = process.argv.slice(2);
const m = pair.match(/^(.*)-(\d+)$/);
const dirs = { with: join(here, 'runs', 'full', `${m[1]}-with-${m[2]}`), without: join(here, 'runs', 'full', `${m[1]}-without-${m[2]}`) };
const CHROME = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
const axeSrc = readFileSync(join(here, '..', 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

const serve = (dir) => new Promise((r) => { const s = createServer((q, res) => { const f = join(dir, q.url === '/' ? 'index.html' : q.url.split('?')[0]); try { res.setHeader('content-type', TYPES[extname(f)] ?? 'application/octet-stream'); res.end(readFileSync(f)); } catch { res.statusCode = 404; res.end(); } }).listen(0, () => r(s)); });

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
const shots = {};
for (const cond of ['without', 'with']) {
  const s = await serve(dirs[cond]);
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  await page.goto(`http://127.0.0.1:${s.address().port}/`, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 1000));
  await page.evaluate(axeSrc);
  const n = await page.evaluate(async (tags) => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: tags } });
    let count = 0;
    for (const v of r.violations) for (const node of v.nodes) { count++; const el = document.querySelector(node.target[0]); if (el) el.style.outline = '3px solid #d00'; }
    return count;
  }, TAGS);
  shots[cond] = { b64: (await page.screenshot({ encoding: 'base64' })), n };
  await page.close(); s.close();
}
const page = await browser.newPage();
await page.setViewport({ width: 1480, height: 520, deviceScaleFactor: 1 });
const cell = (cond, label) => `<figure><figcaption>${label}: ${shots[cond].n} axe-core violation${shots[cond].n === 1 ? '' : 's'} at desktop</figcaption><img src="data:image/png;base64,${shots[cond].b64}"></figure>`;
await page.setContent(`<!doctype html><style>body{margin:0;padding:16px;background:#fff;font:15px/1.4 system-ui,sans-serif;color:#111;display:flex;gap:16px}figure{margin:0;flex:1}img{width:100%;border:1px solid #ccc;display:block}figcaption{margin-bottom:8px}</style>${cell('without', 'Without uxgauges')}${cell('with', 'With uxgauges')}`);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log(`${out}: without ${shots.without.n}, with ${shots.with.n}`);
