// AIM m8 feature congestion (Rosenholtz, Li and Nakano 2007), following image_visual_clutter_utils.py and
// m8_feature_congestion.py of the aim2 branch step by step. Convolutions are MATLAB-style 'same' convolutions.
use crate::image::Plane;
use crate::kernels;

/// Python's round(): halves go to the even neighbour.
pub fn py_round(x: f64) -> isize {
    let r = x.round();
    if (x - x.trunc()).abs() == 0.5 && (r as isize) % 2 != 0 { (r - x.signum()) as isize } else { r as isize }
}

#[inline]
pub fn reflect101(i: isize, n: usize) -> usize {
    let n = n as isize;
    if n == 1 {
        return 0;
    }
    let mut i = i;
    while i < 0 || i >= n {
        i = if i < 0 { -i } else { 2 * n - 2 - i };
    }
    i as usize
}

/// RRgaussfilter1D: a normalised Gaussian of 2*half+1 taps.
pub fn gauss1d(half: isize, sigma: f64, center: f64) -> Vec<f64> {
    let k: Vec<f64> = (-half..=half).map(|x| (-((x as f64 - center).powi(2)) / (2.0 * sigma * sigma)).exp()).collect();
    let s: f64 = k.iter().sum();
    k.iter().map(|v| v / s).collect()
}

#[derive(Clone, Copy, PartialEq)]
pub enum Axis {
    X,
    Y,
}

/// One-dimensional 'same' convolution along an axis. `border`: None pads with zeros, Some(()) reflects (reflect-101).
fn conv1(p: &Plane, k: &[f64], axis: Axis, reflect: bool) -> Plane {
    let c = (k.len() / 2) as isize;
    let mut out = Plane::new(p.w, p.h);
    let (len, other) = if axis == Axis::X { (p.w, p.h) } else { (p.h, p.w) };
    let mut line = vec![0.0; len];
    for o in 0..other {
        for i in 0..len {
            line[i] = if axis == Axis::X { p.d[o * p.w + i] } else { p.d[i * p.w + o] };
        }
        let n = k.len();
        for i in 0..len {
            let mut v = 0.0;
            if i as isize - c >= 0 && i + (n - 1 - c as usize) < len {
                // interior: every tap lands inside the line (true convolution: tap j reads i + c - j)
                let base = i + c as usize;
                for j in 0..n {
                    v += k[j] * line[base - j];
                }
            } else {
                for (j, &kv) in k.iter().enumerate() {
                    let s = i as isize - (j as isize - c);
                    let s = if s >= 0 && (s as usize) < len { s as usize } else if reflect { reflect101(s, len) } else { continue };
                    v += kv * line[s];
                }
            }
            if axis == Axis::X { out.d[o * p.w + i] = v } else { out.d[i * p.w + o] = v }
        }
    }
    out
}

/// filt2 with the 'odd' border: reflect-101 padding, then convolution.
pub fn filt2(p: &Plane, k: &[f64], axis: Axis) -> Plane {
    conv1(p, k, axis, true)
}

/// RRoverlapconv: zero-padded convolution renormalised by how much of the kernel overlapped the image.
pub fn overlapconv(p: &Plane, k: &[f64], axis: Axis) -> Plane {
    let mut num = conv1(p, k, axis, false);
    // The overlap sum depends only on the position along the axis, so it is one line, not a whole image.
    let len = if axis == Axis::X { p.w } else { p.h };
    let c = (k.len() / 2) as isize;
    let den: Vec<f64> = (0..len).map(|i| k.iter().enumerate().filter(|(j, _)| { let s = i as isize - (*j as isize - c); s >= 0 && (s as usize) < len }).map(|(_, v)| v).sum()).collect();
    let s: f64 = k.iter().sum();
    for y in 0..p.h {
        for x in 0..p.w {
            let d = den[if axis == Axis::X { x } else { y }];
            num.d[y * p.w + x] = s * num.d[y * p.w + x] / d;
        }
    }
    num
}

