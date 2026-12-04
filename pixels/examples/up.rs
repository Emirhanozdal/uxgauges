use layerbench_ux_pixels::{congestion as c, image};
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let img = image::decode_png(&std::fs::read(&a[1]).unwrap()).unwrap();
    let (l, _, _) = image::lab(&img);
    let p = c::gaussian_pyramid(&l, 3);
    let u = c::up_conv(&p[2]);
    let row = |y: usize| (0..6).map(|x| format!("{:.6}", u.at(x, y))).collect::<Vec<_>>().join(" ");
    println!("{}x{} mean {:.12}\nrow0 {}\nrow1 {}\nrow2 {}\nlast {}", u.w, u.h, u.mean(), row(0), row(1), row(2), (u.w-4..u.w).map(|x| format!("{:.6}", u.at(x, u.h-1))).collect::<Vec<_>>().join(" "));
}
