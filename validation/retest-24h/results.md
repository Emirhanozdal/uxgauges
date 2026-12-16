## Results

53 pages measured twice. Run A 2026-12-15T08:31:01.064Z to 2026-12-15T08:57:58.847Z; run B 2026-12-16T06:24:43.772Z to 2026-12-16T06:48:51.634Z.

### Rule status

| Measure | Value |
|---|---|
| Rule results compared (scored rule x viewport x page; judged and report-only rules left out) | 4252 |
| Same status in both runs | 98.0% |
| Cohen's kappa, status (pass, warn, fail, n/a, error) | 0.966 (95% CI 0.953 to 0.978, bootstrap over pages) |
| Krippendorff's alpha, nominal | 0.966 |
| Results applied in both runs | 2818 |
| Same verdict when applied in both (pass, warn, fail) | 97.9% (kappa 0.942) |
| Pages with at least one rule changing status | 27 of 53 |

### Heuristic scores

ICC(2,1): two-way random effects, absolute agreement, single measurement. Scores run 0 to 100. A heuristic with no applicable rule on a page has no score; pages scored in one run only are counted separately.

| Heuristic | Pages | ICC(2,1) (95% CI) | Spearman | Mean abs. difference | Largest difference | Identical | Scored in one run only |
|---|---|---|---|---|---|---|---|
| H1 | 53 | 0.897 (0.78 to 0.97) | 0.906 | 3.30 | 33 | 43 | 0 |
| H2 | 53 | 0.999 (0.99 to 1.00) | 0.880 | 0.17 | 4 | 50 | 0 |
| H3 | 49 | 0.998 (0.99 to 1.00) | 0.999 | 0.20 | 8 | 47 | 0 |
| H4 | 53 | 0.972 (0.93 to 1.00) | 0.960 | 1.13 | 18 | 41 | 0 |
| H5 | 53 | 0.962 (0.87 to 1.00) | 0.953 | 1.45 | 50 | 49 | 0 |
| H6 | 53 | 0.979 (0.93 to 1.00) | 0.958 | 0.92 | 25 | 48 | 0 |
| H7 | 53 | 0.999 (0.99 to 1.00) | 0.996 | 0.13 | 5 | 50 | 0 |
| H8 | 53 | 0.930 (0.83 to 0.99) | 0.919 | 2.51 | 34 | 34 | 0 |
| H9 | 10 | 0.640 (0.00 to 1.00) | 0.667 | 5.00 | 50 | 9 | 1 |
| H10 | 53 | 1.000 (1.00 to 1.00) | 1.000 | 0.00 | 0 | 53 | 0 |
| L | 53 | 0.907 (0.79 to 1.00) | 0.926 | 1.00 | 22 | 44 | 0 |
| D | 53 | 0.889 (0.57 to 1.00) | 0.900 | 0.94 | 50 | 52 | 0 |
| P | 53 | 0.918 (0.86 to 0.97) | 0.920 | 5.06 | 34 | 30 | 0 |
| T | 53 | 1.000 (1.00 to 1.00) | 1.000 | 0.00 | 0 | 53 | 0 |
| A | 52 | 0.999 (1.00 to 1.00) | 1.000 | 0.15 | 4 | 48 | 0 |

### Measured values

78 rule-viewport pairs had a numeric value on at least 5 pages in both runs. Median ICC(2,1): 0.997. The ten lowest:

| Rule | Pages with a value | ICC(2,1) | Spearman | Identical values |
|---|---|---|---|---|
| h9.error-shown@desktop | 10 | 0.640 | 0.667 | 9 |
| p.cls@mobile | 53 | 0.656 | 0.841 | 40 |
| d.urgency@desktop | 53 | 0.662 | 0.700 | 52 |
| p.lcp@mobile | 52 | 0.665 | 0.848 | 4 |
| p.blocking@mobile | 53 | 0.742 | 0.970 | 7 |
| l.text-clipped@mobile | 53 | 0.826 | 0.824 | 49 |
| h8.cta-competition@desktop | 53 | 0.854 | 0.940 | 48 |
| l.text-overlap@mobile | 52 | 0.881 | 0.714 | 51 |
| h6.unlabelled-fields@desktop | 18 | 0.887 | 0.886 | 17 |
| h8.colourfulness@desktop | 47 | 0.913 | 0.916 | 26 |

