// Per-cell features for each FiWI page, plus fixation counts per cell. Read straight from the zip.
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync, inflateRawSync } from 'node:zlib';
import { attentionPng } from '../../dist/index.mjs';
const zip = readFileSync(process.argv[2]);
const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
const n = zip.readUInt16LE(eocd + 10); let off = zip.readUInt32LE(eocd + 16);
const files = {};
for (let i = 0; i < n; i++) { const nl = zip.readUInt16LE(off + 28), ex = zip.readUInt16LE(off + 30), cm = zip.readUInt16LE(off + 32); files[zip.toString('utf8', off + 46, off + 46 + nl)] = { size: zip.readUInt32LE(off + 20), method: zip.readUInt16LE(off + 10), local: zip.readUInt32LE(off + 42) }; off += 46 + nl + ex + cm; }
const get = (name) => { const f = files[name]; const ln = zip.readUInt16LE(f.local + 26), le = zip.readUInt16LE(f.local + 28); const s = f.local + 30 + ln + le; const d = zip.subarray(s, s + f.size); return f.method === 8 ? inflateRawSync(d) : d; };
function decode(buf) {
  let p = 8, w, h, ct, pal = null, idat = [];
  while (p < buf.length) { const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len); if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; if (d[8] !== 8 || d[12]) throw new Error('unsupported'); } if (type === 'PLTE') pal = d; if (type === 'IDAT') idat.push(d); p += 12 + len; }
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct]; const raw = inflateSync(Buffer.concat(idat)); const out = new Uint8Array(w * h * ch); const stride = w * ch;
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)]; for (let x = 0; x < stride; x++) { const a = x >= ch ? out[y * stride + x - ch] : 0, b = y ? out[(y - 1) * stride + x] : 0, c = x >= ch && y ? out[(y - 1) * stride + x - ch] : 0; let v = raw[y * (stride + 1) + 1 + x]; if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; } out[y * stride + x] = v & 255; } }
  if (ct === 3) { const rgb = new Uint8Array(w * h * 3); for (let i = 0; i < w * h; i++) { rgb[i * 3] = pal[out[i] * 3]; rgb[i * 3 + 1] = pal[out[i] * 3 + 1]; rgb[i * 3 + 2] = pal[out[i] * 3 + 2]; } return { w, h, ch: 3, d: rgb }; }
  return { w, h, ch, d: out };
}
const resample = (a, W, H) => { const v = new Float64Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) v[y * W + x] = a.v[Math.min(a.h - 1, Math.floor((y + 0.5) / H * a.h)) * a.w + Math.min(a.w - 1, Math.floor((x + 0.5) / W * a.w))]; return v; };
const GW = 96;
const stimuli = [...new Set(Object.keys(files).filter((k) => k.startsWith('dataset/stimuli/') && k.endsWith('.png')))];
const out = [];
for (const s of stimuli) {
  const base = s.split('/').pop();
  if (!files['dataset/eyeMaps/all5/' + base]) continue;
  const png = get(s); if (png.readUInt32BE(0) !== 0x89504e47) continue;
  const img = decode(png), eye = decode(get('dataset/eyeMaps/all5/' + base));
  const W = img.w, H = img.h, GH = Math.round(H / (W / GW)), cw = W / GW, chh = H / GH;
  const sr = (cols) => resample(attentionPng(new Uint8Array(png), W, cols), GW, GH);
  const f = { sr48: sr(48), sr96: sr(96), sr192: sr(192) };
  const L = new Float64Array(W * H), sat = new Float64Array(W * H), A = new Float64Array(W * H), B = new Float64Array(W * H);
  for (let i = 0; i < W * H; i++) { const r = img.d[i * img.ch], g = img.d[i * img.ch + 1] ?? r, b = img.d[i * img.ch + 2] ?? r; L[i] = 0.299 * r + 0.587 * g + 0.114 * b; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); sat[i] = mx ? (mx - mn) / mx : 0; A[i] = r - g; B[i] = (r + g) / 2 - b; }
  const k = ['mean', 'std', 'edge', 'sat', 'a', 'b', 'chromaVar', 'hEdge', 'vEdge'];
  for (const name of k) f[name] = new Float64Array(GW * GH);
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
    const x0 = Math.floor(gx * cw), x1 = Math.floor((gx + 1) * cw), y0 = Math.floor(gy * chh), y1 = Math.min(H, Math.floor((gy + 1) * chh));
    let s1 = 0, s2 = 0, e = 0, st = 0, sa = 0, sb = 0, sa2 = 0, sb2 = 0, he = 0, ve = 0, m = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * W + x; const l = L[i]; s1 += l; s2 += l * l; st += sat[i]; sa += A[i]; sb += B[i]; sa2 += A[i] ** 2; sb2 += B[i] ** 2; if (x + 1 < W && y + 1 < H) { const dx = Math.abs(L[i + 1] - l), dy = Math.abs(L[i + W] - l); e += dx + dy; he += dx; ve += dy; } m++; }
    const c = gy * GW + gx, mu = s1 / m;
    f.mean[c] = mu / 255; f.std[c] = Math.sqrt(Math.max(0, s2 / m - mu * mu)) / 255; f.edge[c] = e / m / 255; f.sat[c] = st / m; f.a[c] = sa / m / 255; f.b[c] = sb / m / 255;
    f.chromaVar[c] = Math.sqrt(Math.max(0, sa2 / m - (sa / m) ** 2) + Math.max(0, sb2 / m - (sb / m) ** 2)) / 255; f.hEdge[c] = he / m / 255; f.vEdge[c] = ve / m / 255;
  }
  const fix = new Float64Array(GW * GH);
  for (let y = 0; y < eye.h; y++) for (let x = 0; x < eye.w; x++) if (eye.d[(y * eye.w + x) * eye.ch] > 0) fix[Math.min(GH - 1, Math.floor(y * H / eye.h / chh)) * GW + Math.min(GW - 1, Math.floor(x * W / eye.w / cw))]++;
  const enc = {}; for (const [kk, v] of Object.entries(f)) enc[kk] = Array.from(v, (x) => +x.toFixed(4));
  out.push({ name: base, gw: GW, gh: GH, f: enc, fix: Array.from(fix) });
}
writeFileSync(process.argv[3], JSON.stringify(out));
console.log(out.length, 'pages');
