// Screenshot metrics for layerbench-ux. Each follows the Aalto Interface Metrics implementation (aim2 branch,
// https://github.com/aalto-ui/aim, MIT licence, Copyright (c) Aalto University) it is named after.
pub mod canny;
pub mod congestion;
pub mod entropy;
pub mod image;
mod kernels;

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