/// The four orientation filters at once: reflect-101 padding, one forward FFT, four products, four inverse FFTs.
/// The same convolution as filt2_2d, computed in the frequency domain.
fn filt2_2d_fft(p: &Plane, ks: [&[f64]; 4], n: usize) -> Vec<Plane> {
    use rustfft::{num_complex::Complex64 as C, FftPlanner};
    let c = n / 2;
    let (pw, ph) = (p.w + 2 * c, p.h + 2 * c);
    let mut planner = FftPlanner::<f64>::new();
    let (fw, iw) = (planner.plan_fft_forward(pw), planner.plan_fft_inverse(pw));
    let (fh, ih) = (planner.plan_fft_forward(ph), planner.plan_fft_inverse(ph));
    let fft2 = |d: &mut Vec<C>, row: &std::sync::Arc<dyn rustfft::Fft<f64>>, col: &std::sync::Arc<dyn rustfft::Fft<f64>>| {
        for r in d.chunks_mut(pw) { row.process(r); }
        let mut line = vec![C::new(0.0, 0.0); ph];
        for x in 0..pw {
            for y in 0..ph { line[y] = d[y * pw + x]; }
            col.process(&mut line);
            for y in 0..ph { d[y * pw + x] = line[y]; }
        }
    };
    let mut img: Vec<C> = vec![C::new(0.0, 0.0); pw * ph];
    for y in 0..ph {
        for x in 0..pw {
            let sy = reflect101(y as isize - c as isize, p.h);
            let sx = reflect101(x as isize - c as isize, p.w);
            img[y * pw + x] = C::new(p.d[sy * p.w + sx], 0.0);
        }
    }
    fft2(&mut img, &fw, &fh);
    ks.iter().map(|k| {
        // The kernel placed with its centre at the origin (circularly), so the product is a centred convolution.
        let mut kk: Vec<C> = vec![C::new(0.0, 0.0); pw * ph];
        for i in 0..n {
            for j in 0..n {
                let y = (i as isize - c as isize).rem_euclid(ph as isize) as usize;
                let x = (j as isize - c as isize).rem_euclid(pw as isize) as usize;
                kk[y * pw + x] = C::new(k[i * n + j], 0.0);
            }
        }
        fft2(&mut kk, &fw, &fh);
        for (a, b) in kk.iter_mut().zip(&img) { *a *= b; }
        fft2(&mut kk, &iw, &ih);
        let norm = (pw * ph) as f64;
        let mut out = Plane::new(p.w, p.h);
        for y in 0..p.h {
            for x in 0..p.w {
                out.d[y * p.w + x] = kk[(y + c) * pw + x + c].re / norm;
            }
        }
        out
    }).collect()
}

/// filt2 with a 2-D kernel (n×n, row-major), reflect-101 borders, true convolution.
#[allow(dead_code)]
fn filt2_2d(p: &Plane, k: &[f64], n: usize) -> Plane {
    let c = (n / 2) as isize;
    let mut out = Plane::new(p.w, p.h);
    for y in 0..p.h {
        for x in 0..p.w {
            let mut v = 0.0;
            for i in 0..n {
                let sy = reflect101(y as isize - (i as isize - c), p.h);
                for j in 0..n {
                    let sx = reflect101(x as isize - (j as isize - c), p.w);
                    v += k[i * n + j] * p.d[sy * p.w + sx];
                }
            }
            out.d[y * p.w + x] = v;
        }
    }
    out
}

const BINOM5: [f64; 5] = [0.05, 0.25, 0.4, 0.25, 0.05];

/// reduce(): filter and keep every other column, then filter and keep every other row.
fn reduce(p: &Plane, k: &[f64]) -> Plane {
    let a = filt2(p, k, Axis::X);
    let w = (p.w + 1) / 2;
    let mut b = Plane::new(w, p.h);
    for y in 0..p.h {
        for x in 0..w {
            b.d[y * w + x] = a.d[y * p.w + 2 * x];
        }
    }
    let c = filt2(&b, k, Axis::Y);
    let h = (p.h + 1) / 2;
    let mut out = Plane::new(w, h);
    for y in 0..h {
        out.d[y * w..(y + 1) * w].copy_from_slice(&c.d[2 * y * w..(2 * y + 1) * w]);
    }
    out
}

