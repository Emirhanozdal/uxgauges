# Replication: pixel metrics against perceived complexity and aesthetics

Data: Miniukovich and Marchese (CHI 2020), 1,506 webpage screenshots rated for visual complexity and aesthetics on 1-7 scales by crowd raters (CC0, https://doi.org/10.7910/DVN/XEYNYW). 1506 screenshots measured here, each at the size it was rated. Run 2026-12-05.

Reliability of the mean rating (split-half, Spearman-Brown): complexity 0.81, aesthetics 0.76. The highest correlation any measure could reach with these means is about 0.90 and 0.87.

| Measure | Spearman with complexity (95% CI) | Spearman with aesthetics (95% CI) |
|---|---|---|
| contour density (m4) | 0.57 (0.53 to 0.60) | 0.05 (-0.00 to 0.11) |
| feature congestion (m8) | 0.59 (0.56 to 0.63) | -0.13 (-0.19 to -0.07) |
| subband entropy (m7) | 0.51 (0.47 to 0.55) | 0.10 (0.05 to 0.16) |
| colourfulness | 0.15 (0.10 to 0.21) | 0.11 (0.06 to 0.16) |
| PNG bytes per pixel (baseline) | 0.10 (0.05 to 0.15) | 0.45 (0.40 to 0.49) |

Linear models of mean complexity: R² 0.01 for the file-size baseline alone, 0.41 for the four pixel metrics, 0.44 for both.

## By source set

Screenshot sizes and eras differ between the sets the dataset pools; a metric that holds within each set is not riding on those differences.

| Set | Pages | Feature congestion vs complexity | Subband entropy vs complexity | Contour density vs complexity |
|---|---|---|---|---|
| AVI_14 | 140 | 0.62 | 0.44 | 0.58 |
| CHI_13 | 350 | 0.67 | 0.72 | 0.76 |
| CHI_15 | 75 | 0.65 | 0.63 | 0.62 |
| CHI_20 | 262 | 0.57 | 0.42 | 0.44 |
| ICWE_19 | 495 | 0.46 | 0.40 | 0.47 |
| IJHCS_12 | 184 | 0.64 | 0.54 | 0.64 |

The file-size baseline is weaker here than in the literature because the screenshots are PNG files written by different tools in different years, so their compression is not comparable; a recompressed JPEG size would be the fairer baseline.

Complexity is not usability: these figures say whether the clutter metrics track how complex people find a page, which is what the H8 clutter rules claim, and nothing about task success.
