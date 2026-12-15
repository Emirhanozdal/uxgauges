// Node: an estimate of where people look on a page, from its screenshot. Per-cell picture features (spectral residual
// saliency at three scales, brightness, texture, edges, colour) and screen position go into a model fitted to eye
// tracking on web pages. The model is data (attention-model.json), written by validation/attention/train.mjs;
// docs/attention.md has the data it was fitted to and how well it predicts fixations on pages it was not fitted to.
import { inflateSync } from 'node:zlib';
import { attentionPng } from './pixels-node';
import MODEL from './attention-model.json';

/** Grid columns; rows follow from the picture's shape (cells are square). */
export const GRID = 96;
const BASE = ['sr48', 'sr96', 'sr192', 'mean', 'std', 'edge', 'sat', 'a', 'b', 'chromaVar', 'hEdge', 'vEdge'] as const;

/**
 * logistic: weights for the picture columns, 20 radial position terms and the intercept.
 * trees: boosted trees over the picture columns, x and y; each tree as parallel arrays of feature (-1 at a leaf),
 * threshold (go left when the value is at most it), left and right child, and leaf value.
 */
export type AttentionModel =
  | { kind: 'logistic'; version: string; weights: number[] }
  | { kind: 'trees'; version: string; base: number; trees: { f: number[]; t: number[]; l: number[]; r: number[]; v: number[] }[] };
export const ATTENTION_MODEL = MODEL as unknown as AttentionModel & { trainedOn?: string[]; scores?: unknown };

/** 8-bit, non-interlaced PNG (what Chrome writes) to RGB. */
export function decodePng(buf: Uint8Array): { w: number; h: number; d: Uint8Array } {
  const b = Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength);
  let p = 8, w = 0, h = 0, ct = 0, pal: Buffer | null = null;
  const idat: Buffer[] = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString('ascii', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; if (d[8] !== 8 || d[12]) throw new Error('only 8-bit non-interlaced PNG'); }
    if (type === 'PLTE') pal = d;
    if (type === 'IDAT') idat.push(d);
    p += 12 + len;
  }
  const ch = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[ct];
  const raw = inflateSync(Buffer.concat(idat)), stride = w * ch, px = new Uint8Array(w * h * ch);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? px[y * stride + x - ch] : 0, up = y ? px[(y - 1) * stride + x] : 0, c = x >= ch && y ? px[(y - 1) * stride + x - ch] : 0;
      let v = raw[y * (stride + 1) + 1 + x];
      if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const pp = a + up - c, pa = Math.abs(pp - a), pb = Math.abs(pp - up), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      px[y * stride + x] = v & 255;
    }
  }
  const d = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    if (ct === 3 && pal) { d[i * 3] = pal[px[i] * 3]; d[i * 3 + 1] = pal[px[i] * 3 + 1]; d[i * 3 + 2] = pal[px[i] * 3 + 2]; }
    else if (ch <= 2) { d[i * 3] = d[i * 3 + 1] = d[i * 3 + 2] = px[i * ch]; }
    else { d[i * 3] = px[i * ch]; d[i * 3 + 1] = px[i * ch + 1]; d[i * 3 + 2] = px[i * ch + 2]; }
  }
  return { w, h, d };
}

/** Per-cell picture features, as fitted: rounded to four places as in the fitting data. */
export function cellFeatures(png: Uint8Array, cssWidth: number): { gw: number; gh: number; f: Record<string, Float64Array> } {
  const img = decodePng(png);
  const Wd = img.w, H = img.h, gw = GRID, cw = Wd / gw, gh = Math.round(H / cw), chh = H / gh;
  const resample = (a: { w: number; h: number; v: number[] }) => { const v = new Float64Array(gw * gh); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) v[y * gw + x] = a.v[Math.min(a.h - 1, Math.floor(((y + 0.5) / gh) * a.h)) * a.w + Math.min(a.w - 1, Math.floor(((x + 0.5) / gw) * a.w))]; return v; };
  const f: Record<string, Float64Array> = { sr48: resample(attentionPng(png, cssWidth, 48)), sr96: resample(attentionPng(png, cssWidth, 96)), sr192: resample(attentionPng(png, cssWidth, 192)) };
  for (const k of ['mean', 'std', 'edge', 'sat', 'a', 'b', 'chromaVar', 'hEdge', 'vEdge']) f[k] = new Float64Array(gw * gh);
  const n = Wd * H, L = new Float64Array(n), sat = new Float64Array(n), A = new Float64Array(n), B = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const r = img.d[i * 3], g = img.d[i * 3 + 1], bl = img.d[i * 3 + 2];
    L[i] = 0.299 * r + 0.587 * g + 0.114 * bl;
    const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl);
    sat[i] = mx ? (mx - mn) / mx : 0; A[i] = r - g; B[i] = (r + g) / 2 - bl;
  }
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    const x0 = Math.floor(gx * cw), x1 = Math.floor((gx + 1) * cw), y0 = Math.floor(gy * chh), y1 = Math.min(H, Math.floor((gy + 1) * chh));
    let s1 = 0, s2 = 0, e = 0, st = 0, sa = 0, sb = 0, sa2 = 0, sb2 = 0, he = 0, ve = 0, m = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = y * Wd + x, l = L[i];
      s1 += l; s2 += l * l; st += sat[i]; sa += A[i]; sb += B[i]; sa2 += A[i] ** 2; sb2 += B[i] ** 2;
      if (x + 1 < Wd && y + 1 < H) { const dx = Math.abs(L[i + 1] - l), dy = Math.abs(L[i + Wd] - l); e += dx + dy; he += dx; ve += dy; }
      m++;
    }
    if (!m) continue;
    const c = gy * gw + gx, mu = s1 / m, r4 = (x: number) => Math.round(x * 1e4) / 1e4;
    f.mean[c] = r4(mu / 255); f.std[c] = r4(Math.sqrt(Math.max(0, s2 / m - mu * mu)) / 255); f.edge[c] = r4(e / m / 255); f.sat[c] = r4(st / m);
    f.a[c] = r4(sa / m / 255); f.b[c] = r4(sb / m / 255);
    f.chromaVar[c] = r4(Math.sqrt(Math.max(0, sa2 / m - (sa / m) ** 2) + Math.max(0, sb2 / m - (sb / m) ** 2)) / 255);
    f.hEdge[c] = r4(he / m / 255); f.vEdge[c] = r4(ve / m / 255);
  }
  for (const k of ['sr48', 'sr96', 'sr192']) f[k] = f[k].map((x) => Math.round(x * 1e4) / 1e4);
  return { gw, gh, f };
}

