// UEyes screens (Jiang et al. 2023): per-screen features and fixations, each file fetched by range from the 12.9 GB
// archive and not kept. Run from a work directory holding types.csv (UEyes_dataset/image_types.csv), after
// ueyes-list.mjs has written ueyes-files.json. Shard with: node ueyes.mjs 4 0 (and 4 1, 4 2, 4 3 alongside).
// Web pages by default; UEYES_CATEGORY=mobile for the phone screens (JPEG, converted with macOS sips).
// UEYES_WIDTH=390 scales screens to that width first, as the report takes phone pictures at 390 CSS pixels.
import { appendFileSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { member } from './ueyes-zip.mjs';
import { execFileSync } from 'node:child_process';
// JPEG members become PNG through macOS sips; a JPEG fixation map is thresholded, as compression smears its dots.
const asPng = (b, width = 0) => { if (!width && (b[0] !== 0xff || b[1] !== 0xd8)) return b; const a = `tmp-${process.pid}.jpg`, o = `tmp-${process.pid}.png`; writeFileSync(a, b); execFileSync('sips', ['-s', 'format', 'png', ...(width ? ['--resampleWidth', String(width)] : []), a, '--out', o], { stdio: 'ignore' }); const r = readFileSync(o); rmSync(a); rmSync(o); return r; };
import { attentionMap, cellFeatures, decodePng } from '../../dist/index.mjs';
const CAT = process.env.UEYES_CATEGORY || 'web', WIDTH = Number(process.env.UEYES_WIDTH || 0);
const pre = (CAT === 'web' ? 'ueyes-feat' : `ueyes-${CAT}-feat`) + (WIDTH ? `-w${WIDTH}` : '');
const types = readFileSync('types.csv', 'utf8').split(/\r?\n/).slice(1).filter(Boolean).map((l) => l.split(';')).filter((x) => x[1] === CAT);
const [K, k] = [Number(process.argv[2] ?? 1), Number(process.argv[3] ?? 0)];
const out = K > 1 ? `${pre}-${k}.jsonl` : `${pre}.jsonl`;
const done = new Set(readdirSync('.').filter((f) => new RegExp(`^${pre}(-\\d+)?\\.jsonl$`).test(f)).flatMap((f) => readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l).name; } catch { return ''; } })));
for (const [i, [name, , block, split]] of types.entries()) {
  if (done.has(name) || i % K !== k) continue;
  try {
    const png = new Uint8Array(asPng(member('UEyes_dataset/images/' + name), WIDTH));
    const fmRaw = member('UEyes_dataset/saliency_maps/fixmaps_7s/' + name), cut = fmRaw[0] === 0xff ? 127 : 0;
    const fm = decodePng(new Uint8Array(asPng(fmRaw)));
    const iw = Buffer.from(png).readUInt32BE(16), ih = Buffer.from(png).readUInt32BE(20);
    const { gw, gh, f } = cellFeatures(png, iw);
    const map = attentionMap(png, iw, ih);
    const fix = new Array(gw * gh).fill(0);
    for (let y = 0; y < fm.h; y++) for (let x = 0; x < fm.w; x++) if (fm.d[(y * fm.w + x) * 3] > cut) fix[Math.min(gh - 1, Math.floor((y / fm.h) * gh)) * gw + Math.min(gw - 1, Math.floor((x / fm.w) * gw))]++;
    const enc = {}; for (const [k, v] of Object.entries(f)) enc[k] = Array.from(v);
    appendFileSync(out, JSON.stringify({ name, block, split, iw, ih, gw, gh, f: enc, fix, map: map.v }) + '\n');
  } catch (e) { console.log('skip', name, e.message); }
}
console.log('done');
