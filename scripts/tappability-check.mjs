// Perceived tappability: a signifier check adapted from h4.link-distinct against Taperception (Schoop et al., CHI 2022),
// five raters per Rico element. Pre-registered in .internal/validation-rules.md (section B).
//   node scripts/tappability-check.mjs --synthetic   reader accuracy on drawn elements with known colours
//   node scripts/tappability-check.mjs               against the human labels (needs the Rico extract)
// The machine says an element looks tappable when (1) it has text whose colour is at least 3:1 from the screen's most
// common text colour, or (2) its own most common colour is at least 1.5:1 from the most common colour of a 6 dp strip
// around it (a filled shape). Condition (1) follows WCAG G183 as h4.link-distinct does; (2) is not in the tool.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { PAGE_COLOURS, ratio } from './uicrit-machine.mjs';

const LINK_BAR = 3, FILL_BAR = 1.5, RING_DP = 6;

// In the page: most common colour inside each box and in a ring of `ring` px around it (5 bits per channel).
export const PAGE_FILL = async (src, boxes, ring) => {
  const im = new Image(); im.src = src; await im.decode();
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const W = c.width, H = c.height, d = g.getImageData(0, 0, W, H).data;
  const rgb = (k) => [((k >> 10) & 31) * 8 + 4, ((k >> 5) & 31) * 8 + 4, (k & 31) * 8 + 4];
  const mode = (x1, y1, x2, y2, skip) => {
    const bins = new Map();
    for (let y = Math.max(0, y1); y < Math.min(H, y2); y++) for (let x = Math.max(0, x1); x < Math.min(W, x2); x++) {
      if (skip && x >= skip[0] && x < skip[2] && y >= skip[1] && y < skip[3]) continue;
      const i = (y * W + x) * 4; const k = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);
      bins.set(k, (bins.get(k) ?? 0) + 1);
    }
    let best = null, n = -1; for (const [k, v] of bins) if (v > n) { best = k; n = v; }
    return best === null ? null : rgb(best);
  };
  return boxes.map(([fx1, fy1, fx2, fy2]) => {
    const b = [Math.round(fx1 * W), Math.round(fy1 * H), Math.round(fx2 * W), Math.round(fy2 * H)];
    return { inner: mode(...b), ring: mode(b[0] - ring, b[1] - ring, b[2] + ring, b[3] + ring, b) };
  });
};

/** Machine verdict for one element, given its text colour (or null), the screen's text colour and its fill reading. */
export function looksTappable(fg, screenText, fill) {
  const link = fg && screenText ? ratio(fg, screenText) >= LINK_BAR : false;
  const filled = fill?.inner && fill?.ring ? ratio(fill.inner, fill.ring) >= FILL_BAR : false;
  return { tappable: link || filled, link, filled };
}

const launch = () => puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });

