// How well does the glyph-height reader of uicrit-machine.mjs recover font size? Text of known size drawn in Chrome,
// saved as JPEG at Rico's size and quality, read back. Usage: node scripts/text-size-reader-check.mjs
import puppeteer from 'puppeteer-core';
import { PAGE_COLOURS, glyphClass, RUN_RATIO } from './uicrit-machine.mjs';
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const page = await browser.newPage(); await page.setViewport({ width: 1080, height: 1920 });
const texts = ['Settings', 'Sign in to your account', 'Typography', 'menu', 'Get started today', 'OK', 'Privacy policy and terms', 'new message', 'About', 'Home', 'save', 'Log out', 'Search', 'more'];
const rows = []; // The ratios were fitted with SEED=3; the default checks them on other text.
let seed = Number(process.env.SEED ?? 4); const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
for (let s = 0; s < 30; s++) {
  const items = Array.from({ length: 12 }, (_, i) => ({ size: 24 + Math.floor(rand() * 60), text: texts[Math.floor(rand() * texts.length)], font: rand() < 0.5 ? 'Roboto, Arial' : 'Helvetica, Arial', top: 30 + i * 155 }));
  await page.setContent(`<body style="margin:0;background:#fafafa">${items.map((t) => `<div style="position:absolute;left:40px;top:${t.top}px;padding:${Math.round(t.size * 0.4)}px 16px;font:${t.size}px ${t.font};color:#222">${t.text}</div>`).join('')}</body>`);
  const boxes = await page.evaluate(() => [...document.querySelectorAll('div')].map((d) => { const r = d.getBoundingClientRect(); return [r.left / 1080, r.top / 1920, r.right / 1080, r.bottom / 1920]; }));
  const jpg = await page.screenshot({ type: 'jpeg', quality: 80, encoding: 'base64' });
  const read = await page.evaluate(PAGE_COLOURS, `data:image/jpeg;base64,${jpg}`, boxes);
  items.forEach((t, i) => { const c = read.out[i]; if (Array.isArray(c)) rows.push({ size: t.size, run: c[2], text: t.text }); });
}
await browser.close();
// Per glyph class: the run/size ratio (the constants in uicrit-machine.mjs come from this run), then the error of the
// size estimated with them, and the 12 px decision.
for (const c of ['desc', 'tall', 'short']) { const v = rows.filter((x) => glyphClass(x.text) === c).map((x) => x.run / x.size).sort((a, b) => a - b); if (v.length) console.log(c, v.length, 'median run/size', v[Math.floor(v.length / 2)].toFixed(3), 'p10', v[Math.floor(v.length * 0.1)].toFixed(3), 'p90', v[Math.floor(v.length * 0.9)].toFixed(3)); }
const est = rows.map((x) => ({ ...x, est: x.run / RUN_RATIO[glyphClass(x.text)] }));
const err = est.map((x) => Math.abs(x.est - x.size) / x.size).sort((a, b) => a - b);
console.log('size error median', (err[Math.floor(err.length / 2)] * 100).toFixed(1) + '%', 'p90', (err[Math.floor(err.length * 0.9)] * 100).toFixed(1) + '%');
// At Rico's 3 px per dp, 12 sp is 36 px of font size.
const bar = 36; const wrong = est.filter((x) => (x.size < bar) !== (x.est < bar));
console.log(`12 sp decision wrong on ${wrong.length} of ${est.length}; of those more than 3 px from the bar: ${wrong.filter((x) => Math.abs(x.size - bar) > 3).length}`);