/// RRoverlapconvexpand(): double the size by inserting zeros, filtering with the kernel times two.
fn expand(p: &Plane, k: &[f64]) -> Plane {
    let k2: Vec<f64> = k.iter().map(|v| v * 2.0).collect();
    let mut tmp = Plane::new(p.w * 2, p.h);
    for y in 0..p.h {
        for x in 0..p.w {
            tmp.d[y * tmp.w + 2 * x] = p.d[y * p.w + x];
        }
    }
    let tmp = overlapconv(&tmp, &k2, Axis::X);
    let mut out = Plane::new(p.w * 2, p.h * 2);
    for y in 0..p.h {
        out.d[2 * y * out.w..(2 * y + 1) * out.w].copy_from_slice(&tmp.d[y * tmp.w..(y + 1) * tmp.w]);
    }
    overlapconv(&out, &k2, Axis::Y)
}

/// pyrtools corrDn with reflect1 edges, step 2, start 0, for a symmetric 1-D filter along one axis.
fn corr_dn(p: &Plane, f: &[f64], axis: Axis) -> Plane {
    let c = (f.len() / 2) as isize;
    let (n, other) = if axis == Axis::X { (p.w, p.h) } else { (p.h, p.w) };
    let m = (n + 1) / 2;
    let mut out = if axis == Axis::X { Plane::new(m, p.h) } else { Plane::new(p.w, m) };
    for o in 0..other {
        for i in 0..m {
            let mut v = 0.0;
            for (j, &fv) in f.iter().enumerate() {
                let s = reflect101(2 * i as isize + j as isize - c, n);
                v += fv * if axis == Axis::X { p.d[o * p.w + s] } else { p.d[s * p.w + o] };
            }
            if axis == Axis::X { out.d[o * out.w + i] = v } else { out.d[i * out.w + o] = v }
        }
    }
    out
}

/// pyrtools GaussianPyramid with the unnormalised binom5 filter ([1 4 6 4 1]/16 × √2): level 0 is the image.
pub fn gaussian_pyramid(p: &Plane, levels: usize) -> Vec<Plane> {
    let f: Vec<f64> = [1.0, 4.0, 6.0, 4.0, 1.0].iter().map(|v| v / 16.0 * std::f64::consts::SQRT_2).collect();
    let mut out = vec![p.clone()];
    for _ in 1..levels {
        let last = out.last().unwrap();
        let t = corr_dn(last, &f, Axis::X);
        out.push(corr_dn(&t, &f, Axis::Y));
    }
    out
}

/// pyrtools edges.c reflect1(), EXPAND branch, ported line for line: folds the filter at an image edge.
fn reflect1_expand(filt: &[f64], x_dim: i32, y_dim: i32, x_pos: i32, y_pos: i32, result: &mut [f64]) {
    let filt_sz = x_dim * y_dim;
    let x_base = if x_pos > 0 { x_dim - 1 } else { 0 };
    let y_base = x_dim * if y_pos > 0 { y_dim - 1 } else { 0 };
    let x_overhang = (if x_pos > 0 { x_pos - 1 } else if x_pos < 0 { x_pos + 1 } else { 0 }).abs();
    let y_overhang = (x_dim * if y_pos > 0 { y_pos - 1 } else if y_pos < 0 { y_pos + 1 } else { 0 }).abs();
    let mx_pos = if x_pos < 0 { x_dim / 2 } else { (x_dim - 1) / 2 };
    let my_pos = x_dim * if y_pos < 0 { y_dim / 2 } else { (y_dim - 1) / 2 };
    for v in result.iter_mut() {
        *v = 0.0;
    }
    let row = |y_res: i32, y_filt: i32, result: &mut [f64]| {
        let (mut x_res, mut x_filt) = (x_base, x_base - x_overhang);
        while x_filt > x_base - x_dim {
            result[(y_res.abs() + x_res.abs()) as usize] += filt[(y_filt.abs() + x_filt.abs()) as usize];
            x_res -= 1;
            x_filt -= 1;
        }
        if x_overhang != mx_pos && x_pos != 0 {
            let (mut x_res, mut x_filt) = (x_base, x_base - 2 * mx_pos + x_overhang);
            while x_filt > x_base - x_dim {
                result[(y_res.abs() + x_res.abs()) as usize] += filt[(y_filt.abs() + x_filt.abs()) as usize];
                x_res -= 1;
                x_filt -= 1;
            }
        }
    };
    let (mut y_res, mut y_filt) = (y_base, y_base - y_overhang);
    while y_filt > y_base - filt_sz {
        row(y_res, y_filt, result);
        y_filt -= x_dim;
        y_res -= x_dim;
    }
    if y_overhang != my_pos && y_pos != 0 {
        let (mut y_res, mut y_filt) = (y_base, y_base - 2 * my_pos + y_overhang);
        while y_filt > y_base - filt_sz {
            row(y_res, y_filt, result);
            y_filt -= x_dim;
            y_res -= x_dim;
        }
    }
}

