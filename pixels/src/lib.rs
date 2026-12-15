// Screenshot metrics for uxgauges. Each follows the Aalto Interface Metrics implementation (aim2 branch,
// https://github.com/aalto-ui/aim, MIT licence, Copyright (c) Aalto University) it is named after.
pub mod canny;
pub mod congestion;
pub mod entropy;
pub mod image;
mod kernels;
pub mod saliency;

use wasm_bindgen::prelude::*;

/// What `analyze` measures. Field names are the rule ids' last parts.
pub struct Metrics {
    pub width: usize,
    pub height: usize,
    pub contour_density: f64,
    pub colourfulness: f64,
    pub feature_congestion: f64,
    pub subband_entropy: f64,
}

/// Decode a PNG, bring it to `css_width` pixels across if it was taken at a higher density, and measure it.
pub fn measure_png(png: &[u8], css_width: usize, mobile: bool) -> Result<Metrics, String> {
    let img = image::decode_png(png)?;
    let factor = if css_width > 0 && img.w > css_width + css_width / 10 { ((img.w as f64) / css_width as f64).round() as usize } else { 1 };
    let img = image::shrink(img, factor);
    let grey = image::grey(&img);
    let (l, a, b) = image::lab(&img);
    Ok(Metrics {
        width: img.w,
        height: img.h,
        contour_density: canny::contour_density(&grey, img.w, img.h, mobile),
        colourfulness: image::colourfulness(&img),
        feature_congestion: congestion::feature_congestion(&l, &a, &b),
        subband_entropy: entropy::subband_entropy(&l, &a, &b),
    })
}

/// For JavaScript: the metrics as a JSON string, or an error message.
#[wasm_bindgen]
pub fn analyze(png: &[u8], css_width: u32, mobile: bool) -> Result<String, JsValue> {
    let m = measure_png(png, css_width as usize, mobile).map_err(|e| JsValue::from_str(&e))?;
    Ok(format!(
        "{{\"width\":{},\"height\":{},\"contour_density\":{},\"colourfulness\":{},\"feature_congestion\":{},\"subband_entropy\":{}}}",
        m.width, m.height, m.contour_density, m.colourfulness, m.feature_congestion, m.subband_entropy
    ))
}

/// Relative luminance (WCAG 2.2) of the pixels inside each box, as the 10th, 50th and 90th percentile: the background
/// behind text that axe-core could not decide (text over images or gradients), read from a screenshot taken with that
/// text made transparent. `boxes` is flat x, y, w, h in screenshot pixels. Returns one triple per box, or zeros.
pub fn background_luminance(png: &[u8], boxes: &[f64]) -> Result<Vec<[f64; 3]>, String> {
    let img = image::decode_png(png)?;
    let lin = |c: u8| { let v = c as f64 / 255.0; if v <= 0.04045 { v / 12.92 } else { ((v + 0.055) / 1.055).powf(2.4) } };
    let mut out = Vec::new();
    for b in boxes.chunks(4) {
        if b.len() < 4 { break; }
        let (x0, y0) = (b[0].max(0.0) as usize, b[1].max(0.0) as usize);
        let (x1, y1) = (((b[0] + b[2]) as usize).min(img.w), ((b[1] + b[3]) as usize).min(img.h));
        let mut ls: Vec<f64> = Vec::new();
        for y in y0..y1 { for x in x0..x1 { let i = (y * img.w + x) * 3; ls.push(0.2126 * lin(img.d[i]) + 0.7152 * lin(img.d[i + 1]) + 0.0722 * lin(img.d[i + 2])); } }
        if ls.is_empty() { out.push([0.0, 0.0, 0.0]); continue; }
        ls.sort_by(|a, b| a.partial_cmp(b).unwrap());
        let q = |p: f64| ls[((ls.len() - 1) as f64 * p).round() as usize];
        out.push([q(0.1), q(0.5), q(0.9)]);
    }
    Ok(out)
}

/// For JavaScript: `background_luminance` as JSON.
#[wasm_bindgen]
pub fn backgrounds(png: &[u8], boxes: &[f64]) -> Result<String, JsValue> {
    let v = background_luminance(png, boxes).map_err(|e| JsValue::from_str(&e))?;
    Ok(format!("[{}]", v.iter().map(|t| format!("[{},{},{}]", t[0], t[1], t[2])).collect::<Vec<_>>().join(",")))
}

/// For JavaScript: spectral residual saliency of a screenshot on a grid `cols` cells across, after bringing it to
/// `css_width` pixels across, as JSON {"w","h","v"} with values 0 to 1 row by row.
#[wasm_bindgen]
pub fn attention(png: &[u8], css_width: u32, cols: u32) -> Result<String, JsValue> {
    let img = image::decode_png(png).map_err(|e| JsValue::from_str(&e))?;
    let css = css_width as usize;
    let factor = if css > 0 && img.w > css + css / 10 { ((img.w as f64) / css as f64).round() as usize } else { 1 };
    let img = image::shrink(img, factor);
    let (w, h, v) = saliency::spectral_residual(&img, cols as usize);
    Ok(format!("{{\"w\":{},\"h\":{},\"v\":[{}]}}", w, h, v.iter().map(|x| format!("{:.3}", x)).collect::<Vec<_>>().join(",")))
}
