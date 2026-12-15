// Spectral residual attention vs FiWI fixations (Shen and Zhao 2014), read straight from the stored zip.
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync, inflateRawSync } from 'node:zlib';
import { attentionPng } from '../../dist/index.mjs';
const zip = readFileSync(process.argv[2]);
// central directory
let eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
const n = zip.readUInt16LE(eocd + 10); let off = zip.readUInt32LE(eocd + 16);
const files = {};
for (let i = 0; i < n; i++) {
  const nameLen = zip.readUInt16LE(off + 28), extra = zip.readUInt16LE(off + 30), comm = zip.readUInt16LE(off + 32);
  const size = zip.readUInt32LE(off + 20), method = zip.readUInt16LE(off + 10), local = zip.readUInt32LE(off + 42);
  const name = zip.toString('utf8', off + 46, off + 46 + nameLen);
  files[name] = { size, method, local }; off += 46 + nameLen + extra + comm;
}
const get = (name) => { const f = files[name]; const ln = zip.readUInt16LE(f.local + 26), le = zip.readUInt16LE(f.local + 28); const s = f.local + 30 + ln + le; const d = zip.subarray(s, s + f.size); return f.method === 8 ? inflateRawSync(d) : d; };
// minimal PNG decode, 8-bit greyscale or rgb(a), non-interlaced
function decode(buf) {
  let p = 8, w, h, ct, idat = [];
  while (p < buf.length) { const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len); if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; if (d[8] !== 8 || d[12]) throw new Error('unsupported'); } if (type === 'IDAT') idat.push(d); p += 12 + len; }
  const ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[ct]; const raw = inflateSync(Buffer.concat(idat)); const out = new Uint8Array(w * h * ch); const stride = w * ch;
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)]; for (let x = 0; x < stride; x++) { const a = x >= ch ? out[y * stride + x - ch] : 0, b = y ? out[(y - 1) * stride + x] : 0, c = x >= ch && y ? out[(y - 1) * stride + x - ch] : 0; let v = raw[y * (stride + 1) + 1 + x]; if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; } out[y * stride + x] = v & 255; } }
  return { w, h, ch, d: out };
}
const stimuli = Object.keys(files).filter((k) => k.startsWith('dataset/stimuli/') && k.endsWith('.png'));
const rows = [];
for (const s of stimuli) {
  const base = s.split('/').pop();
  const eye = files['dataset/eyeMaps/all5/' + base] ? decode(get('dataset/eyeMaps/all5/' + base)) : null;
  if (!eye) continue;
  const png = get(s);
  if (png.readUInt32BE(0) !== 0x89504e47) { console.log('not a PNG:', base, png.subarray(0, 4).toString('hex')); continue; }
  const iw = png.readUInt32BE(16);
  const ih = png.readUInt32BE(20);
  const a = attentionPng(new Uint8Array(png), iw, 96);
  // fixations: nonzero pixels of the eye map, scaled to the stimulus size, then to grid cells
  const fx = [];
  for (let y = 0; y < eye.h; y++) for (let x = 0; x < eye.w; x++) if (eye.d[(y * eye.w + x) * eye.ch] > 0) fx.push([x * iw / eye.w, y * ih / eye.h]);
  rows.push({ name: base, iw, ih, gw: a.w, gh: a.h, sr: a.v, fx });
}
writeFileSync(process.argv[3], JSON.stringify(rows));
console.log(rows.length, 'images', rows.reduce((t, r) => t + r.fx.length, 0), 'fixation pixels');