/// pyrtools convolve.c internal_expand() with reflect1 edges, ported line for line, for upConv(step 2, start 0)
/// with the 5×5 binomial kernel of _collapse(). The output is twice the size of the input.
pub fn up_conv(p: &Plane) -> Plane {
    let mut k2 = [0.0f64; 25];
    for i in 0..5 {
        for j in 0..5 {
            k2[i * 5 + j] = BINOM5[i] * BINOM5[j];
        }
    }
    let (x_fdim, y_fdim) = (5i32, 5i32);
    let filt_size = x_fdim * y_fdim;
    let (x_dim, y_dim) = (2 * p.w as i32, 2 * p.h as i32);
    let mut result = vec![0.0f64; (x_dim * y_dim) as usize];
    let mut temp = vec![0.0f64; filt_size as usize];
    let image = &p.d;
    let (x_step, y_step) = (2i32, 2i32);
    let (mut x_start, mut y_start, mut x_stop, mut y_stop) = (0i32, 0i32, x_dim, y_dim);
    let mut x_ctr_stop = x_dim - x_fdim;
    let mut y_ctr_stop = y_dim - y_fdim;
    let x_ctr_start = 1i32;
    let mut y_ctr_start = 1i32;
    let (x_fmid, y_fmid) = (x_fdim / 2, y_fdim / 2);
    let x_im_dim = (x_stop - x_start + x_step - 1) / x_step;
    x_start -= x_fmid;
    y_start -= y_fmid;
    x_stop -= x_fmid;
    y_stop -= y_fmid;
    if x_stop < x_ctr_stop { x_ctr_stop = x_stop; }
    if y_stop < y_ctr_stop { y_ctr_stop = y_stop; }
    let inprod2 = |result: &mut Vec<f64>, temp: &[f64], im_pos: i32, xc: i32, yc: i32| {
        let val = image[im_pos as usize];
        let mut res_pos = yc * x_dim + xc;
        let mut filt_pos = 0;
        let mut x_filt_stop = x_fdim;
        while x_filt_stop <= filt_size {
            while filt_pos < x_filt_stop {
                result[res_pos as usize] += val * temp[filt_pos as usize];
                filt_pos += 1;
                res_pos += 1;
            }
            res_pos += x_dim - x_fdim;
            x_filt_stop += x_fdim;
        }
    };
    let refl = |temp: &mut Vec<f64>, x: i32, y: i32| reflect1_expand(&k2, x_fdim, y_fdim, x, y, temp);
    // TOP ROWS
    let mut im_pos = 0i32;
    let mut y_pos = y_start;
    let mut x_pos;
    while y_pos < y_ctr_start {
        x_pos = x_start;
        while x_pos < x_ctr_start { refl(&mut temp, x_pos - 1, y_pos - 1); inprod2(&mut result, &temp, im_pos, 0, 0); x_pos += x_step; im_pos += 1; }
        refl(&mut temp, 0, y_pos - 1);
        while x_pos < x_ctr_stop { inprod2(&mut result, &temp, im_pos, x_pos, 0); x_pos += x_step; im_pos += 1; }
        while x_pos < x_stop { refl(&mut temp, x_pos - x_ctr_stop + 1, y_pos - 1); inprod2(&mut result, &temp, im_pos, x_ctr_stop, 0); x_pos += x_step; im_pos += 1; }
        y_pos += y_step;
    }
    y_ctr_start = y_pos;
    // LEFT EDGE
    let mut base_im_pos = im_pos;
    x_pos = x_start;
    while x_pos < x_ctr_start {
        refl(&mut temp, x_pos - 1, 0);
        y_pos = y_ctr_start; im_pos = base_im_pos;
        while y_pos < y_ctr_stop { inprod2(&mut result, &temp, im_pos, 0, y_pos); y_pos += y_step; im_pos += x_im_dim; }
        x_pos += x_step; base_im_pos += 1;
    }
    // CENTER
    refl(&mut temp, 0, 0);
    while x_pos < x_ctr_stop {
        y_pos = y_ctr_start; im_pos = base_im_pos;
        while y_pos < y_ctr_stop { inprod2(&mut result, &temp, im_pos, x_pos, y_pos); y_pos += y_step; im_pos += x_im_dim; }
        x_pos += x_step; base_im_pos += 1;
    }
    // RIGHT EDGE
    while x_pos < x_stop {
        refl(&mut temp, x_pos - x_ctr_stop + 1, 0);
        y_pos = y_ctr_start; im_pos = base_im_pos;
        while y_pos < y_ctr_stop { inprod2(&mut result, &temp, im_pos, x_ctr_stop, y_pos); y_pos += y_step; im_pos += x_im_dim; }
        x_pos += x_step; base_im_pos += 1;
    }
    // BOTTOM ROWS
    im_pos -= x_im_dim - 1;
    while y_pos < y_stop {
        x_pos = x_start;
        while x_pos < x_ctr_start { refl(&mut temp, x_pos - 1, y_pos - y_ctr_stop + 1); inprod2(&mut result, &temp, im_pos, 0, y_ctr_stop); x_pos += x_step; im_pos += 1; }
        refl(&mut temp, 0, y_pos - y_ctr_stop + 1);
        while x_pos < x_ctr_stop { inprod2(&mut result, &temp, im_pos, x_pos, y_ctr_stop); x_pos += x_step; im_pos += 1; }
        while x_pos < x_stop { refl(&mut temp, x_pos - x_ctr_stop + 1, y_pos - y_ctr_stop + 1); inprod2(&mut result, &temp, im_pos, x_ctr_stop, y_ctr_stop); x_pos += x_step; im_pos += 1; }
        y_pos += y_step;
    }
    Plane { w: x_dim as usize, h: y_dim as usize, d: result }
}

