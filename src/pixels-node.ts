// Node: load the WebAssembly pixel module from disk and measure a PNG.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyze, backgrounds, initSync } from './gen-pixels/pixels.js';
import type { PixelMetrics } from './pixel-values';

let ready = false;
const init = () => { if (!ready) { initSync({ module: readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'pixels_bg.wasm')) }); ready = true; } };
export function analyzePng(png: Uint8Array, cssWidth: number, mobile = false): PixelMetrics {
  init();
  return JSON.parse(analyze(png, cssWidth, mobile)) as PixelMetrics;
}
/** 10th, 50th and 90th percentile luminance of the pixels in each box (x, y, w, h in screenshot pixels). */
export function backgroundLuminance(png: Uint8Array, boxes: number[][]): [number, number, number][] {
  init();
  return JSON.parse(backgrounds(png, new Float64Array(boxes.flat()))) as [number, number, number][];
}
