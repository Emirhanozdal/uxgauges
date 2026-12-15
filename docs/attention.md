# Attention estimate

The HTML report (`--html`) can lay an attention estimate over the picture of the page. It also orders failing and
warning rules so that those whose elements sit where the estimate is high come first. This page says what the
estimate is, what it was fitted to, and how well it predicts where people look.

## What it is

The screenshot is divided into a grid 96 cells across, with square cells. For each cell, twelve picture features are
read:

- spectral residual saliency (Hou and Zhang, CVPR 2007) at three scales, computed in the pixel module
  (`pixels/src/saliency.rs`);
- brightness and its spread (texture);
- edge strength, overall, horizontal and vertical;
- saturation;
- the two opponent colour channels and their spread.

Each feature is standardised over the first screen and taken three ways: as it is, blurred over two cells, and as its
difference from the surround (six cells). With the cell's position on the screen, that gives 38 inputs.

The model is 300 gradient-boosted decision trees of depth 4 with logistic loss and second-order gain, the method of
XGBoost. It is implemented without dependencies in `validation/attention/ml.mjs`. The settings were fixed before any
results were seen: learning rate 0.05, half the samples per tree, 32 bins per input.

The model is data: `src/attention-model.json` holds the trees, the data sets they were fitted to, and the scores below.
`validation/attention/train.mjs` writes it, and `src/attention.ts` reads it. Fitting it again on more data changes
only that file.

Below the first screen, the position inputs keep their value at the fold, and the estimate halves with each further
screen. Both data sets show one screen per page, so this part is a choice the data cannot check.

It is a prediction from pixels. It is not a record of visitors and is not part of any score.

## Data

| Data set | Pages | People |
|---|---|---|
| FiWI (Shen and Zhao, "Webpage Saliency", ECCV 2014) | 148 web pages at 1360×768 | 11 |
| UEyes (Jiang et al., "UEyes: Understanding Visual Saliency across User Interface Types", CHI 2023), web pages only | 495 | 62 across the whole data set |

FiWI has 149 pages; one stimulus is a JPEG file and was left out. UEyes fixations are its 7-second fixation maps.

## How well it predicts fixations

Three standard measures are used, each averaged over pages and computed on the model's probability output:

- **AUC**: how often a cell people looked at scores higher than a random cell (0.5 is chance).
- **Shuffled AUC (sAUC)**: the same, but against cells people looked at on other pages. This cancels the bias every
  page shares (people look near the top left whatever is there), so it measures only what the picture itself adds.
- **NSS**: the mean standardised score at the cells people looked at (0 is chance).

Every score is on pages the model was not fitted to.

| Test | Logistic regression | **Boosted trees (used)** |
|---|---|---|
| Fitted on FiWI, scored on UEyes | AUC 0.723, sAUC 0.613, NSS 0.764 | AUC 0.727, sAUC 0.631, NSS 0.819 |
| Fitted on UEyes, scored on FiWI | AUC 0.792, sAUC 0.662, NSS 1.188 | AUC 0.794, sAUC 0.660, NSS 1.180 |
| Fitted on both (5-fold), unseen FiWI pages | AUC 0.791, sAUC 0.656, NSS 1.203 | **AUC 0.807, sAUC 0.676, NSS 1.273** |
| Fitted on both (5-fold), unseen UEyes pages | AUC 0.738, sAUC 0.615, NSS 0.865 | **AUC 0.757, sAUC 0.637, NSS 0.978** |

For reference, on UEyes web pages:

| Estimate | AUC | sAUC | NSS |
|---|---|---|---|
| Centre prior alone | 0.617 | 0.500 | 0.395 |
| Earlier logistic model, fitted on FiWI only | 0.725 | 0.625 | 0.765 |

What this shows:

- On pages it has not seen, the shipped model ranks a spot people looked at above a random one 76% of the time on
  UEyes pages and 81% on FiWI pages, which are older.
- The trees do better than logistic regression in every test. The gain is small across data sets and clear when both
  are fitted together.
- A model fitted on one data set loses accuracy on the other. FiWI alone, scored on UEyes, gives 0.727. Fitting on
  both raises that to 0.757. More varied data helps more than a more complex model.
- Most of the gain over the centre prior comes from the picture: sAUC 0.637 against 0.500.
- Where one particular visitor looks still varies. Use the estimate to put findings in order, not to say where any
  one visitor will look.

## Phone screens

The report also shows the estimate on its phone picture, made with the same model. The model was fitted to desktop
web pages only, so it was checked on the 495 phone app screens in UEyes (1080×1920), none of which it had seen:

| Estimate, on the 495 phone screens | AUC | sAUC | NSS |
|---|---|---|---|
| Centre prior alone | 0.576 | 0.491 | 0.237 |
| Where people looked on the other phone screens, averaged (5-fold) | 0.702 | 0.509 | 0.713 |
| **The shipped model** | **0.756** | **0.636** | **0.986** |
| The same, with screens scaled to 390 pixels wide, as the report takes them | 0.755 | 0.635 | 0.980 |
| Trees fitted to phone screens only (5-fold) | 0.772 | 0.645 | 1.079 |
| Trees fitted to all three sets (5-fold) | 0.765 | 0.642 | 1.035 |

What this shows:

- On phone screens the shipped model does as well as on UEyes web pages (0.756 against 0.757), and the picture adds
  as much: sAUC 0.636.
- Picture width does not matter here: at 390 pixels the scores are the same.
- Fitting on phone screens gains 0.016 AUC, and fitting on all three sets costs a little on desktop pages (unseen FiWI
  0.803 against 0.807, UEyes web 0.756 against 0.757). One model is kept for both.
- These are app screens, not phone web pages, and both data sets show people a still screenshot. Scrolling on a phone
  is not covered.

## Reproduce

Both data sets are read without unpacking.

- FiWI: from the [project page](https://www-users.cse.umn.edu/~qzhao/webpage_saliency.html), about 280 MB.
- UEyes: [Zenodo record 8010312](https://zenodo.org/records/8010312), CC BY 4.0. The archive is 12.9 GB; only the 495
  web page screenshots and their fixation maps, about 270 MB, are fetched, by range, one file at a time.

```sh
pnpm build
node validation/attention/fiwi.mjs path/to/webpage_dataset.zip fiwi.jsonl
node validation/attention/ueyes-list.mjs validation/attention/ueyes-files.json   # the archive's index, by range
# in a work directory holding types.csv (UEyes_dataset/image_types.csv from the archive):
node path/to/validation/attention/ueyes.mjs                                       # writes ueyes-feat.jsonl
node validation/attention/train.mjs fiwi.jsonl ueyes-feat.jsonl                   # the scores above
node validation/attention/train.mjs fiwi.jsonl ueyes-feat.jsonl --write           # fit on all and write the model
# phone screens (about 55 MB more), at their own size and at 390 pixels wide:
UEYES_CATEGORY=mobile node path/to/validation/attention/ueyes.mjs                 # writes ueyes-mobile-feat.jsonl
UEYES_CATEGORY=mobile UEYES_WIDTH=390 node path/to/validation/attention/ueyes.mjs # writes ueyes-mobile-feat-w390.jsonl
node validation/attention/mobile.mjs fiwi.jsonl ueyes-feat.jsonl ueyes-mobile-feat.jsonl ueyes-mobile-feat-w390.jsonl
```

Training samples cells at random from a fixed seed, so the same inputs give the same model.
