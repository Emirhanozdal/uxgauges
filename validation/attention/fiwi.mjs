// FiWI pages as JSONL in the same form as the UEyes file, with the shipped feature code.
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { cellFeatures, decodePng } from '../../dist/index.mjs';
const zip = readFileSync(process.argv[2]);
const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])); const n = zip.readUInt16LE(eocd + 10); let off = zip.readUInt32LE(eocd + 16); const files = {};
for (let i = 0; i < n; i++) { const nl = zip.readUInt16LE(off + 28), ex = zip.readUInt16LE(off + 30), cm = zip.readUInt16LE(off + 32); files[zip.toString('utf8', off + 46, off + 46 + nl)] = { size: zip.readUInt32LE(off + 20), method: zip.readUInt16LE(off + 10), local: zip.readUInt32LE(off + 42) }; off += 46 + nl + ex + cm; }
const get = (name) => { const f = files[name]; const ln = zip.readUInt16LE(f.local + 26), le = zip.readUInt16LE(f.local + 28); const s = f.local + 30 + ln + le; const d = zip.subarray(s, s + f.size); return f.method === 8 ? inflateRawSync(d) : d; };
const lines = []; const seen = new Set();
for (const s of Object.keys(files).filter((x) => x.startsWith('dataset/stimuli/') && x.endsWith('.png'))) {
  const name = s.split('/').pop(); if (seen.has(name) || !files['dataset/eyeMaps/all5/' + name]) continue; seen.add(name);
  const png = new Uint8Array(get(s)); if (Buffer.from(png).readUInt32BE(0) !== 0x89504e47) continue;
  const iw = Buffer.from(png).readUInt32BE(16), ih = Buffer.from(png).readUInt32BE(20);
  const { gw, gh, f } = cellFeatures(png, iw); const eye = decodePng(new Uint8Array(get('dataset/eyeMaps/all5/' + name)));
  const fix = new Array(gw * gh).fill(0);
  for (let y = 0; y < eye.h; y++) for (let x = 0; x < eye.w; x++) if (eye.d[(y * eye.w + x) * 3] > 0) fix[Math.min(gh - 1, Math.floor((y / eye.h) * gh)) * gw + Math.min(gw - 1, Math.floor((x / eye.w) * gw))]++;
  const enc = {}; for (const [k, v] of Object.entries(f)) enc[k] = Array.from(v);
  lines.push(JSON.stringify({ name, iw, ih, gw, gh, f: enc, fix }));
}
writeFileSync(process.argv[3], lines.join('\n') + '\n'); console.log(lines.length, 'pages');
