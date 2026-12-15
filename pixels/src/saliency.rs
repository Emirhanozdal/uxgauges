// Spectral residual saliency: X. Hou and L. Zhang, "Saliency Detection: A Spectral Residual Approach", CVPR 2007.
// The log amplitude spectrum of an image, minus its local average, keeps what stands out from the image's usual
// statistics; transformed back with the original phase, it marks the regions that draw the eye first.

use crate::image::{grey, Rgb};

#[derive(Clone, Copy)]
struct C(f64, f64);

fn dft(v: &[C], inverse: bool) -> Vec<C> {
    let n = v.len();
    let s = if inverse { 1.0 } else { -1.0 };
    let (cos, sin): (Vec<f64>, Vec<f64>) = (0..n).map(|k| { let a = s * 2.0 * std::f64::consts::PI * k as f64 / n as f64; (a.cos(), a.sin()) }).unzip();
    (0..n)
        .map(|k| {
            let (mut re, mut im) = (0.0, 0.0);
            for (j, x) in v.iter().enumerate() {
                let t = (k * j) % n;
                re += x.0 * cos[t] - x.1 * sin[t];
                im += x.0 * sin[t] + x.1 * cos[t];
            }
            if inverse { C(re / n as f64, im / n as f64) } else { C(re, im) }
        })
        .collect()
}

fn dft2(d: &mut [C], w: usize, h: usize, inverse: bool) {
    for y in 0..h {
        let row = dft(&d[y * w..(y + 1) * w], inverse);
        d[y * w..(y + 1) * w].copy_from_slice(&row);
    }
    for x in 0..w {
        let col: Vec<C> = (0..h).map(|y| d[y * w + x]).collect();
        for (y, c) in dft(&col, inverse).into_iter().enumerate() { d[y * w + x] = c; }
    }
}

fn blur(p: &[f64], w: usize, h: usize, sigma: f64) -> Vec<f64> {
    let r = (sigma * 3.0).ceil() as isize;
    let k: Vec<f64> = (-r..=r).map(|i| (-(i * i) as f64 / (2.0 * sigma * sigma)).exp()).collect();
    let pass = |src: &[f64], horizontal: bool| -> Vec<f64> {
        let mut out = vec![0.0; w * h];
        for y in 0..h {
            for x in 0..w {
                let (mut s, mut t) = (0.0, 0.0);
                for (i, kv) in k.iter().enumerate() {
                    let o = i as isize - r;
                    let (xx, yy) = if horizontal { (x as isize + o, y as isize) } else { (x as isize, y as isize + o) };
                    if xx < 0 || yy < 0 || xx >= w as isize || yy >= h as isize { continue; }
                    s += kv * src[yy as usize * w + xx as usize];
                    t += kv;
                }
                out[y * w + x] = s / t;
            }
        }
        out
    };
    pass(&pass(p, true), false)
}

/// Saliency of `img` on a grid `cols` cells across, rows in proportion; values 0 to 1, row by row.
pub fn spectral_residual(img: &Rgb, cols: usize) -> (usize, usize, Vec<f64>) {
    let g = grey(img);
    let w = cols.min(img.w).max(1);
    let cell = img.w as f64 / w as f64;
    let h = ((img.h as f64 / cell).round() as usize).max(1);
    let mut d = vec![C(0.0, 0.0); w * h];
    for y in 0..h {
        for x in 0..w {
            let (x0, x1) = ((x as f64 * cell) as usize, (((x + 1) as f64 * cell) as usize).min(img.w));
            let (y0, y1) = ((y as f64 * cell) as usize, (((y + 1) as f64 * cell) as usize).min(img.h));
            let (mut s, mut n) = (0.0, 0usize);
            for yy in y0..y1.max(y0 + 1).min(img.h) { for xx in x0..x1.max(x0 + 1) { s += g[yy * img.w + xx] as f64; n += 1; } }
            d[y * w + x] = C(if n > 0 { s / n as f64 / 255.0 } else { 0.0 }, 0.0);
        }
    }
    dft2(&mut d, w, h, false);
    let amp: Vec<f64> = d.iter().map(|c| (c.0 * c.0 + c.1 * c.1).sqrt().max(1e-9).ln()).collect();
    // The 3x3 local average of the log spectrum, wrapping at the edges as the spectrum does.
    let avg = |x: usize, y: usize| { let mut s = 0.0; for dy in [h - 1, 0, 1] { for dx in [w - 1, 0, 1] { s += amp[((y + dy) % h) * w + (x + dx) % w]; } } s / 9.0 };
    let mut r = vec![C(0.0, 0.0); w * h];
    for y in 0..h {
        for x in 0..w {
            let i = y * w + x;
            let mag = (amp[i] - avg(x, y)).exp();
            let ph = d[i].1.atan2(d[i].0);
            r[i] = C(mag * ph.cos(), mag * ph.sin());
        }
    }
    dft2(&mut r, w, h, true);
    let s: Vec<f64> = r.iter().map(|c| c.0 * c.0 + c.1 * c.1).collect();
    let s = blur(&s, w, h, 2.5 * w as f64 / 64.0);
    let max = s.iter().cloned().fold(0.0, f64::max);
    (w, h, s.into_iter().map(|v| if max > 0.0 { v / max } else { 0.0 }).collect())
}
