// Writes the grey, blurred and edge images as raw bytes, for comparing with OpenCV step by step.
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let img = layerbench_ux_pixels::image::decode_png(&std::fs::read(&a[1]).unwrap()).unwrap();
    let g = layerbench_ux_pixels::image::grey(&img);
    let b = layerbench_ux_pixels::canny::blur(&g, img.w, img.h, 2.0);
    let e = layerbench_ux_pixels::canny::canny(&b, img.w, img.h, 28.05, 68.85);
    std::fs::write(format!("{}.grey", a[2]), &g).unwrap();
    std::fs::write(format!("{}.blur", a[2]), &b).unwrap();
    std::fs::write(format!("{}.edge", a[2]), e.iter().map(|v| v * 255).collect::<Vec<u8>>()).unwrap();
}
