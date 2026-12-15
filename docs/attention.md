# Attention estimate

The HTML report (`--html`) can lay an attention estimate over the picture of the page, and orders failing and warning
rules so that those whose elements sit where the estimate is high come first. This page says what the estimate is and
how well it predicts where people look.

## What it is

1. **Spectral residual saliency** (Hou and Zhang, CVPR 2007) of the screenshot, on a grid 96 cells across. The log
   amplitude spectrum minus its local average keeps what stands out from the rest of the image; transformed back with
   the original phase, it marks regions of unusual contrast and shape. Computed in the pixel module (`pixels/src/saliency.rs`).
2. **Times a top-left position prior.** On web pages the eye starts near the top left (Buscher, Cutrell and Morris,
   CHI 2009). The prior is a Gaussian centred at 25% of the width and 20% of the first screen's height, with a spread of
   35% of each. The values were fixed before the check below and not fitted to it. Below the first screen, where the
   check has no data, the prior keeps its value at the fold and halves with each further screen.

It is a prediction from pixels. It is not a record of visitors and is not part of any score.

## How well it predicts fixations

Checked against FiWI (Shen and Zhao, "Webpage Saliency", ECCV 2014): 149 screenshots of web pages at 1360×768, with
the fixations of 11 people viewing each freely. One stimulus is a JPEG file and was left out, which
leaves 148 pages. Three standard measures are used, each averaged over the pages:

- **AUC**: whether fixated cells score higher than cells in general (0.5 is chance).
- **Shuffled AUC (sAUC)**: the same, but compared with where people looked on other pages, which cancels the bias every
  page shares (people look near the top left whatever is there). It measures only what the picture itself adds.
- **NSS**: the mean standardised score at the fixated cells (0 is chance).

| Model | AUC | sAUC | NSS |
|---|---|---|---|
| Spectral residual alone | 0.682 | 0.608 | 0.583 |
| Centre prior alone | 0.677 | 0.509 | 0.624 |
| Top-left prior alone | 0.664 | 0.518 | 0.554 |
| Spectral residual × centre prior | 0.717 | 0.585 | 0.750 |
| **Spectral residual × top-left prior (used)** | **0.729** | 0.588 | **0.826** |

What this shows:

- Saliency alone is about as good as assuming people look at the middle of the screen (AUC 0.682 against 0.677). Its
  sAUC of 0.608 shows that it does pick up something real in the picture.
- Combined, the two parts do better than either alone on AUC and NSS. sAUC drops slightly, as expected: the prior
  adds exactly the shared bias that sAUC removes.
- The estimate is well above chance but far from perfect. Use it to put findings in order, not to say where any one
  visitor will look.

## Reproduce

The dataset is linked from the
[project page](https://www-users.cse.umn.edu/~qzhao/webpage_saliency.html) (about 280 MB). It is read straight from
the zip file and never unpacked:

```sh
pnpm build
node validation/attention/grids.mjs path/to/webpage_dataset.zip grids.json
node validation/attention/metrics.mjs grids.json
```