/// _collapse(): bring every level up to full size and keep the largest value at each pixel (Python max semantics).
fn collapse(levels: &[Plane]) -> Plane {
    let mut map = levels[0].clone();
    for (scale, lvl) in levels.iter().enumerate().skip(1) {
        let mut here = lvl.clone();
        for _ in 0..scale {
            here = up_conv(&here);
        }
        let (ch, cw) = (map.h.min(here.h), map.w.min(here.w));
        for y in 0..ch {
            for x in 0..cw {
                let (a, b) = (map.d[y * map.w + x], here.d[y * here.w + x]);
                if b > a {
                    map.d[y * map.w + x] = b;
                }
            }
        }
    }
    map
}

fn pool2(p: &Plane, k: &[f64]) -> Plane {
    overlapconv(&overlapconv(p, k, Axis::X), k, Axis::Y)
}

pub fn color_clutter(l: &[Plane], a: &[Plane], b: &[Plane]) -> Plane {
    let g = gauss1d(py_round(2.0 * 3.0), 3.0, 0.0);
    let (dl2, da2, db2) = (0.0007f64.powi(2), 0.1f64.powi(2), 0.05f64.powi(2));
    let levels: Vec<Plane> = (0..l.len()).map(|i| {
        let (dl, da, db) = (pool2(&l[i], &g), pool2(&a[i], &g), pool2(&b[i], &g));
        let c00 = pool2(&l[i].map(|v| v * v), &g).zip(&dl, |m, d| m - d * d + dl2);
        let c01 = pool2(&l[i].zip(&a[i], |x, y| x * y), &g).zip(&dl.zip(&da, |x, y| x * y), |m, d| m - d);
        let c02 = pool2(&l[i].zip(&b[i], |x, y| x * y), &g).zip(&dl.zip(&db, |x, y| x * y), |m, d| m - d);
        let c11 = pool2(&a[i].map(|v| v * v), &g).zip(&da, |m, d| m - d * d + da2);
        let c12 = pool2(&a[i].zip(&b[i], |x, y| x * y), &g).zip(&da.zip(&db, |x, y| x * y), |m, d| m - d);
        let c22 = pool2(&b[i].map(|v| v * v), &g).zip(&db, |m, d| m - d * d + db2);
        let mut out = Plane::new(l[i].w, l[i].h);
        for k in 0..out.d.len() {
            let det = c00.d[k] * (c11.d[k] * c22.d[k] - c12.d[k] * c12.d[k]) - c01.d[k] * (c01.d[k] * c22.d[k] - c12.d[k] * c02.d[k])
                + c02.d[k] * (c01.d[k] * c12.d[k] - c11.d[k] * c02.d[k]);
            out.d[k] = det.sqrt().powf(1.0 / 3.0);
        }
        out
    }).collect();
    collapse(&levels)
}

