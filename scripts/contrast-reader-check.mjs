// How accurate is the screenshot contrast reader of uicrit-machine.mjs? Text with known colours is drawn in Chrome,
// saved as JPEG at Rico's quality and size, and read back; the read ratio is compared with the true WCAG ratio.
//   node scripts/contrast-reader-check.mjs
import puppeteer from 'puppeteer-core';
import { PAGE_COLOURS, ratio } from './uicrit-machine.mjs';

let seed = 5; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1080, height: 1920 });
const rows = [];
for (let s = 0; s < 40; s++) {
  // 12 text lines per screen, random colours and sizes (12 to 28 px at 1080 wide, like phone text at 3x)
  const items = Array.from({ length: 12 }, (_, i) => {
    // Half random colour pairs (mostly low contrast), half a random background with text pushed toward black or white,
    // so the set spans both sides of 4.5:1.
    const bg = [0, 0, 0].map(() => Math.floor(rand() * 256));
    const light = bg.reduce((a, b) => a + b, 0) / 3 > 128, push = rand();
    const fg = i % 2 ? [0, 0, 0].map(() => Math.floor(rand() * 256)) : bg.map((v) => Math.round(light ? v * (1 - push) : v + (255 - v) * push));
    return { fg, bg, size: 36 + Math.floor(rand() * 48), top: 40 + i * 150 };
  });
  await page.setContent(`<body style="margin:0;background:#fff">${items.map((t) => `<div style="position:absolute;left:40px;top:${t.top}px;width:1000px;height:${Math.round(t.size * 1.6)}px;line-height:${Math.round(t.size * 1.6)}px;background:${hex(t.bg)};color:${hex(t.fg)};font:${t.size}px Roboto, Arial, sans-serif;padding-left:12px">Settings and account preferences</div>`).join('')}</body>`);
  const jpg = await page.screenshot({ type: 'jpeg', quality: 80, encoding: 'base64' });
  const boxes = items.map((t) => [40 / 1080, t.top / 1920, 1040 / 1080, (t.top + Math.round(t.size * 1.6)) / 1920]);
  const read = await page.evaluate(PAGE_COLOURS, `data:image/jpeg;base64,${jpg}`, boxes);
  items.forEach((t, i) => { const c = read.out[i]; rows.push({ truth: ratio(t.fg, t.bg), read: c && c !== 'image' ? ratio(c[0], c[1]) : null, size: t.size, image: c === 'image' }); });
}
await browser.close();
const ok = rows.filter((r) => r.read !== null);
const truthFail = (r) => r.truth < 4.5, readFail = (r) => r.read < 4.5;
const tp = ok.filter((r) => truthFail(r) && readFail(r)).length, fp = ok.filter((r) => !truthFail(r) && readFail(r)).length, fn = ok.filter((r) => truthFail(r) && !readFail(r)).length, tn = ok.length - tp - fp - fn;
const err = ok.map((r) => Math.abs(Math.log(r.read / r.truth))).sort((a, b) => a - b);
const near = ok.filter((r) => Math.abs(r.truth - 4.5) > 0.5);
const nearWrong = near.filter((r) => truthFail(r) !== readFail(r)).length;
console.log(`${rows.length} text boxes, ${rows.length - ok.length} not read (${rows.filter((r) => r.image).length} taken for text on an image)`);
console.log(`below 4.5:1, truth vs reader: true fail ${tp}, false fail ${fp}, missed fail ${fn}, true pass ${tn}; precision ${(tp / (tp + fp)).toFixed(3)}, recall ${(tp / (tp + fn)).toFixed(3)}`);
console.log(`median ratio error ${((Math.exp(err[Math.floor(err.length / 2)]) - 1) * 100).toFixed(1)}%, 90th percentile ${((Math.exp(err[Math.floor(err.length * 0.9)]) - 1) * 100).toFixed(1)}%`);
console.log(`boxes more than 0.5 away from 4.5:1: ${nearWrong} of ${near.length} on the wrong side`);
