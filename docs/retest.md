# Test-retest: the same pages measured twice

Data: 53 public pages that need no sign-in, in seven kinds (government 7, news 6, e-commerce 9, SaaS marketing 8, documentation 8, blogs 8, sign-up and contact forms 7), listed in `validation/retest/pages.json`. Each page was measured twice with `node dist/cli.mjs <url> --json`: desktop and phone width, interaction probes and other pages of the site on, no `--judge`. Tool catalogue 0.1.3, axe-core 4.14.1, Chrome 158, run 2026-12-14 from one machine and network.

**The two runs were on the same day, about 31 minutes apart for each page (30 to 33).** The plan called for at least 24 hours between them. A same-day retest separates the tool's own noise from page timing, but it misses what changes on a page from one day to the next (new articles, A/B tests, campaigns); read the figures below as an upper bound on day-to-day stability. To repeat the second run a day or more later: `node scripts/retest.mjs run b && node scripts/retest.mjs analyse` (overwrites `run-b/`; the same-day run stays in git history). A later pair, a day apart and measured with a single version (0.1.8), is under [A day apart](#a-day-apart): agreement stays at 98.0% (kappa 0.966), against 98.6% (0.977) here.

Raw reports: `validation/retest/run-a/`, `validation/retest/run-b/`, each with a `log.json` of timings. Figures: `validation/retest/results.md` and `results.json`, from `node scripts/retest.mjs analyse`.

## Pages left out

64 pages were tried in run A: the 56 in `candidates.json`, then 8 replacements (`replacements.json`) for the kinds that had lost pages. 11 were left out, all because the site served a bot check or access wall and the tool refused to measure it; no page was left out for any other reason, and all 53 kept pages were measured in both runs.

| Kind | Pages left out | Wall |
|---|---|---|
| Government | gov.ie | 403 |
| News | apnews.com, reuters.com, theatlantic.com | challenge page, captcha, 403 |
| E-commerce | uniqlo.com, lego.com, warbyparker.com, etsy.com | access denied, challenge page, 403, captcha |
| Forms | github.com/signup, airtable.com/signup, login.mailchimp.com/signup | captcha, challenge, captcha |

So the sample leans away from sites with strict bot protection, which skews toward large retailers and news publishers.

## Method

