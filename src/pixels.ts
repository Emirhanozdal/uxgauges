// Pixel metrics on a screenshot of the first screen. Definitions follow Aalto Interface Metrics
// (https://github.com/aalto-ui/aim, MIT licence, Copyright (c) Aalto University), re-implemented for the browser.

export interface Pixels { data: Uint8ClampedArray; width: number; height: number }

/** Decode a screenshot data URL in the page, scaled to CSS pixels: a high-density screen gives a larger picture. */
export async function readShot(dataUrl: string, width = innerWidth): Promise<Pixels> {
  // Decoded by hand rather than fetched: a page's Content-Security-Policy can forbid fetching data: URLs.
  const comma = dataUrl.indexOf(','), bin = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const bitmap = await createImageBitmap(new Blob([bytes], { type: dataUrl.slice(5, comma).split(';')[0] || 'image/png' }));
  const scale = bitmap.width > width * 1.1 ? width / bitmap.width : 1;
  const w = Math.round(bitmap.width * scale), h = Math.round(bitmap.height * scale);
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  return { data: img.data, width: img.width, height: img.height };
}

/** Hasler and Süsstrunk (2003) colourfulness, as AIM cp6 computes it (with absolute opponent differences, as AIM does). */
export function colourfulness({ data }: Pixels): number {
  const n = data.length / 4;
  let sRg = 0, sYb = 0, qRg = 0, qYb = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const rg = Math.abs(r - g), yb = Math.abs(0.5 * (r + g) - b);
    sRg += rg; sYb += yb; qRg += rg * rg; qYb += yb * yb;
  }
  const mRg = sRg / n, mYb = sYb / n;
  const sdRg = Math.sqrt(Math.max(0, qRg / n - mRg * mRg)), sdYb = Math.sqrt(Math.max(0, qYb / n - mYb * mYb));
  return Math.sqrt(sdRg ** 2 + sdYb ** 2) + 0.3 * Math.sqrt(mRg ** 2 + mYb ** 2);
}

/** 8-bit luminance the way PIL's convert('L') rounds it. */
function grey({ data, width, height }: Pixels): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let i = 0, j = 0; j < out.length; i += 4, j++) out[j] = (data[i] * 19595 + data[i + 1] * 38470 + data[i + 2] * 7471 + 0x8000) >> 16;
  return out;
}

/** OpenCV GaussianBlur with ksize (0, 0) and sigma 2 on 8-bit input: a 13-tap kernel, reflect-101 borders. */
function blur(src: Uint8Array, w: number, h: number, sigma = 2): Uint8Array {
  const size = (Math.round(sigma * 3 * 2 + 1) | 1), half = size >> 1;
  const k = Array.from({ length: size }, (_, i) => Math.exp(-((i - half) ** 2) / (2 * sigma * sigma)));
  const sum = k.reduce((a, b) => a + b, 0);
  for (let i = 0; i < size; i++) k[i] /= sum;
  const reflect = (i: number, n: number) => { if (n === 1) return 0; while (i < 0 || i >= n) i = i < 0 ? -i : 2 * n - 2 - i; return i; };
  const tmp = new Float32Array(w * h), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0;
    for (let i = 0; i < size; i++) v += k[i] * src[y * w + reflect(x + i - half, w)];
    tmp[y * w + x] = v;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0;
    for (let i = 0; i < size; i++) v += k[i] * tmp[reflect(y + i - half, h) * w + x];
    out[y * w + x] = Math.min(255, Math.max(0, Math.round(v)));
  }
  return out;
}

/** OpenCV Canny (3×3 Sobel, L1 gradient, hysteresis over 8 neighbours). Returns the edge mask. */
export function canny(img: Uint8Array, w: number, h: number, low: number, high: number): Uint8Array {
  const mag = new Int32Array(w * h), dx = new Int32Array(w * h), dy = new Int32Array(w * h);
  const at = (x: number, y: number) => img[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const gx = -at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1) + at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1);
    const gy = -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) + at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1);
    const i = y * w + x;
    dx[i] = gx; dy[i] = gy; mag[i] = Math.abs(gx) + Math.abs(gy);
  }
  // 0 not an edge, 1 weak candidate, 2 strong
  const state = new Uint8Array(w * h);
  const TG22 = 0.4142135623730951;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, m = mag[i];
    if (m <= low) continue;
    const ax = Math.abs(dx[i]), ay = Math.abs(dy[i]);
    let a: number, b: number;
    if (ay < ax * TG22) { a = mag[i - 1]; b = mag[i + 1]; } // horizontal gradient
    else if (ay > ax / TG22) { a = mag[i - w]; b = mag[i + w]; } // vertical gradient
    else { const s = (dx[i] ^ dy[i]) < 0 ? -1 : 1; a = mag[i - w - s]; b = mag[i + w + s]; if (!(m > a && m > b)) continue; state[i] = m > high ? 2 : 1; continue; } // diagonal
    if (m > a && m >= b) state[i] = m > high ? 2 : 1;
  }
  const out = new Uint8Array(w * h), stack: number[] = [];
  for (let i = 0; i < state.length; i++) if (state[i] === 2 && !out[i]) { out[i] = 1; stack.push(i); }
  while (stack.length) {
    const i = stack.pop()!;
    for (const d of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) { const j = i + d; if (state[j] === 1 && !out[j]) { out[j] = 1; stack.push(j); } }
  }
  return out;
}

/** AIM m4 contour density: the share of pixels on a Canny contour after a sigma 2 Gaussian blur. */
export function contourDensity(p: Pixels, [low, high]: [number, number]): number {
  const edges = canny(blur(grey(p), p.width, p.height), p.width, p.height, low, high);
  let n = 0;
  for (let i = 0; i < edges.length; i++) n += edges[i];
  return n / edges.length;
}
