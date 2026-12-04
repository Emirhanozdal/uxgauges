// The port against Aalto Interface Metrics itself: tests/fixtures/aim-reference.json holds the values AIM's own Python
// code (aim2 branch, pinned commit) gives for the PNGs next to it; scripts/aim-check.sh regenerates them.
// Contour density is a pixel count and must match exactly; the others to floating-point summation order.
use layerbench_ux_pixels::measure_png;

#[test]
fn matches_aim() {
    let want: serde_json::Value = serde_json::from_str(&std::fs::read_to_string("tests/fixtures/aim-reference.json").unwrap()).unwrap();
    let cases = want.as_object().unwrap();
    assert!(cases.len() >= 4, "expected the reference values for at least four images");
    for (name, w) in cases {
        let png = std::fs::read(format!("tests/fixtures/{name}.png")).unwrap();
        let m = measure_png(&png, 0, name.contains("mobile") || name == "review").unwrap();
        for (key, got, tol) in [
            ("contour_density", m.contour_density, 0.0),
            ("colourfulness", m.colourfulness, 1e-12),
            ("feature_congestion", m.feature_congestion, 1e-9),
            ("subband_entropy", m.subband_entropy, 1e-9),
        ] {
            let exp = w[key].as_f64().unwrap();
            assert!((got - exp).abs() <= tol * exp.abs().max(1.0), "{name} {key}: got {got}, AIM gives {exp}");
        }
    }
}
