// Browsers and extension pages: load the WebAssembly pixel module from a URL and measure a PNG.
// Run it in a page you control (an extension page, say): a site's Content-Security-Policy may forbid WebAssembly.
import init, { analyze } from './gen-pixels/pixels.js';
import type { PixelMetrics } from './pixel-values';
export { pixelValues, PIXEL_RULES } from './pixel-values';
export type { PixelMetrics } from './pixel-values';

let ready: Promise<unknown> | null = null;
export async function analyzePng(png: Uint8Array, cssWidth: number, wasmUrl: string | URL, mobile = false): Promise<PixelMetrics> {
  ready ??= init({ module_or_path: wasmUrl });
  await ready;
  return JSON.parse(analyze(png, cssWidth, mobile)) as PixelMetrics;
}
