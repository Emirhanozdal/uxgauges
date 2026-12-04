// Node: load the WebAssembly pixel module from disk and measure a PNG.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyze, initSync } from './gen-pixels/pixels.js';
import type { PixelMetrics } from './pixel-values';

let ready = false;
export function analyzePng(png: Uint8Array, cssWidth: number, mobile = false): PixelMetrics {
  if (!ready) { initSync({ module: readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'pixels_bg.wasm')) }); ready = true; }
  return JSON.parse(analyze(png, cssWidth, mobile)) as PixelMetrics;
}