- Rule status: every scored rule at each viewport on each page, compared between runs. Judged rules (skipped without `--judge`) and report-only rules (status `info`) are left out, since their status cannot change; report-only values still count under measured values. Statuses: pass, warn, fail, n/a (the rule did not apply), error (the rule could not be measured). Cohen's kappa and Krippendorff's alpha (nominal) over all comparisons; a 95% interval by resampling pages (1,000 replicates).
- Measured values: ICC(2,1), two-way random effects, absolute agreement, single measurement (Shrout and Fleiss 1979; McGraw and Wong 1996), and Spearman's rho, for each rule and viewport with a value on at least 5 pages in both runs.
- Heuristic scores (0 to 100): ICC(2,1) with a 95% bootstrap interval over pages, Spearman's rho, mean absolute difference and the largest difference.
- Agreement statistics come from `scripts/stats.mjs` (checked against Krippendorff's 2011 worked examples) and `scripts/retest.mjs`.

## Results

### Rule status

| Measure | Value |
|---|---|
| Rule results compared (scored rule x viewport x page) | 4,136 |
| Same status in both runs | 98.6% (59 changed) |
| Cohen's kappa | 0.977 (95% CI 0.965 to 0.986) |
| Krippendorff's alpha, nominal | 0.977 |
| Results that applied in both runs (pass, warn or fail) | 2,742 |
| Same verdict among those | 98.5% (kappa 0.960) |
| Pages with at least one rule changing status | 26 of 53 |

Half the pages had at least one change, but the changes are few per page: 59 in all over 26 pages.

### Heuristic scores

| Heuristic | Pages | ICC(2,1) (95% CI) | Spearman | Mean abs. difference | Largest difference | Identical |
|---|---|---|---|---|---|---|
| H1 Visibility of system status | 53 | 0.912 (0.80 to 0.98) | 0.903 | 2.45 | 33 | 47 |
| H2 Match with the real world | 53 | 1.000 | 1.000 | 0.00 | 0 | 53 |
| H3 User control and freedom | 49 | 0.993 (0.97 to 1.00) | 0.972 | 0.43 | 13 | 47 |
| H4 Consistency and standards | 53 | 0.993 (0.98 to 1.00) | 0.989 | 0.53 | 10 | 45 |
| H5 Error prevention | 53 | 0.992 (0.97 to 1.00) | 0.995 | 0.47 | 25 | 52 |
| H6 Recognition rather than recall | 53 | 0.986 (0.94 to 1.00) | 0.995 | 0.58 | 25 | 49 |
| H7 Flexibility and efficiency | 53 | 1.000 | 1.000 | 0.00 | 0 | 53 |
| H8 Aesthetic and minimalist design | 53 | 0.968 (0.92 to 0.99) | 0.960 | 1.51 | 19 | 42 |
| H9 Error recovery | 11 | 1.000 | 1.000 | 0.00 | 0 | 11 |
| H10 Help and documentation | 53 | 1.000 | 1.000 | 0.00 | 0 | 53 |
| L Legibility | 53 | 0.988 (0.95 to 1.00) | 0.965 | 0.30 | 10 | 50 |
| D Deceptive patterns | 53 | 1.000 | 1.000 | 0.00 | 0 | 53 |
| P Performance | 53 | 0.905 (0.82 to 0.96) | 0.932 | 5.94 | 55 | 35 |
| T Trust and credibility | 53 | 1.000 | 1.000 | 0.00 | 0 | 53 |

H9 is scored only on pages with a form the probes could submit. No heuristic was scored in one run and not the other. The two lowest, Performance and H1, are the two that rest on timing: page-load metrics on a throttled phone profile, and how fast controls react.

### Measured values

73 rule-viewport pairs had a value on at least 5 pages in both runs. Median ICC(2,1) 1.000; 69 of 73 at 0.90 or above. The four below 0.75:

| Rule | Pages | ICC(2,1) | Spearman | Identical values |
|---|---|---|---|---|
| h8.motion (desktop) | 53 | 0.565 | 0.860 | 50 |
| p.cls (phone) | 53 | 0.567 | 0.962 | 38 |
| p.lcp (phone) | 52 | 0.663 | 0.875 | 1 |
| p.blocking (phone) | 53 | 0.698 | 0.982 | 11 |

For h8.motion and p.cls, values match exactly on most pages and the low ICC comes from one or two pages with a large jump (Dropbox 6 animated elements against 1; Bellroy layout shift 0.12 against 0.55). For p.blocking the ranking holds (rho 0.98) while absolute milliseconds move. p.lcp is a single throttled load per run, so its value is rarely identical and its rank order is the least stable.

### The ten rules that changed most often

| Rule | Pages changed (of 53) | Kappa | Cause |
|---|---|---|---|
| p.lcp (phone) | 8 | 0.75 | Timing: one load on a throttled profile; 7 of 8 are the same element drawn 0.4 to 4.8 s apart, enough to cross from one status band to the next (status follows the rule's score: pass at 0.9 and above, fail at 0.3 and below). On Slack the largest element switched from the headline (1.8 s) to a carousel video (36.7 s): see tool issues. |
| h1.busy-state (desktop) | 4 | 0.84 | Timing: the rule applies only when a clicked control's request is still waiting; on 4 pages a request was pending in one run and not the other, so the rule flipped between n/a and a verdict. |
| h8.contour-density (desktop) | 3 | 0.89 | Changing content in the first screen: rotating hero and live headlines (Figma, Muji); BBC News see tool issues. |
| h8.feature-congestion (desktop) | 3 | 0.90 | Live content and animated heroes (BBC News, Al Jazeera, Dropbox). |
| h8.motion (desktop) | 3 | 0.79 | Animation caught at a different moment: a sweep running in one run only (Notion), an animated circle in one run only (Figma), two animated shapes in one run and a video in the other (Dropbox). |
| h8.subband-entropy (desktop) | 3 | 0.90 | Same pages and cause as the two clutter metrics above. |
| p.cls (phone) | 3 | 0.74 | Late content: a hero video loading at a different point (IKEA), a third-party sign-in prompt iframe (Figma), a promotional section arriving late (Bellroy). |
| h1.response-time (desktop) | 2 | 0.95 | Timing on the Guardian (the probes found reacting controls in one run only); on Node.js docs one control reacted inside the window in run B only. |
| h2.sentence-length (desktop) | 2 | 0.93 | Content: on Figma and Glossier the running text fell below the rule's minimum in run B, so it did not apply. |
| h3.escape (desktop) | 2 | 0.94 | Guardian: the menu was found in run B only (timing). Zoom sign-up: a probe error in run A (tool issue). |

h3.focus-return, h4.font-sizes, h6.icon-only, h6.label-in-name and p.blocking also changed on 2 pages each; 16 more rules changed on one page each. No change traced to an A/B test with certainty: the pages that showed different content (Figma, Muji, Glossier) rotate content on every load, and two runs cannot separate rotation from an experiment.

### Tool issues found

Reported here, not fixed in this study.

1. **Probe timeout on CNN.** The interaction probes took longer than their 120 s limit on edition.cnn.com in both runs, so h1.response-time, h1.busy-state, h3.escape and h3.focus-return were `error` both times. Consistent, so it does not lower agreement, but those four rules never measure that page.
2. **Navigation during a probe on Zoom sign-up.** In run A the Escape probe failed with "Execution context was destroyed, most likely because of a navigation"; in run B the same probe passed. A page navigating while the probe runs should be retried or reported as n/a rather than error.
3. **A 36.7 s LCP on Slack.** In run B the phone LCP was a carousel video drawn at 36.7 s, against the headline at 1.8 s in run A. Later found not to be a tool error (see "After the fixes").
4. **Near-empty first screen on BBC News in run A.** Contour density 0.59% against 4.14% in run B, with feature congestion (1.83 against 4.63) and subband entropy (1.77 against 3.11) also much lower. That fits a screenshot taken before the content painted, or an overlay covering the page; screenshots were not kept, so the cause is not confirmed.

### After the fixes

The four issues were then addressed in the tool and the four pages measured twice more with the fixed build
(`validation/retest/after-fixes/`, 2026-12-14, a few minutes apart):

| Page | Issue | Fix | After |
|---|---|---|---|
| edition.cnn.com | probes ran past 120 s | probe copies served from the run's cache wait for the load event or a quiet network, whichever comes first, at most 15 s (the page's load event never fires) | all four probe rules measured or n/a in both runs; 64 s per run |
| zoom.us/signup | probe error after a navigation | a control that reloads or replaces the page is skipped instead of failing the probe | h3.escape and h3.focus-return pass in both runs |
| bbc.com/news | near-empty first screen | when a fixed layer covers at least 80% of the first screen, the four clutter metrics report why they were not measured | no layer was shown in these two runs; clutter metrics within 0.002 to 0.5 of each other |
| slack.com | 36.7 s LCP | see below | 2.18 s in one run, 36.55 s in the other |

slack.com was misdiagnosed above. The 36.6 s element is the page's main billboard video, not a later carousel slide:
on the throttled phone load its first frame arrives after about 32 s and the page's load event never fires within
60 s. That is a real largest contentful paint (a lab tool with a 45 s load limit would report it too), so it is not a
tool error. The difference between runs comes from whether the video has painted by the time the page is measured.
The change made for it (candidates after the load event plus 5 s are left out) still helps pages whose content swaps
after load, and it does nothing here because there is no load event.

h1.busy-state still moves between n/a and a verdict on cnn.com and bbc.com: whether a clicked control's request is
still pending depends on timing, as described above.

Pages also follow the machine's locale: Figma served Turkish in both runs. That does not change agreement but does change what the language rules read.

## A day apart

The same 53 pages measured twice with uxgauges 0.1.8 (tag `v0.1.8`, catalogue 0.1.3), the second run starting about
21.5 hours after the first: run A 2026-12-15 08:31 to 08:58 UTC, run B 2026-12-16 06:24 to 06:48 UTC. The plan was 24
hours; the second run was started earlier. Both runs used the same build, so differences are the pages and the timing,
not code changes. Raw reports, figures and the steps are in [`validation/retest-24h`](../validation/retest-24h/README.md).

| Measure | Same day (above) | A day apart |
|---|---|---|
| Rule results compared | 4,136 | 4,252 |
| Same status in both runs | 98.6% (59 changed) | 98.0% (87 changed) |
| Cohen's kappa | 0.977 (0.965 to 0.986) | 0.966 (0.953 to 0.978) |
| Same verdict when applied in both | 98.5% (kappa 0.960) | 97.9% (kappa 0.942) |
| Pages with at least one rule changing status | 26 of 53 | 27 of 53 |
| Median ICC(2,1) of measured values | 1.000 | 0.997 |

The two pairs were not measured with the same version (the same-day pair with the code of 2026-12-14), so the
difference between the columns is only a rough measure of what a day adds.

Heuristic scores, ICC(2,1): H1 0.897, H2 0.999, H3 0.998, H4 0.972, H5 0.962, H6 0.979, H7 0.999, H8 0.930, H9 0.640
(10 pages), H10 1.000, L 0.907, D 0.889, P 0.918, T 1.000, A 0.999. Most of the drop against the same-day pair comes
from three pages that showed something different the next day:

- **zoom.us/signup** served a different first step: an email field in run A, a birth-year question in run B. Rules
  for that form moved with it (H5, H6, H9, L), H5 from 50 to 100 and H9 from 100 to 50.
- **aljazeera.com** showed its cookie notice in run A and not in run B, so the rule that a notice offers a reject
  button applied once (D 50, then 100). Its newsletter form was also not found in run B, so H9 was scored in run A
  only.
- **discord.com/register** on the throttled phone load: in run A the form drew after about 40 s, in run B it had not
  drawn when the page was measured, so phone LCP and the phone form rules were n/a in run B.

The rest follow the same-day pattern: page-load timing on the throttled phone profile (P, with p.lcp and p.cls the
least stable values again), and h1.busy-state moving between n/a and a verdict on 9 pages depending on whether a
clicked control's request was still pending.

## Limits

- The main pair is a same-day retest, about 31 minutes apart. The pair a day apart (above) has the day-to-day change,
  but it is one pair, about 21.5 hours apart rather than 24.
- One machine, one network, one Chrome version. Another machine changes the timing rules most (P, H1).
- Sites with strict bot protection could not be measured, so the sample under-represents large retailers and news publishers.
- Agreement with itself says the tool gives the same answer twice; it says nothing about whether the answer is right. That is the job of the expert comparison in `scripts/agreement.mjs`.
- Pooled agreement is high partly because many rules do not apply to a given page (n/a in both runs). The verdict-only figure (98.5%, kappa 0.960) leaves those out.
