// Intermediate means of feature congestion, for comparing with AIM step by step.
use layerbench_ux_pixels::{congestion as c, image};
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let img = image::decode_png(&std::fs::read(&a[1]).unwrap()).unwrap();
    let (l, aa, b) = image::lab(&img);
    let (lp, ap, bp) = (c::gaussian_pyramid(&l, 3), c::gaussian_pyramid(&aa, 3), c::gaussian_pyramid(&b, 3));
    for p in &lp { print!("L {}x{} {:.12} | ", p.w, p.h, p.mean()); }
    println!();
    println!("color {:.12}", c::color_clutter(&lp, &ap, &bp).mean());
    println!("contrast {:.12}", c::contrast_clutter(&lp).mean());
    println!("orient {:.12}", c::orientation_clutter(&lp).mean());
}
