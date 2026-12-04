# AIM's own values (aim2 branch) for every PNG in a folder, as JSON. Run from scripts/aim-check.sh.
# PNGs named *mobile* or review.png are measured as mobile GUIs, as AIM's thresholds differ for them.
import sys, os, base64, json
sys.path.insert(0, '.')
from aim.metrics import m4, m7, m8, m15
folder = sys.argv[1]
out = {}
for f in sorted(os.listdir(folder)):
    if not f.endswith('.png'):
        continue
    png = base64.b64encode(open(os.path.join(folder, f), 'rb').read()).decode()
    gt = 1 if ('mobile' in f or f == 'review.png') else 0
    out[f[:-4]] = {name: mod.Metric.execute_metric(png, gt)[0] for name, mod in [('contour_density', m4), ('colourfulness', m15), ('feature_congestion', m8), ('subband_entropy', m7)]}
print(json.dumps(out, indent=1))
