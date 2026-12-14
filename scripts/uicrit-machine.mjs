// The machine as a fourth rater on UICrit: uxgauges' contrast and target-size thresholds applied to the Rico view
// hierarchy and screenshot of each UICrit screen, compared with the human raters exactly as the raters are compared
// with each other. This is a re-implementation of the rules' thresholds for Android screens, not the web tool itself:
// the web rules read the DOM through axe-core, which a Rico screen does not have.
//   node scripts/uicrit-machine.mjs        (needs .internal/uicrit/rico/combined/<id>.{jpg,json} and the UICrit CSV)
// Writes .internal/uicrit/machine.json and prints a summary.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { krippendorffAlpha, bootstrap } from './stats.mjs';

const DIR = '.internal/uicrit/rico/combined';
const CSV = '.internal/uicrit/uicrit_public.csv';
const CONTRAST_BAR = 4.5, LARGE_BAR = 3; // WCAG 2.2 SC 1.4.3, as l.contrast
const TARGET_DP = 24; // WCAG 2.2 SC 2.5.8, as h5.target-size (24 CSS px; dp is the Android equivalent)
const BODY_SP = 14, UI_SP = 12; // l.body-size (paragraph text, here text over 40 characters) and l.ui-text-size
const NEAR_MISS_DP = [0.5, 4], NEAR_DP = 96; // left edges this close but not equal, on elements this close vertically

// ---------- UICrit ----------
function csv(t) { const rows = []; let row = [], f = '', q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; } if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c; } if (f || row.length) { row.push(f); rows.push(row); } const [h, ...b] = rows.filter((r) => r.length > 1); return b.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] ?? '']))); }
function pyList(s) { const o = []; let i = s.indexOf('[') + 1; while (i < s.length) { const c = s[i]; if (c === "'" || c === '"') { let v = ''; i++; while (i < s.length && s[i] !== c) { if (s[i] === '\\') { const n = s[i + 1]; v += n === 'n' ? '\n' : n; i += 2; } else v += s[i++]; } o.push(v); i++; } else if (c === ']') break; else i++; } return o; }
const boxOf = (c) => { const m = c.match(/Bounding Box:\s*\[([^\]]+)\]/); if (!m) return null; const b = m[1].split(',').map(Number); return b.length === 4 && b.every(Number.isFinite) ? b : null; };
// A human comment is about contrast when its "expected standard" sentence says so (the narrow coder of uicrit.mjs).
const CONTRAST = /contrast|complement|background colou?r/;
const TARGET = /too small to (tap|click|press)|tap target|touch target|hard to (tap|click|press)|easy to (tap|click|press)/;
const SIZE = /too small|small text|small font|font size|text size|tiny|(increase|larger|bigger) (the )?(font|text)|size of the (text|font)/;
const ALIGN = /misalign|not aligned|alignment|align(ed)? (properly|with|to)|connection to another element|placed on the page arbitrarily/;
const standard = (c) => c.split(/In the current/i)[0].toLowerCase();

// ---------- Rico ----------
function nodes(json) {
  const out = [];
  const walk = (n) => { if (!n) return; out.push(n); for (const c of n.children ?? []) walk(c); };
  walk(json.activity?.root);
  return out.filter((n) => n.bounds && n['visible-to-user'] !== false && n.visibility !== 'invisible' && n.visibility !== 'gone');
}

