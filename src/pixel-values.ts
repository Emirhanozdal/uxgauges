// The screenshot metrics computed by the Rust/WebAssembly module (pixels/), turned into rule values.
import type { Measured } from './measure';

export interface PixelMetrics { width: number; height: number; contour_density: number; colourfulness: number; feature_congestion: number; subband_entropy: number }
export const PIXEL_RULES = ['h8.contour-density', 'h8.colourfulness', 'h8.feature-congestion', 'h8.subband-entropy'] as const;

export function pixelValues(m: PixelMetrics): Measured {
  const r = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;
  const at = `on the first ${m.width}×${m.height}px`;
  return {
    'h8.contour-density': { value: r(m.contour_density, 4), evidence: [`${(m.contour_density * 100).toFixed(2)}% of pixels lie on a contour ${at}`] },
    'h8.colourfulness': { value: r(m.colourfulness, 1), evidence: [`Hasler and Süsstrunk colourfulness ${m.colourfulness.toFixed(1)} ${at} (about 15 is slightly colourful, 33 moderately, 59 highly)`] },
    'h8.feature-congestion': { value: r(m.feature_congestion, 3), evidence: [`feature congestion ${m.feature_congestion.toFixed(2)} ${at}`] },
    'h8.subband-entropy': { value: r(m.subband_entropy, 3), evidence: [`subband entropy ${m.subband_entropy.toFixed(2)} ${at}`] },
  };
}
