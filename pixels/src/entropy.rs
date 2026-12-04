// AIM m7 subband entropy: Shannon entropy of the bands of a frequency-domain steerable pyramid (pyrtools
// SteerablePyramidFreq, height 3, order 3), over L and, weighted 1/16, over a and b.
use crate::image::Plane;
use rustfft::{num_complex::Complex64 as C, FftPlanner};
use std::f64::consts::PI;

struct Grid {
    w: usize,
    h: usize,
    d: Vec<C>,
}

fn fft2(g: &mut Grid, planner: &mut FftPlanner<f64>, inverse: bool) {
    let row = if inverse { planner.plan_fft_inverse(g.w) } else { planner.plan_fft_forward(g.w) };
    for r in g.d.chunks_mut(g.w) {
        row.process(r);
    }
    let col = if inverse { planner.plan_fft_inverse(g.h) } else { planner.plan_fft_forward(g.h) };
    let mut line = vec![C::new(0.0, 0.0); g.h];
    for x in 0..g.w {
        for y in 0..g.h {
            line[y] = g.d[y * g.w + x];
        }
        col.process(&mut line);
        for y in 0..g.h {
            g.d[y * g.w + x] = line[y];
        }
    }
    if inverse {
        let n = (g.w * g.h) as f64;
        for v in g.d.iter_mut() {
            *v /= n;
        }
    }
}

/// numpy fftshift (forward = true) or ifftshift.
fn shift<T: Copy>(d: &[T], w: usize, h: usize, forward: bool) -> Vec<T> {
    let (sx, sy) = if forward { (w / 2, h / 2) } else { (w - w / 2, h - h / 2) };
    let mut out = d.to_vec();
    for y in 0..h {
        for x in 0..w {
            out[((y + sy) % h) * w + (x + sx) % w] = d[y * w + x];
        }
    }
    out
}

/// pyrtools pointOp: linear interpolation in a lookup table, extrapolating from the end segments; C (int) truncation.
fn point_op(v: f64, lut: &[f64], origin: f64, inc: f64) -> f64 {
    let pos = (v - origin) / inc;
    let mut i = pos as i64; // truncates toward zero, like the C cast
    let max = lut.len() as i64 - 2;
    if i < 0 { i = 0 } else if i > max { i = max }
    let i = i as usize;
    lut[i] + (lut[i + 1] - lut[i]) * (pos - i as f64)
}

/// pyrtools rcosFn(width 1, position -0.5, values (0, 1)).
fn rcos() -> (Vec<f64>, Vec<f64>) {
    let sz = 256i64;
    let xs: Vec<f64> = (-sz - 1..2).map(|i| PI * i as f64 / (2.0 * sz as f64)).collect();
    let mut y: Vec<f64> = xs.iter().map(|x| x.cos().powi(2)).collect();
    y[0] = y[1];
    y[sz as usize + 2] = y[sz as usize + 1];
    let x: Vec<f64> = xs.iter().map(|x| -0.5 + (2.0 / PI) * (x + PI / 4.0)).collect();
    (x, y)
}

