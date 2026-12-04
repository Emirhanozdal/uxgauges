// cargo run --release --example measure -- shot.png [mobile]: the same numbers as the wasm build, for checking against AIM.
fn main() {
    let args: Vec<String> = std::env::args().collect();
    let png = std::fs::read(&args[1]).expect("read png");
    let t = std::time::Instant::now();
    let m = layerbench_ux_pixels::measure_png(&png, 0, args.get(2).map(|s| s == "mobile").unwrap_or(false)).expect("measure");
    println!("{{\"contour_density\":{},\"colourfulness\":{},\"feature_congestion\":{},\"subband_entropy\":{},\"ms\":{}}}", m.contour_density, m.colourfulness, m.feature_congestion, m.subband_entropy, t.elapsed().as_millis());
}