pub fn contrast_clutter(l: &[Plane]) -> Plane {
    // DoG1filter(round(1 * 3), 1)
    let a = py_round(3.0);
    let gfilt = |s: f64| { let k: Vec<f64> = (-a..=a).map(|x| (-((x * x) as f64) / (2.0 * s * s)).exp()).collect(); let t: f64 = k.iter().sum(); k.iter().map(|v| v / t).collect::<Vec<f64>>() };
    let (gi, go) = (gfilt(0.71), gfilt(1.14));
    let g = gauss1d(py_round(6.0), 3.0, 0.0);
    let levels: Vec<Plane> = l.iter().map(|p| {
        let inner = filt2(&filt2(p, &gi, Axis::X), &gi, Axis::Y);
        let outer = filt2(&filt2(p, &go, Axis::X), &go, Axis::Y);
        let c = inner.zip(&outer, |i, o| (i - o).abs());
        let m = pool2(&c, &g);
        let m2 = pool2(&c.map(|v| v * v), &g);
        m2.zip(&m, |q, m| (q - m * m).abs().sqrt())
    }).collect();
    collapse(&levels)
}

pub fn orientation_clutter(l: &[Plane]) -> Plane {
    let pool_k = gauss1d(py_round(2.0 * 1.75), 1.75, 0.0);
    let big = gauss1d(py_round(8.0 * 3.5), 4.0 * 3.5, 0.0);
    let noise = 0.001;
    let levels: Vec<Plane> = l.iter().map(|p| {
        let bands: Vec<Plane> = filt2_2d_fft(p, [&kernels::H[..], &kernels::V[..], &kernels::L[..], &kernels::R[..]], kernels::N).into_iter()
            .map(|b| { let e = b.map(|v| v * v); reduce(&expand(&e, &pool_k), &pool_k) }).collect();
        let mut hv = Plane::new(p.w, p.h);
        let mut dd = Plane::new(p.w, p.h);
        for k in 0..hv.d.len() {
            let total = bands[0].d[k] + bands[1].d[k] + bands[2].d[k] + bands[3].d[k] + 1.0;
            hv.d[k] = (bands[0].d[k] - bands[1].d[k]) / total;
            dd.d[k] = (bands[3].d[k] - bands[2].d[k]) / total;
        }
        let (dc, ds) = (pool2(&hv, &big), pool2(&dd, &big));
        let c00 = pool2(&hv.map(|v| v * v), &big).zip(&dc, |m, d| m - d * d + noise);
        let c01 = pool2(&hv.zip(&dd, |x, y| x * y), &big).zip(&dc.zip(&ds, |x, y| x * y), |m, d| m - d);
        let c11 = pool2(&dd.map(|v| v * v), &big).zip(&ds, |m, d| m - d * d + noise);
        let mut out = Plane::new(p.w, p.h);
        for k in 0..out.d.len() {
            out.d[k] = (c00.d[k] * c11.d[k] - c01.d[k] * c01.d[k]).powf(0.25);
        }
        out
    }).collect();
    collapse(&levels)
}

/// The scalar feature congestion of an image given as Lab planes.
pub fn feature_congestion(l: &Plane, a: &Plane, b: &Plane) -> f64 {
    let (lp, ap, bp) = (gaussian_pyramid(l, 3), gaussian_pyramid(a, 3), gaussian_pyramid(b, 3));
    let color = color_clutter(&lp, &ap, &bp);
    let contrast = contrast_clutter(&lp);
    let orient = orientation_clutter(&lp);
    let mut s = 0.0;
    for k in 0..color.d.len() {
        s += color.d[k] / 0.2088 + contrast.d[k] / 0.0660 + orient.d[k] / 0.0269;
    }
    s / color.d.len() as f64
}
