# Validation study protocol (draft)

Status: draft, not yet registered. Catalogue version under test: 0.1.x.

Tools: `validation/pages.csv` (152 pages: 8 page types, 42% Turkish), `scripts/freeze.mjs` (snapshots and the tool's
report on the same load), `validation/form.html` (offline rating form; never opens the tool's report),
`scripts/agreement.mjs` (the analysis below; its statistics are checked against Krippendorff 2011's worked example).

The question: how often does each rule agree with independent expert evaluators, compared with how often the experts
agree with each other? Until this study reports, every rule ships as unvalidated and reports say so.

## 1. Pages

- 150 pages (the list has 152, so a few that no longer load can be dropped), stratified:
  marketing home pages, e-commerce listings and product pages, checkout and sign-up forms,
  SaaS dashboards (public demos), documentation, news, government services. At least one third in Turkish, the rest in
  English.
- Each page is frozen before rating: an MHTML snapshot, screenshots at 1440×900 (first screen and whole page) and
  390×844, and the tool's report from the same load. Experts and the tool see the same state.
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
2. Each problem found: a mark on the screenshot where it is, the heuristic, a severity from 0 to 4 on Nielsen's scale,
   and a one- or two-sentence description.

Raters do not see the tool's output.

## 4. Ceilings first

- Inter-rater agreement on compliance ratings: Krippendorff's alpha (ordinal), per heuristic.
- Agreement on problems: two problems match when they sit under the same heuristic on the same screenshot with marks
  within 48 px of each other. Pairwise F1 between raters gives the ceiling for problem detection.

- The reliability of the experts' mean: one rater's reliability (mean pairwise Spearman) lifted to k raters with the
  Spearman-Brown formula. Its square root is the highest correlation any tool could reach with that mean.

Tool figures are read against these ceilings, not against 100%. Each heuristic's held-out correlation is also reported
corrected for the panel's unreliability (Spearman's correction for attenuation; the tool is deterministic on a frozen
snapshot, so its own reliability is taken as 1).

## 5. Tool figures

- Per scored rule, per page where it applies: the rule flags the page when it fails or warns; the experts flag it when
  at least two raters marked a problem of severity 2 or more under the rule's heuristic. Precision and recall of the
  rule's flags against the experts'.
- A rule is marked validated when its precision is at least 0.9 on at least 30 pages where it applies, in the
  held-out split. Rules below that stay in the report as advisory and do not count towards a heuristic's score.
- Per heuristic: Spearman correlation and alpha between the tool's score and the mean expert rating.
- Determinism: each page measured five times from the same snapshot; measured rules must give identical values.
- Judged items: five runs per item at fixed settings; the tool already reports per-item agreement and marks items below
  80% agreement as unstable. The study adds Fleiss' kappa across runs over all pages, and the judged answers' precision
  and recall against the experts, like the scored rules'.

## 6. Beyond the 150 pages

Corpus-level figures (for example, the share of Turkish government pages without visible keyboard focus) come from the
tool on a large crawl, corrected by the gap between tool and experts on the labelled pages: prediction-powered inference
(Angelopoulos et al., Science 2023), reported next to the interval from the labelled pages alone.

## 7. Registration and release

- Hypotheses, the matching rule, the precision bar and the split are registered (OSF) before any expert label is
  collected.
- Released together: this protocol, the labels (CC BY 4.0), the code at the tested version, and per-rule figures. Each
  figure names the catalogue version it was measured on.

## 8. Calibration data used before the study

- Reference set (`reference/`): percentiles for rules with a direction but no published threshold (basis `reference`).
- UICrit (CC BY 4.0): rater ceilings for mobile screens and, later, the judged items.
