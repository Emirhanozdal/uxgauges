// The shipped attentionMap on the FiWI pages, end to end from the PNG, against the fixations.
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { attentionMap, decodePng } from '../../dist/index.mjs';
const zip = readFileSync(process.argv[2]);
const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])); const n = zip.readUInt16LE(eocd + 10); let off = zip.readUInt32LE(eocd + 16); const files = {};
for (let i = 0; i < n; i++) { const nl = zip.readUInt16LE(off + 28), ex = zip.readUInt16LE(off + 30), cm = zip.readUInt16LE(off + 32); files[zip.toString('utf8', off + 46, off + 46 + nl)] = { size: zip.readUInt32LE(off + 20), method: zip.readUInt16LE(off + 10), local: zip.readUInt32LE(off + 42) }; off += 46 + nl + ex + cm; }
const get = (name) => { const f = files[name]; const ln = zip.readUInt16LE(f.local + 26), le = zip.readUInt16LE(f.local + 28); const s = f.local + 30 + ln + le; const d = zip.subarray(s, s + f.size); return f.method === 8 ? inflateRawSync(d) : d; };
const z = (v) => { const m = v.reduce((a, b) => a + b, 0) / v.length; const s = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1; return v.map((x) => (x - m) / s); };
let A = 0, N = 0, k = 0;
for (const s of Object.keys(files).filter((x) => x.startsWith('dataset/stimuli/') && x.endsWith('.png'))) {
  const base = s.split('/').pop(); if (!files['dataset/eyeMaps/all5/' + base]) continue;
  const png = get(s); if (png.readUInt32BE(0) !== 0x89504e47) continue;
  const iw = png.readUInt32BE(16), ih = png.readUInt32BE(20);
  const a = attentionMap(new Uint8Array(png), iw, ih); const eye = decodePng(new Uint8Array(get('dataset/eyeMaps/all5/' + base)));
  const fix = []; for (let y = 0; y < eye.h; y++) for (let x = 0; x < eye.w; x++) if (eye.d[(y * eye.w + x) * 3] > 0) fix.push(Math.min(a.h - 1, Math.floor(y * ih / eye.h / (ih / a.h))) * a.w + Math.min(a.w - 1, Math.floor(x * iw / eye.w / (iw / a.w))));
  const neg = [...a.v].sort((p, q) => p - q); let t = 0; for (const c of fix) { const v = a.v[c]; let lo = neg.findIndex((x) => x >= v); if (lo < 0) lo = neg.length; let eq = lo; while (eq < neg.length && neg[eq] === v) eq++; t += (lo + (eq - lo) / 2) / neg.length; }
  A += t / fix.length; const zz = z(a.v); N += fix.reduce((q, c) => q + zz[c], 0) / fix.length; k++;
}
console.log(k, 'page files', 'AUC', (A / k).toFixed(3), 'NSS', (N / k).toFixed(3));