/// The bands of the pyramid: high-pass residual, 3 scales × 4 orientations, low-pass residual.
fn bands(img: &Plane, planner: &mut FftPlanner<f64>) -> Vec<Vec<f64>> {
    let (h, w) = (img.h, img.w);
    let mut out = Vec::new();
    let ctr = |n: usize| ((n as f64 + 0.5) / 2.0).ceil() as usize;
    let mut log_rad = vec![0.0; w * h];
    let mut angle = vec![0.0; w * h];
    for y in 0..h {
        for x in 0..w {
            let xr = -1.0 + 2.0 * x as f64 / w as f64;
            let yr = -1.0 + 2.0 * y as f64 / h as f64;
            angle[y * w + x] = yr.atan2(xr);
            log_rad[y * w + x] = (xr * xr + yr * yr).sqrt();
        }
    }
    let (cy, cx) = (ctr(h), ctr(w));
    log_rad[(cy - 1) * w + cx - 1] = log_rad[(cy - 1) * w + cx - 2];
    for v in log_rad.iter_mut() {
        *v = v.log2();
    }
    let (mut xr, yr0) = rcos();
    let yr: Vec<f64> = yr0.iter().map(|v| v.sqrt()).collect();
    let yir: Vec<f64> = yr.iter().map(|v| (1.0 - v * v).sqrt()).collect();
    let inc = xr[1] - xr[0];
    let mut g = Grid { w, h, d: img.d.iter().map(|&v| C::new(v, 0.0)).collect() };
    fft2(&mut g, planner, false);
    let imdft = shift(&g.d, w, h, true);
    let inverse_real = |d: Vec<C>, w: usize, h: usize, planner: &mut FftPlanner<f64>| {
        let mut g = Grid { w, h, d: shift(&d, w, h, false) };
        fft2(&mut g, planner, true);
        g.d.iter().map(|c| c.re).collect::<Vec<f64>>()
    };
    let hi0: Vec<C> = imdft.iter().zip(&log_rad).map(|(c, &r)| c * point_op(r, &yr, xr[0], inc)).collect();
    out.push(inverse_real(hi0, w, h, planner));
    let mut lodft: Vec<C> = imdft.iter().zip(&log_rad).map(|(c, &r)| c * point_op(r, &yir, xr[0], inc)).collect();
    let (mut lw, mut lh) = (w, h);
    let order = 3i32;
    let nor = 4usize;
    let lut = 1024i64;
    let xcosn: Vec<f64> = (-(2 * lut + 1)..(lut + 2)).map(|i| PI * i as f64 / lut as f64).collect();
    let konst = (2f64.powi(2 * order) * 36.0) / (nor as f64 * 720.0); // 2^(2·3)·(3!)² / (4·6!)
    let ycosn: Vec<f64> = xcosn.iter().map(|x| konst.sqrt() * x.cos().powi(order)).collect();
    let rot = C::new(0.0, -1.0).powi(order); // (-1j) ** order
    for _ in 0..3 {
        for v in xr.iter_mut() {
            *v -= 1.0;
        }
        let himask: Vec<f64> = log_rad.iter().map(|&r| point_op(r, &yr, xr[0], inc)).collect();
        for b in 0..nor {
            let origin = xcosn[0] + PI * b as f64 / nor as f64;
            let band: Vec<C> = (0..lodft.len()).map(|k| rot * lodft[k] * point_op(angle[k], &ycosn, origin, xcosn[1] - xcosn[0]) * himask[k]).collect();
            out.push(inverse_real(band, lw, lh, planner));
        }
        let (cy, cx) = (ctr(lh), ctr(lw));
        let (dh, dw) = (((lh as f64 - 0.5) / 2.0).ceil() as usize, ((lw as f64 - 0.5) / 2.0).ceil() as usize);
        let (sy, sx) = (cy - ((dh as f64 + 0.5) / 2.0).ceil() as usize, cx - ((dw as f64 + 0.5) / 2.0).ceil() as usize);
        let crop = |d: &[f64]| -> Vec<f64> { (0..dh).flat_map(|y| d[(sy + y) * lw + sx..(sy + y) * lw + sx + dw].to_vec()).collect() };
        log_rad = crop(&log_rad);
        angle = crop(&angle);
        lodft = (0..dh).flat_map(|y| lodft[(sy + y) * lw + sx..(sy + y) * lw + sx + dw].to_vec()).collect();
        lw = dw;
        lh = dh;
        let yir2: Vec<f64> = yr.iter().map(|v| (1.0 - v * v).sqrt().abs()).collect();
        for k in 0..lodft.len() {
            lodft[k] *= point_op(log_rad[k], &yir2, xr[0], inc);
        }
    }
    out.push(inverse_real(lodft, lw, lh, planner));
    out
}

/// AIM's entropy(): ceil(sqrt(n)) bins over [min, max] (numpy histogram edges), np.digitize assignment, natural log.
pub fn entropy(x: &[f64]) -> f64 {
    let n = x.len();
    let nbins = (n as f64).sqrt().ceil() as usize;
    if nbins <= 1 {
        return 0.0;
    }
    let (mut lo, mut hi) = x.iter().fold((f64::INFINITY, f64::NEG_INFINITY), |(a, b), &v| (a.min(v), b.max(v)));
    if lo == hi {
        lo -= 0.5;
        hi += 0.5;
    }
    let step = (hi - lo) / (nbins - 1) as f64;
    let mut edges: Vec<f64> = (0..nbins).map(|i| i as f64 * step + lo).collect();
    edges[nbins - 1] = hi;
    let mut hist = vec![0u64; nbins];
    for &v in x {
        let idx = edges.partition_point(|&e| e <= v); // np.digitize, right=False
        if idx >= 1 {
            hist[idx - 1] += 1;
        }
    }
    let total: u64 = hist.iter().sum();
    hist.iter().filter(|&&c| c > 0).map(|&c| { let p = c as f64 / total as f64; -p * p.ln() }).sum()
}

pub fn subband_entropy(l: &Plane, a: &Plane, b: &Plane) -> f64 {
    let mut planner = FftPlanner::new();
    let mean_entropy = |p: &Plane, planner: &mut FftPlanner<f64>| { let bs = bands(p, planner); bs.iter().map(|b| entropy(b)).sum::<f64>() / bs.len() as f64 };
    let mut se = mean_entropy(l, &mut planner);
    for c in [a, b] {
        let (lo, hi) = c.d.iter().fold((f64::INFINITY, f64::NEG_INFINITY), |(x, y), &v| (x.min(v), y.max(v)));
        let p = if hi - lo < 0.008 { c.map(|_| 0.0) } else { c.clone() };
        se += 0.0625 * mean_entropy(&p, &mut planner);
    }
    se / (1.0 + 2.0 * 0.0625)
}