const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
// Glyph classes for the height reader: with a descender (g j p q y) the tallest run spans ascender to descender;
// with capitals or ascenders only it spans cap height; lower-case without either spans the x-height. RUN_RATIO is the
// median run height over font size per class, measured by scripts/text-size-reader-check.mjs on synthetic text.
export const glyphClass = (t) => (/[gjpqy,;]/.test(t) && /[A-Zbdfhklt0-9]/.test(t) ? 'desc' : /[A-Zbdfhklt0-9]/.test(t) ? 'tall' : 'short');
export const RUN_RATIO = { desc: 0.943, tall: 0.746, short: 0.565 }; // fitted on seed 3; checked on seed 4
export const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// Runs in the page. For each text box: background is the most common colour (5 bits per channel). Text colour: of the
// pixels that differ from the background, the 10% farthest from it in luminance, averaged; glyph cores are the extreme
// pixels and anti-aliased edges sit between, and in a wide box the cores can cover under 1% of it, so a coverage bar
// would pick edge shades. When pixels near the background colour cover under half the box the text is taken to sit on an image
// and left out, as l.contrast leaves out what axe-core cannot decide. Version 1 (a 3% coverage bar for the text colour,
// a 60% two-colour rule for images) read 31 of 32 passing synthetic boxes as failing and was replaced after the check in
// scripts/contrast-reader-check.mjs; neither version was tuned on the human labels. Returns [bg, fg], 'image' or null.
export const PAGE_COLOURS = async (src, boxes) => {
  const im = new Image(); im.src = src; await im.decode();
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const W = c.width, H = c.height, d = g.getImageData(0, 0, W, H).data;
  const rgb = (k) => [((k >> 10) & 31) * 8 + 4, ((k >> 5) & 31) * 8 + 4, (k & 31) * 8 + 4];
  const out = boxes.map(([fx1, fy1, fx2, fy2]) => {
    const x1 = fx1 * W, y1 = fy1 * H, x2 = fx2 * W, y2 = fy2 * H;
    const bins = new Map();
    for (let y = Math.max(0, Math.round(y1)); y < Math.min(H, Math.round(y2)); y++) for (let x = Math.max(0, Math.round(x1)); x < Math.min(W, Math.round(x2)); x++) {
      const i = (y * W + x) * 4; const key = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);
      bins.set(key, (bins.get(key) ?? 0) + 1);
    }
    if (bins.size < 2) return null;
    const sorted = [...bins].sort((p, q) => q[1] - p[1]);
    const total = sorted.reduce((t, [, n]) => t + n, 0), bgKey = sorted[0][0], bg = rgb(bgKey);
    const L = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const lb = L(...bg);
    const px = [];
    let near = 0;
    for (let y = Math.max(0, Math.round(y1)); y < Math.min(H, Math.round(y2)); y++) for (let x = Math.max(0, Math.round(x1)); x < Math.min(W, Math.round(x2)); x++) {
      const i = (y * W + x) * 4; const dl = Math.abs(L(d[i], d[i + 1], d[i + 2]) - lb);
      if (dl > 12) px.push([dl, d[i], d[i + 1], d[i + 2]]); else near++;
    }
    // Background share counts every pixel within 12 luminance levels of the background colour, since JPEG noise splits
    // one flat colour over neighbouring bins.
    if (near / total < 0.5) return 'image';
    if (px.length < 4) return null;
    px.sort((p, q) => q[0] - p[0]);
    const top = px.slice(0, Math.max(2, Math.floor(px.length * 0.1)));
    const fg = [1, 2, 3].map((k) => Math.round(top.reduce((t, p) => t + p[k], 0) / top.length));
    // Glyph height: rows holding pixels at least half as far from the background as the text colour; the tallest
    // contiguous run (one line of text: ascender to descender) in image pixels.
    const lim = Math.abs(L(...fg) - lb) / 2;
    const rows = [];
    for (let y = Math.max(0, Math.round(y1)); y < Math.min(H, Math.round(y2)); y++) {
      let hit = 0;
      for (let x = Math.max(0, Math.round(x1)); x < Math.min(W, Math.round(x2)); x++) { const i = (y * W + x) * 4; if (Math.abs(L(d[i], d[i + 1], d[i + 2]) - lb) >= lim) hit++; }
      rows.push(hit >= 2);
    }
    let run = 0, best = 0; for (const r of rows) { run = r ? run + 1 : 0; if (run > best) best = run; }
    return [bg, fg, best];
  });
  return { w: W, h: H, out };
};