async function synthetic() {
  // Elements with known truth under the definition: filled buttons, outline buttons, plain text in the body colour,
  // coloured link text, body text in a near colour. Truth is computed from the drawn colours with the same bars.
  let seed = 8; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  const browser = await launch(); const page = await browser.newPage(); await page.setViewport({ width: 1080, height: 1920 });
  const rows = [];
  for (let s = 0; s < 30; s++) {
    const bg = [240 + Math.floor(rand() * 15), 240 + Math.floor(rand() * 15), 240 + Math.floor(rand() * 15)];
    const body = [20 + Math.floor(rand() * 60), 20 + Math.floor(rand() * 60), 20 + Math.floor(rand() * 60)];
    const items = Array.from({ length: 10 }, (_, i) => {
      const kind = ['filled', 'outline', 'plain', 'link', 'near'][Math.floor(rand() * 5)];
      const fill = kind === 'filled' ? [0, 0, 0].map(() => Math.floor(rand() * 256)) : bg;
      const fg = kind === 'link' ? [0, 0, 0].map(() => Math.floor(rand() * 256)) : kind === 'near' ? body.map((v) => Math.min(255, v + Math.floor(rand() * 40))) : kind === 'filled' ? (ratio(fill, [255, 255, 255]) > 3 ? [255, 255, 255] : [20, 20, 20]) : body;
      return { kind, fill, fg, top: 60 + i * 180 };
    });
    // Body paragraphs make the body colour the screen's most common text colour.
    const paras = Array.from({ length: 6 }, (_, i) => `<p style="position:absolute;left:560px;top:${60 + i * 300}px;width:480px;margin:0;font:40px Roboto,Arial;color:${hex(body)}">Plain body text that is not a control.</p>`).join('');
    await page.setContent(`<body style="margin:0;background:${hex(bg)}">${paras}${items.map((t) => `<div style="position:absolute;left:40px;top:${t.top}px;width:460px;height:120px;line-height:120px;text-align:center;font:44px Roboto,Arial;color:${hex(t.fg)};background:${hex(t.fill)};${t.kind === 'outline' ? `border:4px solid ${hex(body)};box-sizing:border-box;` : ''}border-radius:16px">Continue</div>`).join('')}</body>`);
    const jpg = await page.screenshot({ type: 'jpeg', quality: 80, encoding: 'base64' });
    const src = `data:image/jpeg;base64,${jpg}`;
    const boxes = items.map((t) => [40 / 1080, t.top / 1920, 500 / 1080, (t.top + 120) / 1920]);
    const paraBoxes = Array.from({ length: 6 }, (_, i) => [560 / 1080, (60 + i * 300) / 1920, 1040 / 1080, (60 + i * 300 + 100) / 1920]);
    const col = (await page.evaluate(PAGE_COLOURS, src, [...boxes, ...paraBoxes])).out;
    const fills = await page.evaluate(PAGE_FILL, src, boxes, RING_DP * 3);
    // Screen text colour: the most common text colour over all text boxes (here the paragraphs dominate).
    const fgs = col.filter(Array.isArray).map((c) => c[1]);
    const key = (c) => c.map((v) => v >> 4).join(',');
    const counts = new Map(); for (const c of fgs) counts.set(key(c), (counts.get(key(c)) ?? 0) + 1);
    const topKey = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
    const screenText = fgs.find((c) => key(c) === topKey);
    items.forEach((t, i) => {
      const truth = ratio(t.fg, body) >= LINK_BAR || ratio(t.fill, bg) >= FILL_BAR;
      const c = col[i]; const m = looksTappable(Array.isArray(c) ? c[1] : null, screenText, fills[i]);
      rows.push({ kind: t.kind, truth, machine: m.tappable, near: Math.min(Math.abs(ratio(t.fg, body) - LINK_BAR), Math.abs(ratio(t.fill, bg) - FILL_BAR)) });
    });
  }
  await browser.close();
  const tp = rows.filter((r) => r.truth && r.machine).length, fp = rows.filter((r) => !r.truth && r.machine).length, fn = rows.filter((r) => r.truth && !r.machine).length;
  const far = rows.filter((r) => r.near > 0.3);
  console.log(`${rows.length} drawn elements: true ${tp}, false yes ${fp}, missed ${fn}, true no ${rows.length - tp - fp - fn}; precision ${(tp / (tp + fp)).toFixed(3)}, recall ${(tp / (tp + fn)).toFixed(3)}`);
  console.log(`elements more than 0.3 from a bar: ${far.filter((r) => r.truth !== r.machine).length} of ${far.length} wrong`);
  for (const k of ['filled', 'outline', 'plain', 'link', 'near']) { const v = rows.filter((r) => r.kind === k); console.log(`  ${k}: ${v.length}, machine yes ${v.filter((r) => r.machine).length}, truth yes ${v.filter((r) => r.truth).length}`); }
}

if (process.argv[2] === '--synthetic') await synthetic();
else if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) await real();

function csvRows(t) { const [h, ...b] = t.trim().split('\n'); const k = h.split(','); return b.map((l) => Object.fromEntries(l.split(',').map((v, i) => [k[i], v]))); }

