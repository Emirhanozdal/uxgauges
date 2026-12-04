# Validation study protocol (draft)

Status: draft, not yet registered. Catalogue version under test: 0.1.x.

The question: how often does each rule agree with independent expert evaluators, compared with how often the experts
agree with each other? Until this study reports, every rule ships as unvalidated and reports say so.

## 1. Pages

- 150 pages, stratified: marketing home pages, e-commerce listings and product pages, checkout and sign-up forms,
  SaaS dashboards (public demos), documentation, news, government services. At least one third in Turkish, the rest in
  English.
- Each page is frozen before rating: an MHTML snapshot plus the exact measurement report for that snapshot, at
  1440×900 and 390×844. Experts and the tool see the same state.
- Third-party screenshots are not redistributed. The published dataset holds URLs, snapshot dates, derived values and
  labels.
- A held-out split (30%, chosen by domain before any labels are seen) is used only for the final figures, so rules
  tuned on one site cannot leak into their own validation.

## 2. Raters

- Five UX practitioners with at least three years of evaluation experience, paid for their time, working
  independently. Experience and background are recorded.
- Training: a one-hour calibration session on 5 pages outside the study set, with the rubric below.

## 3. What raters record, per page

For each of Nielsen's 10 heuristics and legibility:

1. A compliance rating from 1 (severe problems) to 7 (no problems).
2. Each problem found: the element (selector or a box on the snapshot), a one-line description, the heuristic, and a
   severity from 0 to 4 on Nielsen's scale.

Raters do not see the tool's output.

## 4. Ceilings first

- Inter-rater agreement on compliance ratings: Krippendorff's alpha (ordinal), per heuristic.
- Agreement on problems: two problems match when they name the same element (same selector, or box overlap of at
  least 0.5) and the same heuristic. Pairwise F1 between raters gives the ceiling for problem detection.

Tool figures are read against these ceilings, not against 100%.

## 5. Tool figures

- Per scored rule: precision and recall of its failing elements against problems at least two raters reported, with a
  confusion matrix and bootstrap 95% intervals.
- A rule is marked validated when its precision is at least 0.9 on at least 30 pages where it applies, in the
  held-out split. Rules below that stay in the report as advisory and do not count towards a heuristic's score.
- Per heuristic: Spearman correlation and alpha between the tool's score and the mean expert rating.
- Determinism: each page measured five times from the same snapshot; measured rules must give identical values.
- Judged items (added in a later version): five runs per item at fixed settings, Fleiss' kappa across runs; items below
  0.6 are reported as unstable.

## 6. Registration and release

- Hypotheses, the matching rule, the precision bar and the split are registered (OSF) before any expert label is
  collected.
- Released together: this protocol, the labels (CC BY 4.0), the code at the tested version, and per-rule figures. Each
  figure names the catalogue version it was measured on.

## 7. Calibration data used before the study

- Reference set (`reference/`): percentiles for rules with a direction but no published threshold (basis `reference`).
- UICrit (CC BY 4.0): rater ceilings for mobile screens and, later, the judged items.