async function run() {
  const rows = csv(readFileSync(CSV, 'utf8'));
  const screens = new Map();
  for (const r of rows) { const l = screens.get(r.rico_id) ?? []; l.push(r); screens.set(r.rico_id, l); }
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage();
  const result = [];
  let missing = 0;
  for (const [id, raters] of screens) {
    const jpg = `${DIR}/${id}.jpg`, js = `${DIR}/${id}.json`;
    if (!existsSync(jpg) || !existsSync(js)) { missing++; continue; }
    const hier = JSON.parse(readFileSync(js, 'utf8'));
    const all = nodes(hier);
    const root = hier.activity?.root?.bounds ?? [0, 0, 1440, 2560];
    const W = root[2] - root[0] || 1440, Hh = root[3] - root[1] || 2560;
    const dp = W / 360; // Rico phones: 1440 px wide at 4x, so 360 dp
    const flags = { contrast: [], target: [], size: [], align: [] };
    const textNodes = [];
    // Near-miss alignment among leaf elements (no visible children) away from the screen edge.
    const leaves = all.filter((n) => !(n.children ?? []).some((c) => c && c.bounds)).map((n) => ({ l: n.bounds[0] / dp, t: n.bounds[1] / dp, b: n.bounds[3] / dp, norm: [n.bounds[0] / W, n.bounds[1] / Hh, n.bounds[2] / W, n.bounds[3] / Hh] })).filter((x) => x.l > 2 && x.norm[2] > x.norm[0] && x.norm[3] > x.norm[1]);
    for (const a of leaves) if (leaves.some((b) => b !== a && Math.abs(a.l - b.l) > NEAR_MISS_DP[0] && Math.abs(a.l - b.l) <= NEAR_MISS_DP[1] && Math.min(Math.abs(a.t - b.b), Math.abs(b.t - a.b), Math.abs(a.t - b.t)) <= NEAR_DP)) flags.align.push({ box: a.norm });
    for (const n of all) {
      const [l, t, r, b] = n.bounds;
      if (r - l <= 2 || b - t <= 2 || r <= 0 || b <= 0 || l >= W || t >= Hh) continue;
      const norm = [l / W, t / Hh, r / W, b / Hh];
      if (typeof n.text === 'string' && n.text.trim()) textNodes.push({ norm, large: (b - t) / dp >= 24, text: n.text.trim() }); // box height stands in for 18 pt text
      if (n.clickable && ((r - l) / dp < TARGET_DP || (b - t) / dp < TARGET_DP)) flags.target.push({ box: norm });
    }
    // Decode the screenshot in the browser and read colours there; boxes go in as fractions of the image.
    const b64 = readFileSync(jpg).toString('base64');
    const { out: colours, w: imgW } = await page.evaluate(PAGE_COLOURS, `data:image/jpeg;base64,${b64}`, textNodes.map((t) => t.norm));
    let onImage = 0;
    const pxPerDp = imgW / 360;
    textNodes.forEach((t, i) => {
      const c = colours[i]; if (c === 'image') { onImage++; return; } if (!c) return;
      const r = ratio(c[0], c[1]); if (r < (t.large ? LARGE_BAR : CONTRAST_BAR)) flags.contrast.push({ box: t.norm, ratio: r });
      if (c[2] >= 3) { const sp = c[2] / RUN_RATIO[glyphClass(t.text)] / pxPerDp; if (sp < (t.text.length > 40 ? BODY_SP : UI_SP)) flags.size.push({ box: t.norm, sp }); }
    });
    const humans = raters.map((r) => { const c = pyList(r.comments), s = pyList(r.comments_source); const h = c.filter((_, i) => s[i] === 'human'); return { contrast: h.filter((x) => CONTRAST.test(standard(x))).map(boxOf).filter(Boolean), target: h.filter((x) => TARGET.test(x.toLowerCase())).map(boxOf).filter(Boolean), size: h.filter((x) => SIZE.test(x.toLowerCase())).map(boxOf).filter(Boolean), align: h.filter((x) => ALIGN.test(x.toLowerCase())).map(boxOf).filter(Boolean) }; });
    result.push({ id, raters: raters.length, flags, humans, texts: textNodes.length, onImage });
  }
  await browser.close();
  return { result, missing };
}

