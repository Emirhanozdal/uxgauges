## Results

53 pages measured twice. Run A 2026-12-14T07:20:49.175Z to 2026-12-14T07:53:09.190Z; run B 2026-12-14T07:53:36.128Z to 2026-12-14T08:23:26.455Z.

### Rule status

| Measure | Value |
|---|---|
| Rule results compared (scored rule x viewport x page; judged and report-only rules left out) | 4136 |
| Same status in both runs | 98.6% |
| Cohen's kappa, status (pass, warn, fail, n/a, error) | 0.977 (95% CI 0.965 to 0.986, bootstrap over pages) |
| Krippendorff's alpha, nominal | 0.977 |
| Results applied in both runs | 2742 |
| Same verdict when applied in both (pass, warn, fail) | 98.5% (kappa 0.960) |
| Pages with at least one rule changing status | 26 of 53 |

### Heuristic scores

ICC(2,1): two-way random effects, absolute agreement, single measurement. Scores run 0 to 100. A heuristic with no applicable rule on a page has no score; pages scored in one run only are counted separately.

| Heuristic | Pages | ICC(2,1) (95% CI) | Spearman | Mean abs. difference | Largest difference | Identical | Scored in one run only |
|---|---|---|---|---|---|---|---|
| H1 | 53 | 0.912 (0.80 to 0.98) | 0.903 | 2.45 | 33 | 47 | 0 |
| H2 | 53 | 1.000 (1.00 to 1.00) | 1.000 | 0.00 | 0 | 53 | 0 |
| H3 | 49 | 0.993 (0.97 to 1.00) | 0.972 | 0.43 | 13 | 47 | 0 |
| H4 | 53 | 0.993 (0.98 to 1.00) | 0.989 | 0.53 | 10 | 45 | 0 |
| H5 | 53 | 0.992 (0.97 to 1.00) | 0.995 | 0.47 | 25 | 52 | 0 |
| H6 | 53 | 0.986 (0.94 to 1.00) | 0.995 | 0.58 | 25 | 49 | 0 |
| H7 | 53 | 1.000 (1.00 to 1.00) | 1.000 | 0.00 | 0 | 53 | 0 |
| H8 | 53 | 0.968 (0.92 to 0.99) | 0.960 | 1.51 | 19 | 42 | 0 |
| H9 | 11 | 1.000 (1.00 to 1.00) | 1.000 | 0.00 | 0 | 11 | 0 |
| H10 | 53 | 1.000 (1.00 to 1.00) | 1.000 | 0.00 | 0 | 53 | 0 |
| L | 53 | 0.988 (0.95 to 1.00) | 0.965 | 0.30 | 10 | 50 | 0 |
| D | 53 | 1.000 (1.00 to 1.00) | 1.000 | 0.00 | 0 | 53 | 0 |
| P | 53 | 0.905 (0.82 to 0.96) | 0.932 | 5.94 | 55 | 35 | 0 |
| T | 53 | 1.000 (1.00 to 1.00) | 1.000 | 0.00 | 0 | 53 | 0 |

### Measured values

73 rule-viewport pairs had a numeric value on at least 5 pages in both runs. Median ICC(2,1): 1.000. The ten lowest:

| Rule | Pages with a value | ICC(2,1) | Spearman | Identical values |
|---|---|---|---|---|
| h8.motion@desktop | 53 | 0.565 | 0.860 | 50 |
| p.cls@mobile | 53 | 0.567 | 0.962 | 38 |
| p.lcp@mobile | 52 | 0.663 | 0.875 | 1 |
| p.blocking@mobile | 53 | 0.698 | 0.982 | 11 |
| h8.overlays@mobile | 53 | 0.904 | 0.940 | 52 |
| h8.contour-density@desktop | 53 | 0.913 | 0.907 | 34 |
| h8.feature-congestion@desktop | 53 | 0.915 | 0.915 | 30 |
| h8.colourfulness@desktop | 53 | 0.925 | 0.946 | 36 |
| h8.subband-entropy@desktop | 53 | 0.936 | 0.925 | 27 |
| h7.fitts@desktop | 41 | 0.951 | 0.906 | 36 |

### Rules that changed status

31 rule-viewport pairs changed status on at least one page.

| Rule | Pages changed | Of | Kappa |
|---|---|---|---|
| p.lcp@mobile | 8 | 53 | 0.75 |
| h1.busy-state@desktop | 4 | 53 | 0.84 |
| h8.contour-density@desktop | 3 | 53 | 0.89 |
| h8.feature-congestion@desktop | 3 | 53 | 0.90 |
| h8.motion@desktop | 3 | 53 | 0.79 |
| h8.subband-entropy@desktop | 3 | 53 | 0.90 |
| p.cls@mobile | 3 | 53 | 0.74 |
| h1.response-time@desktop | 2 | 53 | 0.95 |
| h2.sentence-length@desktop | 2 | 53 | 0.93 |
| h3.escape@desktop | 2 | 53 | 0.94 |
| h3.focus-return@desktop | 2 | 53 | 0.93 |
| h4.font-sizes@desktop | 2 | 53 | 0.92 |
| h6.icon-only@desktop | 2 | 53 | 0.85 |
| h6.label-in-name@desktop | 2 | 53 | 0.94 |
| p.blocking@mobile | 2 | 53 | 0.93 |
| h4.across-pages@desktop | 1 | 53 | 0.97 |
| h4.button-styles@desktop | 1 | 53 | 0.97 |
| h4.font-families@desktop | 1 | 53 | 0.93 |
| h4.headings@desktop | 1 | 53 | 0.96 |
| h4.same-name@desktop | 1 | 53 | 0.97 |
| h5.input-types@mobile | 1 | 53 | 0.95 |
| h5.target-size@mobile | 1 | 53 | 0.94 |
| h6.label-proximity@desktop | 1 | 53 | 0.74 |
| h8.cta-competition@desktop | 1 | 53 | 0.90 |
| h8.fold-elements@desktop | 1 | 53 | 0.96 |
| h8.overlays@mobile | 1 | 53 | 0.96 |
| l.all-caps@desktop | 1 | 53 | 0.96 |
| l.contrast@desktop | 1 | 53 | 0.94 |
| l.justified@desktop | 1 | 53 | 0.96 |
| l.line-height@desktop | 1 | 53 | 0.97 |
| l.line-length@desktop | 1 | 53 | 0.97 |
