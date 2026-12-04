// Decoding and colour conversions. Each conversion follows the AIM (aim2 branch) code it stands in for.

/// A single-channel image, row-major.
#[derive(Clone, Debug)]
pub struct Plane {
    pub w: usize,
    pub h: usize,
    pub d: Vec<f64>,
}

impl Plane {
    pub fn new(w: usize, h: usize) -> Self {
        Plane { w, h, d: vec![0.0; w * h] }
    }
    #[inline]
    pub fn at(&self, x: usize, y: usize) -> f64 {
        self.d[y * self.w + x]
    }
    pub fn map(&self, f: impl Fn(f64) -> f64) -> Plane {
        Plane { w: self.w, h: self.h, d: self.d.iter().map(|&v| f(v)).collect() }
    }
    pub fn zip(&self, o: &Plane, f: impl Fn(f64, f64) -> f64) -> Plane {
        Plane { w: self.w, h: self.h, d: self.d.iter().zip(&o.d).map(|(&a, &b)| f(a, b)).collect() }
    }
    pub fn transpose(&self) -> Plane {
        let mut out = Plane::new(self.h, self.w);
        for y in 0..self.h {
            for x in 0..self.w {
                out.d[x * self.h + y] = self.d[y * self.w + x];
            }
        }
        out
    }
    pub fn mean(&self) -> f64 {
        self.d.iter().sum::<f64>() / self.d.len() as f64
    }
}

/// RGB pixels, 8 bits a channel.
pub struct Rgb {
    pub w: usize,
    pub h: usize,
    pub d: Vec<u8>,
}

/// Decode a PNG to RGB, dropping alpha the way PIL's convert("RGB") does (alpha is ignored, not composited).
pub fn decode_png(bytes: &[u8]) -> Result<Rgb, String> {
    let mut dec = png::Decoder::new(bytes);
    dec.set_transformations(png::Transformations::EXPAND | png::Transformations::STRIP_16);
    let mut reader = dec.read_info().map_err(|e| e.to_string())?;
    let mut buf = vec![0; reader.output_buffer_size()];
    let info = reader.next_frame(&mut buf).map_err(|e| e.to_string())?;
    let (w, h) = (info.width as usize, info.height as usize);
    let ch = match info.color_type {
        png::ColorType::Rgba => 4,
        png::ColorType::Rgb => 3,
        png::ColorType::GrayscaleAlpha => 2,
        png::ColorType::Grayscale => 1,
        png::ColorType::Indexed => return Err("indexed PNG was not expanded".into()),
    };
    let mut d = Vec::with_capacity(w * h * 3);
    for p in buf[..w * h * ch].chunks(ch) {
        match ch {
            4 | 3 => d.extend_from_slice(&p[..3]),
            _ => d.extend_from_slice(&[p[0], p[0], p[0]]),
        }
    }
    Ok(Rgb { w, h, d })
}

/// Shrink by a whole factor with a box filter, for screenshots taken on high-density screens.
pub fn shrink(img: Rgb, factor: usize) -> Rgb {
    if factor <= 1 {
        return img;
    }
    let (w, h) = (img.w / factor, img.h / factor);
    let mut d = vec![0u8; w * h * 3];
    let n = (factor * factor) as u32;
    for y in 0..h {
        for x in 0..w {
            for c in 0..3 {
                let mut s = 0u32;
                for dy in 0..factor {
                    for dx in 0..factor {
                        s += img.d[((y * factor + dy) * img.w + x * factor + dx) * 3 + c] as u32;
                    }
                }
                d[(y * w + x) * 3 + c] = ((s + n / 2) / n) as u8;
            }
        }
    }
    Rgb { w, h, d }
}

/// PIL convert("L"): ITU-R 601-2 luma with PIL's rounding.
pub fn grey(img: &Rgb) -> Vec<u8> {
    img.d.chunks(3).map(|p| ((p[0] as u32 * 19595 + p[1] as u32 * 38470 + p[2] as u32 * 7471 + 0x8000) >> 16) as u8).collect()
}

/// AIM's rgb2lab (image_visual_clutter_utils.py), kept exactly, including its white-point division by 95.047,
/// 100 and 108.833 on XYZ values in 0..1. The result is cast to float32 as the metrics do.
pub fn lab(img: &Rgb) -> (Plane, Plane, Plane) {
    let n = img.w * img.h;
    let (mut l, mut a, mut b) = (Plane::new(img.w, img.h), Plane::new(img.w, img.h), Plane::new(img.w, img.h));
    let lin = |c: u8| {
        let v = c as f64 / 255.0;
        if v >= 0.04045 { ((v + 0.055) / 1.055).powf(2.4) } else { v / 12.92 }
    };
    let f = |t: f64| if t >= 0.008856 { t.powf(1.0 / 3.0) } else { 7.787 * t + 16.0 / 116.0 };
    for i in 0..n {
        let (r, g, bl) = (lin(img.d[i * 3]), lin(img.d[i * 3 + 1]), lin(img.d[i * 3 + 2]));
        let x = (0.412453 * r + 0.357580 * g + 0.180423 * bl) / 95.047;
        let y = (0.212671 * r + 0.715160 * g + 0.072169 * bl) / 100.000;
        let z = (0.019334 * r + 0.119193 * g + 0.950227 * bl) / 108.833;
        let (fx, fy, fz) = (f(x), f(y), f(z));
        l.d[i] = ((116.0 * fy) - 16.0) as f32 as f64;
        a.d[i] = (500.0 * (fx - fy)) as f32 as f64;
        b.d[i] = (200.0 * (fy - fz)) as f32 as f64;
    }
    (l, a, b)
}

/// AIM m15: Hasler and Süsstrunk colourfulness with signed opponent channels and population standard deviation.
pub fn colourfulness(img: &Rgb) -> f64 {
    let n = (img.w * img.h) as f64;
    let (mut s1, mut s2, mut q1, mut q2) = (0.0, 0.0, 0.0, 0.0);
    for p in img.d.chunks(3) {
        let (r, g, b) = (p[0] as f64, p[1] as f64, p[2] as f64);
        let rg = r - g;
        let yb = 0.5 * (r + g) - b;
        s1 += rg;
        s2 += yb;
        q1 += rg * rg;
        q2 += yb * yb;
    }
    let (m1, m2) = (s1 / n, s2 / n);
    let (v1, v2) = ((q1 / n - m1 * m1).max(0.0), (q2 / n - m2 * m2).max(0.0));
    (v1 + v2).sqrt() + 0.3 * (m1 * m1 + m2 * m2).sqrt()
}