// ---------- comparison ----------
const iou = (a, b) => { const w = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])), h = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])); const i = w * h, u = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i; return u > 0 ? i / u : 0; };
// Human boxes are usually larger than one text line, so a machine flag counts as inside a human box when most of it
// lies within it; the same rule is used between humans (either box mostly inside the other) so both comparisons match.
const inside = (a, b) => { const w = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])), h = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])); const ar = (a[2] - a[0]) * (a[3] - a[1]); return ar > 0 ? (w * h) / ar : 0; };
const same = (a, b, bar) => iou(a, b) > bar || inside(a, b) > 0.5 || inside(b, a) > 0.5;

export function compare(result, kind) {
  const three = result.filter((s) => s.raters === 3);
  // Screen level: does each rater (and the machine) say the screen has a problem of this kind? Alpha (nominal) over
  // the three humans, then over the three humans plus the machine; and Cohen-style pairwise agreement.
  const units = three.map((s) => s.humans.map((h) => (h[kind].length ? 1 : 0)));
  const withMachine = three.map((s, i) => [...units[i], s.flags[kind].length ? 1 : 0]);
  const humanAlpha = krippendorffAlpha(units, 'nominal').alpha;
  const allAlpha = krippendorffAlpha(withMachine, 'nominal').alpha;
  // Pairwise: share of agreement and kappa between each human pair, and between the machine and each human.
  const kappa = (pairs) => { const n = pairs.length, po = pairs.filter(([a, b]) => a === b).length / n; const pa = pairs.reduce((t, [a]) => t + a, 0) / n, pb = pairs.reduce((t, [, b]) => t + b, 0) / n; const pe = pa * pb + (1 - pa) * (1 - pb); return { agree: po, kappa: pe === 1 ? NaN : (po - pe) / (1 - pe), n }; };
  const hh = [], mh = [];
  for (let s = 0; s < three.length; s++) { const u = withMachine[s]; for (let i = 0; i < 3; i++) { for (let j = i + 1; j < 3; j++) hh.push([u[i], u[j]]); mh.push([u[3], u[i]]); } }
  const ciH = bootstrap(three.length, (idx) => krippendorffAlpha(idx.map((i) => units[i]), 'nominal').alpha, { reps: 1000 });
  // Location: of the human boxes of this kind, the share matched by another human's boxes of this kind, and by the
  // machine's flags; and the reverse, the share of machine flags inside some human box of this kind.
  const loc = {};
  for (const bar of [0.1, 0.3, 0.5]) {
    let hm = 0, hn = 0, mm = 0, mn = 0, fm = 0, fn = 0;
    for (const s of three) for (let i = 0; i < 3; i++) {
      const A = s.humans[i][kind];
      for (let j = 0; j < 3; j++) if (j !== i && s.humans[j][kind].length && A.length) { hn += A.length; hm += A.filter((a) => s.humans[j][kind].some((b) => same(a, b, bar))).length; }
      if (A.length && s.flags[kind].length) { mn += A.length; mm += A.filter((a) => s.flags[kind].some((f) => same(a, f.box, bar))).length; }
    }
    for (const s of three) { const H = s.humans.flatMap((h) => h[kind]); if (!H.length) continue; fn += s.flags[kind].length; fm += s.flags[kind].filter((f) => H.some((b) => same(f.box, b, bar))).length; }
    // Chance: the same matching against another, randomly drawn screen's boxes (another rater's, or the machine's).
    let seed = 17; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const other = (s) => { let o; do o = three[Math.floor(rand() * three.length)]; while (o === s); return o; };
    let hcm = 0, hcn = 0, mcm = 0, mcn = 0;
    for (const s of three) for (let i = 0; i < 3; i++) {
      const A = s.humans[i][kind]; if (!A.length) continue;
      const oh = other(s).humans.map((h) => h[kind]).find((x) => x.length); if (oh) { hcn += A.length; hcm += A.filter((a) => oh.some((b) => same(a, b, bar))).length; }
      const om = other(s).flags[kind]; if (om.length) { mcn += A.length; mcm += A.filter((a) => om.some((f) => same(a, f.box, bar))).length; }
    }
    loc[bar] = { humanByHuman: hn ? hm / hn : NaN, humanByHumanChance: hcn ? hcm / hcn : NaN, humanByMachine: mn ? mm / mn : NaN, humanByMachineChance: mcn ? mcm / mcn : NaN, machineInHuman: fn ? fm / fn : NaN };
  }
  // Consensus: a human box another human of the same screen also marked (matched at IoU > 0.3 or mostly inside), against
  // a box only one human marked. Does the machine find the shared ones more often?
  const perScreen = three.filter((s) => s.flags[kind].length).map((s) => {
    const r = { cm: 0, cn: 0, lm: 0, ln: 0 };
    for (let i = 0; i < 3; i++) for (const a of s.humans[i][kind]) {
      const shared = s.humans.some((h, j) => j !== i && h[kind].some((b) => same(a, b, 0.3)));
      const hit = s.flags[kind].some((fl) => same(a, fl.box, 0.3)) ? 1 : 0;
      if (shared) { r.cn++; r.cm += hit; } else { r.ln++; r.lm += hit; }
    }
    return r;
  });
  const gap = (rs) => { const t = rs.reduce((a, r) => ({ cm: a.cm + r.cm, cn: a.cn + r.cn, lm: a.lm + r.lm, ln: a.ln + r.ln }), { cm: 0, cn: 0, lm: 0, ln: 0 }); return { ...t, d: t.cm / t.cn - t.lm / t.ln }; };
  const t = gap(perScreen);
  const ciG = bootstrap(perScreen.length, (idx) => gap(idx.map((i) => perScreen[i])).d, { reps: 2000 });
  // Control: shared boxes may simply be larger and so easier to hit. Same count with the machine's flags taken from a
  // randomly drawn other screen; if the gap is a size effect, it shows up here too.
  let sd = 23; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const flagged = three.filter((s) => s.flags[kind].length);
  const ctrl = { cm: 0, cn: 0, lm: 0, ln: 0 };
  const ctrlPer = [];
  for (const s of flagged) { let o; do o = flagged[Math.floor(rnd() * flagged.length)]; while (o === s); const r = { cm: 0, cn: 0, lm: 0, ln: 0 }; for (let i = 0; i < 3; i++) for (const a of s.humans[i][kind]) { const shared = s.humans.some((h, j) => j !== i && h[kind].some((b) => same(a, b, 0.3))); const hit = o.flags[kind].some((fl) => same(a, fl.box, 0.3)) ? 1 : 0; if (shared) { r.cn++; r.cm += hit; } else { r.ln++; r.lm += hit; } } ctrlPer.push(r); for (const k of Object.keys(r)) ctrl[k] += r[k]; }
  // Each group corrected by its own chance rate, (found - chance) / (1 - chance); the gap between them, bootstrapped
  // over screens with the real and control counts resampled together.
  const sum = (rs) => rs.reduce((a, r) => ({ cm: a.cm + r.cm, cn: a.cn + r.cn, lm: a.lm + r.lm, ln: a.ln + r.ln }), { cm: 0, cn: 0, lm: 0, ln: 0 });
  const corrGap = (idx) => { const a = sum(idx.map((i) => perScreen[i])), c = sum(idx.map((i) => ctrlPer[i])); const k = (f, ch) => (f - ch) / (1 - ch); return k(a.cm / a.cn, c.cm / c.cn) - k(a.lm / a.ln, c.lm / c.ln); };
  const allIdx = perScreen.map((_, i) => i);
  const ciC = bootstrap(perScreen.length, corrGap, { reps: 2000 });
  const area = (b) => (b[2] - b[0]) * (b[3] - b[1]);
  const sizes = { shared: [], lone: [] };
  for (const s of flagged) for (let i = 0; i < 3; i++) for (const a of s.humans[i][kind]) (s.humans.some((h, j) => j !== i && h[kind].some((b) => same(a, b, 0.3))) ? sizes.shared : sizes.lone).push(area(a));
  const med = (xs) => xs.slice().sort((x, y) => x - y)[Math.floor(xs.length / 2)];
  const consensus = { correctedGap: corrGap(allIdx), correctedGapCI: [ciC[0], ciC[1]], chanceSharedFound: ctrl.cn ? ctrl.cm / ctrl.cn : NaN, chanceLoneFound: ctrl.ln ? ctrl.lm / ctrl.ln : NaN, medianAreaShared: med(sizes.shared), medianAreaLone: med(sizes.lone), sharedBoxes: t.cn, sharedFound: t.cn ? t.cm / t.cn : NaN, loneBoxes: t.ln, loneFound: t.ln ? t.lm / t.ln : NaN, difference: t.d, differenceCI: [ciG[0], ciG[1]] };
  return { consensus, screens: three.length, humanRate: units.flat().reduce((a, b) => a + b, 0) / units.flat().length, machineRate: three.filter((s) => s.flags[kind].length).length / three.length,
    humanAlpha, humanAlphaCI: [ciH[0], ciH[1]], alphaWithMachine: allAlpha, humanPairs: kappa(hh), machineHuman: kappa(mh), location: loc };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const { result, missing } = await run();
  const out = { screens: result.length, missing, contrast: compare(result, 'contrast'), size: compare(result, 'size'), align: compare(result, 'align'), target: compare(result, 'target') };
  writeFileSync('.internal/uicrit/machine.json', JSON.stringify({ ...out, perScreen: result.map((s) => ({ id: s.id, texts: s.texts, onImage: s.onImage, contrastFlags: s.flags.contrast.length, sizeFlags: s.flags.size.length, alignFlags: s.flags.align.length, targetFlags: s.flags.target.length })) }, null, 1));
  const f = (x, d = 3) => (x === null || x === undefined || Number.isNaN(x) ? '-' : x.toFixed(d));
  for (const k of ['contrast', 'size', 'align', 'target']) {
    const c = out[k];
    console.log(`\n${k}: ${c.screens} three-rater screens; humans name it on ${f(c.humanRate * 100, 1)}% of rater-screens, the machine flags ${f(c.machineRate * 100, 1)}% of screens`);
    console.log(`  screen level: alpha among humans ${f(c.humanAlpha)} (${f(c.humanAlphaCI[0])} to ${f(c.humanAlphaCI[1])}); with the machine as a fourth rater ${f(c.alphaWithMachine)}`);
    console.log(`  pairwise: human-human agreement ${f(c.humanPairs.agree)} kappa ${f(c.humanPairs.kappa)} (n ${c.humanPairs.n}); machine-human agreement ${f(c.machineHuman.agree)} kappa ${f(c.machineHuman.kappa)} (n ${c.machineHuman.n})`);
    console.log(`  consensus: boxes two humans marked found by the machine ${f(c.consensus.sharedFound)} of ${c.consensus.sharedBoxes}; boxes one human marked ${f(c.consensus.loneFound)} of ${c.consensus.loneBoxes}; difference ${f(c.consensus.difference)} (95% CI ${f(c.consensus.differenceCI[0])} to ${f(c.consensus.differenceCI[1])}, bootstrap over screens)`);
    console.log(`  control, machine flags from another screen: shared ${f(c.consensus.chanceSharedFound)}, lone ${f(c.consensus.chanceLoneFound)}; median box area shared ${f(c.consensus.medianAreaShared * 100, 1)}% vs lone ${f(c.consensus.medianAreaLone * 100, 1)}% of the screen`);
    console.log(`  each corrected for its own chance rate: gap ${f(c.consensus.correctedGap)} (95% CI ${f(c.consensus.correctedGapCI[0])} to ${f(c.consensus.correctedGapCI[1])})`);
    const corr = (g, ch) => (g - ch) / (1 - ch);
    for (const [bar, l] of Object.entries(c.location)) console.log(`  location IoU>${bar} or mostly inside: a human box matched by another human ${f(l.humanByHuman)} (chance ${f(l.humanByHumanChance)}, corrected ${f(corr(l.humanByHuman, l.humanByHumanChance))}), by the machine ${f(l.humanByMachine)} (chance ${f(l.humanByMachineChance)}, corrected ${f(corr(l.humanByMachine, l.humanByMachineChance))}); machine flags inside a human box ${f(l.machineInHuman)}`);
  }
  console.log(`\n${result.length} screens read, ${missing} missing from the Rico extract`);
}
