// AIM m4 contour density: OpenCV GaussianBlur (sigma 2) then Canny, as cv2 does them on 8-bit images.

/// OpenCV's 8-bit Gaussian kernel (getGaussianKernelFixedPoint_ED): 8 fraction bits, rounding error carried from tap
/// to tap from the outside in, and the centre tap taking what is left so the kernel sums to exactly 1.
fn kernel_q8(sigma: f64) -> Vec<i64> {
    let n = ((sigma * 3.0 * 2.0 + 1.0).round() as usize) | 1;
    let half = n / 2;
    let k: Vec<f64> = (0..n).map(|i| (-((i as f64 - half as f64).powi(2)) / (2.0 * sigma * sigma)).exp()).collect();
    let s: f64 = k.iter().sum();
    let mut q = vec![0i64; n];
    let (mut err, mut sum) = (0.0f64, 0i64);
    for i in 0..half {
        let adj = k[i] / s * 256.0 + err;
        let v = adj.round() as i64;
        err = adj - v as f64;
        q[i] = v;
        q[n - 1 - i] = v;
        sum += v;
    }
    q[half] = 256 - 2 * sum;
    q
}

#[inline]
fn reflect101(i: isize, n: usize) -> usize {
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

/// GaussianBlur(ksize (0,0), sigma) on 8-bit data with reflect-101 borders, fixed point like OpenCV's bit-exact path.
pub fn blur(src: &[u8], w: usize, h: usize, sigma: f64) -> Vec<u8> {
    let k = kernel_q8(sigma);
    let half = (k.len() / 2) as isize;
    let mut tmp = vec![0i64; w * h];
    for y in 0..h {
        for x in 0..w {
            let mut v = 0i64;
            for (i, &c) in k.iter().enumerate() {
                v += c * src[y * w + reflect101(x as isize + i as isize - half, w)] as i64;
            }
            tmp[y * w + x] = v; // 8.8
        }
    }
    let mut out = vec![0u8; w * h];
    for y in 0..h {
        for x in 0..w {
            let mut v = 0i64;
            for (i, &c) in k.iter().enumerate() {
                v += c * tmp[reflect101(y as isize + i as isize - half, h) * w + x];
            }
            out[y * w + x] = ((v + (1 << 15)) >> 16).clamp(0, 255) as u8; // 16.16 rounded
        }
    }
    out
}

/// cv2.Canny with a 3×3 Sobel (replicated borders), L1 magnitude and OpenCV's suppression and hysteresis rules.
pub fn canny(img: &[u8], w: usize, h: usize, low: f64, high: f64) -> Vec<u8> {
    let (low, high) = (low.floor() as i32, high.floor() as i32);
    let at = |x: isize, y: isize| img[(y.clamp(0, h as isize - 1) as usize) * w + x.clamp(0, w as isize - 1) as usize] as i32;
    let mut dx = vec![0i32; w * h];
    let mut dy = vec![0i32; w * h];
    // Magnitude with a one-pixel zero frame, as OpenCV's row buffers have.
    let mw = w + 2;
    let mut mag = vec![0i32; mw * (h + 2)];
    for y in 0..h as isize {
        for x in 0..w as isize {
            let gx = -at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1) + at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1);
            let gy = -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) + at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1);
            let i = y as usize * w + x as usize;
            dx[i] = gx;
            dy[i] = gy;
            mag[(y as usize + 1) * mw + x as usize + 1] = gx.abs() + gy.abs();
        }
    }
    const SHIFT: i64 = 15;
    let tg22: i64 = (0.414_213_562_373_095_05 * (1i64 << SHIFT) as f64 + 0.5) as i64;
    // 0 weak candidate, 1 not an edge, 2 strong
    let mut map = vec![1u8; w * h];
    let mut stack: Vec<usize> = Vec::new();
    for y in 0..h {
        for x in 0..w {
            let j = (y + 1) * mw + x + 1;
            let m = mag[j];
            if m <= low {
                continue;
            }
            let i = y * w + x;
            let (xs, ys) = (dx[i] as i64, dy[i] as i64);
            let ax = xs.abs();
            let ay = ys.abs() << SHIFT;
            let t22 = ax * tg22;
            let keep = if ay < t22 {
                m > mag[j - 1] && m >= mag[j + 1]
            } else {
                let t67 = t22 + (ax << (SHIFT + 1));
                if ay > t67 {
                    m > mag[j - mw] && m >= mag[j + mw] // OpenCV 4: previous row strictly, next row or equal
                } else {
                    let s: isize = if (xs ^ ys) < 0 { -1 } else { 1 };
                    m > mag[(j as isize - mw as isize - s) as usize] && m > mag[(j as isize + mw as isize + s) as usize]
                }
            };
            if keep {
                if m > high {
                    map[i] = 2;
                    stack.push(i);
                } else {
                    map[i] = 0;
                }
            }
        }
    }
    while let Some(i) = stack.pop() {
        let (x, y) = ((i % w) as isize, (i / w) as isize);
        for (ox, oy) in [(-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1)] {
            let (nx, ny) = (x + ox, y + oy);
            if nx < 0 || ny < 0 || nx >= w as isize || ny >= h as isize {
                continue;
            }
            let k = ny as usize * w + nx as usize;
            if map[k] == 0 {
                map[k] = 2;
                stack.push(k);
            }
        }
    }
    map.iter().map(|&v| (v == 2) as u8).collect()
}

pub fn contour_density(grey: &[u8], w: usize, h: usize, mobile: bool) -> f64 {
    let (low, high) = if mobile { (50.0, 50.0) } else { ((255.0 * 0.11f64 * 100.0).round() / 100.0, (255.0 * 0.27f64 * 100.0).round() / 100.0) };
    let edges = canny(&blur(grey, w, h, 2.0), w, h, low, high);
    edges.iter().map(|&v| v as u64).sum::<u64>() as f64 / (w * h) as f64
}