### Rules that changed status

47 rule-viewport pairs changed status on at least one page.

| Rule | Pages changed | Of | Kappa |
|---|---|---|---|
| h1.busy-state@desktop | 9 | 53 | 0.63 |
| p.lcp@mobile | 9 | 53 | 0.72 |
| h8.feature-congestion@desktop | 3 | 53 | 0.92 |
| h8.fold-elements@desktop | 3 | 53 | 0.88 |
| p.blocking@mobile | 3 | 53 | 0.90 |
| p.cls@mobile | 3 | 53 | 0.64 |
| h1.response-time@desktop | 2 | 53 | 0.95 |
| h2.sentence-length@desktop | 2 | 53 | 0.93 |
| h4.across-pages@desktop | 2 | 53 | 0.95 |
| h4.button-styles@desktop | 2 | 53 | 0.95 |
| h4.headings@desktop | 2 | 53 | 0.93 |
| h4.link-distinct@desktop | 2 | 53 | 0.94 |
| h6.label-in-name@desktop | 2 | 53 | 0.94 |
| h8.contour-density@desktop | 2 | 53 | 0.94 |
| h8.cta-competition@desktop | 2 | 53 | 0.78 |
| h8.motion@desktop | 2 | 53 | 0.82 |
| h8.subband-entropy@desktop | 2 | 53 | 0.94 |
| h9.error-placed@desktop | 2 | 53 | 0.87 |
| h9.error-shown@desktop | 2 | 53 | 0.88 |
| l.body-size@mobile | 2 | 53 | 0.93 |
| l.contrast@desktop | 2 | 53 | 0.90 |
| l.text-overlap@mobile | 2 | 53 | 0.49 |
| d.cookie-reject@desktop | 1 | 53 | 0.93 |
| h2.formats@desktop | 1 | 53 | 0.85 |
| h3.dialog-close@desktop | 1 | 53 | 0.94 |
| h3.new-window@desktop | 1 | 53 | 0.93 |
| h4.logo-home@desktop | 1 | 53 | 0.97 |
| h4.radii@desktop | 1 | 53 | 0.97 |
| h4.same-name@desktop | 1 | 53 | 0.97 |
| h4.text-colors@desktop | 1 | 53 | 0.97 |
| h5.autocomplete@desktop | 1 | 53 | 0.96 |
| h5.constraints@desktop | 1 | 53 | 0.00 |
| h5.input-types@mobile | 1 | 53 | 0.96 |
| h5.required-marked@desktop | 1 | 53 | 0.94 |
| h5.target-size@mobile | 1 | 53 | 0.93 |
| h6.icon-only@desktop | 1 | 53 | 0.93 |
| h6.link-purpose@desktop | 1 | 53 | 0.93 |
| h6.nav-visible@desktop | 1 | 53 | 0.96 |
| h6.unlabelled-fields@desktop | 1 | 53 | 0.96 |
| h7.pointer-only@desktop | 1 | 53 | 0.92 |
| h7.tab-order@desktop | 1 | 53 | 0.96 |
| h8.overlays@mobile | 1 | 53 | 0.96 |
| h9.error-kept@desktop | 1 | 53 | 0.94 |
| i.expansion@desktop | 1 | 53 | 0.96 |
| l.line-length@desktop | 1 | 53 | 0.97 |
| l.text-clipped@mobile | 1 | 53 | 0.74 |
| l.ui-text-size@desktop | 1 | 53 | 0.91 |
