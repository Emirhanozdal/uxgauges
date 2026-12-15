# Attention estimate

The HTML report (`--html`) can lay an attention estimate over the picture of the page. It also orders failing and
warning rules so that those whose elements sit where the estimate is high come first. This page says what the
estimate is and how well it predicts where people look.

## What it is

A logistic model over a grid of cells, 96 across, with square cells. For each cell it reads twelve picture features:

- spectral residual saliency (Hou and Zhang, CVPR 2007) at three scales, computed in the pixel module
  (`pixels/src/saliency.rs`);
- brightness and its spread (texture);
- edge strength, overall, horizontal and vertical;
- saturation;
- the two opponent colour channels and their spread.

Each feature is standardised over the first screen and taken three ways: as it is, blurred over two cells, and as its
difference from the surround (six cells). Twenty position terms on a 5×4 grid over the first screen are added to
these. The weights were fitted to the fixations of 11 people on the 148 web pages of FiWI (Shen and Zhao, "Webpage
Saliency", ECCV 2014). The code is in `src/attention.ts`.

Below the first screen, the position terms keep their value at the fold, and the estimate halves with each further
screen. FiWI pages are one screen each, so this part is a choice the data cannot check.

It is a prediction from pixels. It is not a record of visitors and is not part of any score.

## How well it predicts fixations

The model was scored by 5-fold cross-validation over pages: fitted on four fifths of the pages, then scored on the fifth
it had not seen, five times over. FiWI has 149 pages; one stimulus is a JPEG file and was left out. Three standard
measures are used, each averaged over the pages:

- **AUC**: how often a fixated cell scores higher than a random cell (0.5 is chance).
- **Shuffled AUC (sAUC)**: the same, but against cells people fixated on other pages. This cancels the bias every page
  shares (people look near the top left whatever is there), so it measures only what the picture itself adds.
- **NSS**: the mean standardised score at the fixated cells (0 is chance).

| Model | AUC | sAUC | NSS |
|---|---|---|---|
| Spectral residual alone | 0.682 | 0.608 | 0.583 |
| Centre prior alone | 0.677 | 0.509 | 0.624 |
| Spectral residual × a fixed top-left prior | 0.729 | 0.574 | 0.826 |
| **Fitted model, on pages it was not fitted to (used)** | **0.812** | **0.686** | **1.171** |

The rows above the fitted model need no fitting. The sAUC of the fixed-prior row was scored against the same
other-page fixations as the fitted model, which is why it differs slightly from an earlier figure of 0.588.

What this shows:

- The fitted model ranks a fixated cell above a random one 81% of the time on pages it has not seen. It is better
  than the simpler estimates on all three measures.
- Its sAUC of 0.686 shows that most of the gain comes from the picture, not only from position.
- Fitted on all 148 pages, the shipped code scores AUC 0.815 on them, end to end from the PNG files. That figure is
  in-sample. It checks that the code computes what was fitted; it is not a measure of accuracy.
- Where one particular visitor looks still varies. Use the estimate to put findings in order, not to say where any
  one visitor will look.
- FiWI pages are from 2013, shown at 1360×768. Page design has changed since then, and the model has not been
  checked on other eye-tracking data.

## Reproduce

The dataset is linked from the
[project page](https://www-users.cse.umn.edu/~qzhao/webpage_saliency.html) (about 280 MB). The scripts read it
straight from the zip file and never unpack it:

```sh
pnpm build
node validation/attention/features.mjs path/to/webpage_dataset.zip feat.json   # per-cell features and fixations
node validation/attention/fit.mjs feat.json model.json                          # cross-validated scores, then weights fitted on all pages
node validation/attention/check.mjs path/to/webpage_dataset.zip                # the shipped code, end to end
```

Training samples non-fixated cells at random, so weights from a new fit differ slightly from those in
`src/attention.ts`.