async function real() {
  const DIR = '.internal/datasets/taperception/rico/combined', ALT = '.internal/uicrit/rico/combined';
  const labels = csvRows(readFileSync('.internal/datasets/taperception/rico_tap_annotations_idsonly.csv', 'utf8'));
  const byScreen = new Map(); for (const r of labels) { const l = byScreen.get(r.img_id) ?? []; l.push(r); byScreen.set(r.img_id, l); }
  const browser = await launch(); const page = await browser.newPage();
  const items = []; let missingScreens = 0, missingNodes = 0;
  for (const [id, rs] of byScreen) {
    const base = existsSync(`${DIR}/${id}.json`) ? DIR : existsSync(`${ALT}/${id}.json`) ? ALT : null;
    if (!base || !existsSync(`${base}/${id}.jpg`)) { missingScreens++; continue; }
    const root = JSON.parse(readFileSync(`${base}/${id}.json`, 'utf8')).activity?.root;
    const all = []; const walk = (n) => { if (!n) return; all.push(n); for (const c of n.children ?? []) walk(c); }; walk(root);
    const rb = root?.bounds ?? [0, 0, 1440, 2560], W = rb[2] - rb[0] || 1440, H = rb[3] - rb[1] || 2560;
    const norm = (b) => [b[0] / W, b[1] / H, b[2] / W, b[3] / H];
    const texts = all.filter((n) => typeof n.text === 'string' && n.text.trim() && n.bounds && n['visible-to-user'] !== false && n.bounds[2] > n.bounds[0] && n.bounds[3] > n.bounds[1]);
    const targets = rs.map((r) => ({ r, n: all.find((n) => n.pointer === r.object_id) })).filter((x) => { if (!x.n?.bounds) { missingNodes++; return false; } return x.n.bounds[2] > x.n.bounds[0] && x.n.bounds[3] > x.n.bounds[1]; });
    if (!targets.length) continue;
    const src = `data:image/jpeg;base64,${readFileSync(`${base}/${id}.jpg`).toString('base64')}`;
    const col = await page.evaluate(PAGE_COLOURS, src, [...texts.map((n) => norm(n.bounds)), ...targets.map((x) => norm(x.n.bounds))]);
    const ring = Math.round(RING_DP * col.w / 360);
    const fills = await page.evaluate(PAGE_FILL, src, targets.map((x) => norm(x.n.bounds)), ring);
    const fgs = col.out.slice(0, texts.length).filter(Array.isArray).map((c) => c[1]);
    const key = (c) => c.map((v) => v >> 4).join(',');
    const counts = new Map(); for (const c of fgs) counts.set(key(c), (counts.get(key(c)) ?? 0) + 1);
    const topKey = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
    const screenText = fgs.find((c) => key(c) === topKey) ?? null;
    targets.forEach((x, i) => {
      const c = col.out[texts.length + i];
      const hasText = typeof x.n.text === 'string' && x.n.text.trim();
      const m = looksTappable(hasText && Array.isArray(c) ? c[1] : null, screenText, fills[i]);
      items.push({ screen: id, k: Number(x.r.raters_marked_tappable), machine: m.tappable ? 1 : 0, link: m.link, filled: m.filled, clickable: x.n.clickable ? 1 : 0, cls: String(x.n.class ?? '').split('.').pop() });
    });
  }
  await browser.close();
  // Agreement from counts of five raters (no rater identity needed).
  const stats = (xs, who) => {
    const p = xs.reduce((t, x) => t + x.k, 0) / (5 * xs.length);
    const pHH = xs.reduce((t, x) => t + (x.k * (x.k - 1) + (5 - x.k) * (4 - x.k)) / 20, 0) / xs.length;
    const eHH = p * p + (1 - p) * (1 - p);
    const q = xs.reduce((t, x) => t + x[who], 0) / xs.length;
    const pMH = xs.reduce((t, x) => t + (x[who] ? x.k / 5 : (5 - x.k) / 5), 0) / xs.length;
    const eMH = q * p + (1 - q) * (1 - p);
    return { n: xs.length, humanYes: p, machineYes: q, humanHuman: { agree: pHH, kappa: (pHH - eHH) / (1 - eHH) }, machineHuman: { agree: pMH, kappa: (pMH - eMH) / (1 - eMH) } };
  };
  const screens = [...new Set(items.map((x) => x.screen))];
  const per = new Map(screens.map((s) => [s, items.filter((x) => x.screen === s)]));
  const boot = (who, f) => { let sd = 31; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }; const v = []; for (let b = 0; b < 2000; b++) { const xs = Array.from({ length: screens.length }, () => per.get(screens[Math.floor(rnd() * screens.length)])).flat(); v.push(f(stats(xs, who))); } v.sort((a, b) => a - b); return [v[Math.floor(0.025 * v.length)], v[Math.floor(0.975 * v.length)]]; };
  const out = { items: items.length, screens: screens.length, missingScreens, missingNodes };
  for (const who of ['machine', 'clickable']) {
    const st = stats(items, who);
    st.machineHuman.ci = boot(who, (x) => x.machineHuman.kappa);
    st.humanHuman.ci = boot(who, (x) => x.humanHuman.kappa);
    const sure = items.filter((x) => x.k === 0 || x.k === 5), split = items.filter((x) => x.k === 2 || x.k === 3);
    st.consensus = { sureItems: sure.length, accuracyOnSure: sure.filter((x) => x[who] === (x.k === 5 ? 1 : 0)).length / sure.length, splitItems: split.length, yesOnSplit: split.filter((x) => x[who]).length / split.length };
    out[who] = st;
  }
  out.byClass = Object.fromEntries([...new Set(items.map((x) => x.cls))].map((c) => [c, items.filter((x) => x.cls === c).length]).sort((a, b) => b[1] - a[1]).slice(0, 8));
  out.signals = { link: items.filter((x) => x.link).length, filled: items.filter((x) => x.filled).length };
  writeFileSync('.internal/datasets/taperception/results.json', JSON.stringify(out, null, 1));
  const f = (x) => (x === undefined || Number.isNaN(x) ? '-' : x.toFixed(3));
  console.log(`${out.items} elements on ${out.screens} screens (${missingScreens} screens and ${missingNodes} elements not found)`);
  for (const who of ['machine', 'clickable']) { const s = out[who]; console.log(`${who === 'machine' ? 'machine (signifier check)' : 'Rico clickable (reference, not a rule)'}: says yes ${f(s.machineYes)}, humans say yes ${f(s.humanYes)}; human-human kappa ${f(s.humanHuman.kappa)} (${f(s.humanHuman.ci[0])} to ${f(s.humanHuman.ci[1])}), ${who}-human kappa ${f(s.machineHuman.kappa)} (${f(s.machineHuman.ci[0])} to ${f(s.machineHuman.ci[1])}); on 0/5 and 5/5 items right ${f(s.consensus.accuracyOnSure)} of ${s.consensus.sureItems}; yes on 2/5-3/5 items ${f(s.consensus.yesOnSplit)} of ${s.consensus.splitItems}`); }
  console.log('signals:', JSON.stringify(out.signals), 'classes:', JSON.stringify(out.byClass));
}
