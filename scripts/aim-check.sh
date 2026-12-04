#!/bin/sh
# Re-derive, from Aalto Interface Metrics' own Python code, the two things the Rust port takes from it:
#   - the orientation filter constants (pixels/src/kernels.rs), and
#   - the reference values the port is tested against (pixels/tests/fixtures/aim-reference.json).
# AIM is pinned to one commit of its aim2 branch. Needs uv. Usage: sh scripts/aim-check.sh
set -e
SHA=89cee07f5809a7fb26d11d16822ed0738318b377
D=${AIM_DIR:-${TMPDIR:-/tmp}/layerbench-aim-$SHA}
ROOT=$(cd "$(dirname "$0")/.." && pwd)
if [ ! -d "$D/venv" ]; then
  mkdir -p "$D/aim/common" "$D/aim/metrics"
  uv venv -q -p 3.12 "$D/venv"
  VIRTUAL_ENV="$D/venv" uv pip install -q numpy scipy opencv-python-headless pillow scikit-image pyrtools pydantic
  B=https://raw.githubusercontent.com/aalto-ui/aim/$SHA/backend/aim
  curl -sf $B/common/image_visual_clutter_utils.py -o "$D/aim/common/image_visual_clutter_utils.py"
  curl -sf $B/common/constants.py -o "$D/aim/common/constants.py"
  for m in m4/m4_contour_density m7/m7_subband_entropy m8/m8_feature_congestion m15/m15_colorfulness_hassler_susstrunk; do
    curl -sf $B/metrics/$m.py -o "$D/aim/metrics/$(echo $m | cut -d/ -f1).py"
  done
  touch "$D/aim/__init__.py" "$D/aim/common/__init__.py" "$D/aim/metrics/__init__.py"
  printf 'class AIMMetricInterface:\n    pass\n' > "$D/aim/metrics/interfaces.py"
  printf 'import base64, io\ndef to_png_image_base64(im):\n    b = io.BytesIO(); im.save(b, format="PNG"); return base64.b64encode(b.getvalue()).decode()\n' > "$D/aim/common/image_utils.py"
fi
cd "$D"
"$D/venv/bin/python" "$ROOT/scripts/aim-kernels.py" > "$ROOT/pixels/src/kernels.rs"
"$D/venv/bin/python" "$ROOT/scripts/aim-reference.py" "$ROOT/pixels/tests/fixtures" > "$ROOT/pixels/tests/fixtures/aim-reference.json"
echo "kernels.rs and aim-reference.json regenerated from AIM $SHA; run: cd pixels && cargo test --release"