function blur(v: ArrayLike<number>, gw: number, gh: number, s: number): Float64Array {
  const r = Math.ceil(3 * s), k: number[] = [];
  for (let i = -r; i <= r; i++) k.push(Math.exp(-(i * i) / (2 * s * s)));
  const pass = (src: ArrayLike<number>, hor: boolean) => {
    const o = new Float64Array(gw * gh);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      let a = 0, t = 0;
      for (let i = -r; i <= r; i++) { const xx = hor ? x + i : x, yy = hor ? y : y + i; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; a += k[i + r] * src[yy * gw + xx]; t += k[i + r]; }
      o[y * gw + x] = a / t;
    }
    return o;
  };
  return pass(pass(v, true), false);
}

/**
 * The share of fixations each cell is expected to draw, scaled so the highest is 1. `screen` is the viewport height in
 * page pixels: features are standardised over the first screen, as the fitting pages were one screen each, and the
 * position terms stay at their value at the fold below it; there the estimate halves with each further screen, a
 * choice the fitting data cannot check.
 */
export function attentionMap(png: Uint8Array, cssWidth: number, screen: number, model: AttentionModel = ATTENTION_MODEL): { w: number; h: number; v: number[] } {
  const { gw, gh, f } = cellFeatures(png, cssWidth);
  const cell = cssWidth / gw, first = Math.max(1, Math.min(gh, Math.round(screen / cell)));
  const z = (v: ArrayLike<number>) => {
    let m = 0; for (let i = 0; i < first * gw; i++) m += v[i]; m /= first * gw;
    let s = 0; for (let i = 0; i < first * gw; i++) s += (v[i] - m) ** 2; s = Math.sqrt(s / (first * gw)) || 1;
    return Float64Array.from(v, (x) => (x - m) / s);
  };
  const pic: Float64Array[] = [];
  for (const k of BASE) {
    const v = f[k], bg = blur(v, gw, gh, 6);
    pic.push(z(v), z(blur(v, gw, gh, 2)), z(Float64Array.from(v, (x, i) => Math.abs(x - bg[i]))));
  }
  const N = gw * gh, X = Float64Array.from({ length: N }, (_, c) => ((c % gw) + 0.5) / gw);
  // Position is relative to the first screen, held at the fold below it.
  const Y = Float64Array.from({ length: N }, (_, c) => Math.min(first, Math.floor(c / gw) + 0.5) / first);
  const m = model;
  let logit: Float64Array;
  if (m.kind === 'trees') {
    const cols = [...pic, X, Y];
    logit = new Float64Array(N).fill(m.base);
    for (const t of m.trees) for (let c = 0; c < N; c++) { let id = 0; while (t.f[id] >= 0) id = cols[t.f[id]][c] <= t.t[id] ? t.l[id] : t.r[id]; logit[c] += t.v[id]; }
  } else {
    const W = m.weights;
    logit = new Float64Array(N).fill(W[W.length - 1]);
    let j = 0;
    for (const col of pic) { const wj = W[j++]; for (let c = 0; c < N; c++) logit[c] += wj * col[c]; }
    for (let py = 0; py < 4; py++) for (let px = 0; px < 5; px++) {
      const cx = (px + 0.5) / 5, cy = (py + 0.5) / 4, wj = W[j++];
      for (let c = 0; c < N; c++) logit[c] += wj * Math.exp(-(((X[c] - cx) / 0.2) ** 2 + ((Y[c] - cy) / 0.25) ** 2) / 2);
    }
  }
  const p = Array.from(logit, (s, c) => { const row = Math.floor(c / gw) + 0.5; return (1 / (1 + Math.exp(-s))) * (row > first ? 0.5 ** ((row - first) / first) : 1); });
  const max = Math.max(...p);
  return { w: gw, h: gh, v: p.map((x) => Math.round((max > 0 ? x / max : 0) * 1000) / 1000) };
}
