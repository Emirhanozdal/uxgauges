# Agent benchmark 2: everyday pages, scored by an independent checker

Run and scored 2026-12-14. Pre-registered in [`bench2/PREREG.md`](../bench2/PREREG.md), committed before the first run.

## Question

Does a coding agent build ordinary web pages with fewer accessibility and legibility faults when uxgauges is installed
in the project (`npx uxgauges init`: skill, MCP server and post-edit hook), when the request never mentions usability
or accessibility?

The [first benchmark](agent-bench.md) seeded faults into pages we wrote and scored them with our own rules. This one
avoids both: the agent writes each page from scratch from an ordinary request, and the primary measure is
[axe-core](https://github.com/dequelabs/axe-core), not uxgauges.

## Method

- **Tasks.** 30 requests (`bench2/tasks.json`), three for each of ten page kinds: sign-up, sign-in, checkout, pricing,
  product, account settings, contact, blog post, dashboard, landing page. They are written the way a person asks for a
  page, for example "Make a landing page for a local yoga studio: class schedule, teacher profiles, first class free
  offer with a sign-up button, location map placeholder and opening hours." None mentions usability, accessibility,
  contrast, legibility, WCAG or uxgauges.
- **Agent.** Claude Code 2.1.346, `claude-sonnet-5-5`, headless (`claude -p`). The user's own settings, plugins, hooks
  and CLAUDE.md are not loaded. Tools: Read, Write, Edit, Glob, Grep; no shell in either condition.
- **Conditions.** *with*: `npx -y uxgauges@0.1.6 init` run in the empty project first, the uxgauges MCP server passed
  to the agent. *without*: the same empty project and local server, nothing else.
- **Runs.** 30 tasks x 2 conditions x 3 runs = 180, in a fixed shuffled order with conditions alternating. No run hit
  the 15-minute limit and every run produced a page.
- **Measures.** On each finished page, in a fresh Chrome at 1440x900 and at 390x844:
  1. axe-core 4.14.1 violations (failing elements, WCAG 2.x A and AA rules), desktop plus phone. **Primary; decides
     the headline.**
  2. Share of text below a legible size (uxgauges' `l.body-size` on the phone and `l.ui-text-size` on desktop).
     Primary, but it does not decide the headline.
  3. Functional check: every element the task asks for is present and visible. A page cannot score well by leaving
     things out.
  4. Cost and time.
- **Analysis.** Mean per task and condition over its three runs; paired difference (with minus without) per task. The
  mean over tasks is reported with a 95% percentile bootstrap interval (10,000 resamples of tasks). The main analysis
  keeps tasks where every run in both conditions passed the functional check (28 of 30). The same analysis over all
  30 is reported next to it. The registered rule: the result counts as an improvement only if the axe-core interval
  lies entirely below zero.

## Result

The interval lies below zero, so by the registered rule this is an improvement.

| Measure (per page, mean over tasks) | with | without | Paired difference (95% CI) | Tasks lower / equal / higher with |
|---|---|---|---|---|
| axe-core violations, 28 tasks (main) | 0.14 | 1.18 | **-1.04 (-1.88 to -0.38)** | 10 / 16 / 2 |
| axe-core violations, all 30 tasks | 0.19 | 1.21 | -1.02 (-1.77 to -0.40) | 12 / 16 / 2 |
| Text below legible size, 28 tasks | 0.8% | 3.8% | -3.0 points (-5.3 to -1.1) | 15 / 11 / 2 |
| Text below legible size, all 30 tasks | 0.8% | 4.1% | -3.3 points (-5.8 to -1.3) | 16 / 12 / 2 |

By run rather than by task: 9 of 90 *with* pages had any axe-core violation, against 26 of 90 *without*.

![The same task, with and without uxgauges](img/bench2-side-by-side.png)

*Task landing-2, run 1, first screen at desktop. Elements that fail axe-core are outlined in red. Without uxgauges, the
two buttons (white on terracotta) and the "Yoga" in the logo fail colour contrast. Reproduce with
`node bench2/screenshots.mjs landing-2-1`.*

### Which faults

axe-core failing elements over all 180 runs, desktop plus phone:

| Rule | with | without |
|---|---|---|
| color-contrast | 0 | 55 |
| label-content-name-mismatch | 2 | 26 |
| scrollable-region-focusable | 15 | 18 |
| link-in-text-block | 0 | 8 |
| aria-hidden-focus | 0 | 2 |

Most of the difference is colour contrast: 11 *without* pages failed it and no *with* page did. `scrollable-region-focusable`
(a scrolling table or panel that cannot be reached by keyboard) is about the same in both: uxgauges does not catch it.

### Where with was worse

- **settings-1:** 0.67 axe-core violations with, 0 without. In exchange, 26% of the text was below legible size
  without and 0% with.
- **landing-3:** 2.00 with, 1.67 without.
- **product-3:** more small text with (7.9%) than without (4.2%), although axe-core was 0 with and 3.33 without.

### Functional check

- **Pass rate:** 86 of 90 runs with, 87 of 90 without. The registered threshold for calling this a cost of the tool is
  a gap of more than one task in ten; the gap here is one run.
- **Both failures are the checker's, not the pages':**
  - **signup-2** (five runs across both conditions): the check looks for a button reading register, sign up, join,
    submit or apply; the agents wrote "Reserve my spot", which the task did not rule out.
  - **blog-2** (one run each): the table of contents is present, but its visible heading reads "On this page"; "Table
    of contents" appears only in its aria-label, which the check on visible text does not read.
- These two tasks are excluded from the main analysis as registered. The all-tasks rows include them and give the same
  answer.

### Cost

| | with | without |
|---|---|---|
| Mean cost per run (API-equivalent) | $0.131 | $0.107 |
| Mean wall-clock time | 66 s | 33 s |
| Mean input / output tokens | 71,507 / 6,824 | 48,359 / 5,511 |

The *with* agent spends about twice the time and 22% more cost, mostly measuring the page and acting on what it found.

## Robustness

These checks were not pre-registered; they are reported to show how much the headline rests on single tasks.

- **Concentration.** The difference is concentrated: 16 of the 30 tasks had no axe-core violations in either condition,
  and landing-2 (0.33 with vs 8.67 without) and product-1 (0 vs 6) contribute most.
  - Dropping landing-2: the mean difference is -0.77 (-1.28 to -0.28).
  - Dropping both: -0.56 (-0.97 to -0.18).
  - The interval stays below zero in both cases.
- **Scorer stability.** The scorer was re-run on unchanged pages:
  - Between the first scoring of the full run and the one with the colour scheme fixed (departure 3), 2 of 180 pages
    changed. Both define a dark theme.
  - The pilot, scored in the afternoon (system in light mode) and again in the evening with the scheme fixed, matched
    exactly.

## Departures from the registration

All are recorded in `bench2/PREREG.md` with dates.

1. **Hidden file field.** The functional check now accepts a hidden file field behind a visible button.
   - This was found in the pilot, before the full run.
   - Pilot under the check as registered: with 9 of 10 pages passing, without 10 of 10. axe-core difference -2.10
     (-5.30 to 0.00) over 9 tasks.
   - With the change: 10 of 10 in both. axe-core difference -2.10 (-5.30 to 0.00) over 10 tasks.
   - Neither pilot interval excludes zero; the pilot was only meant to size the full run.
2. **Separate output folders.** Pilot and full-run outputs are kept in separate folders.
3. **Colour scheme.** Pages are now told the visitor prefers a light colour scheme.
   - **The problem:** the first scoring of the full run let Chrome follow the operating system, which switches to dark
     in the evening. Twelve pages define a dark theme, so a page's score could depend on the time it was scored.
   - **The first scoring:** with 0.14 vs without 1.11 axe-core violations, difference -0.96 (-1.82 to -0.31). It is
     kept in `bench2/results-full-unpinned.json`.
   - **The fix:** uxgauges itself had the same flaw and now asks for a light scheme by default (`--color-scheme dark`
     to measure the dark theme).

## Limits

- **One setup.** One agent, one model, one stack (a single static page in plain HTML, CSS and JavaScript), local
  pages. No real users, no task performance.
- **Who wrote the tasks.** The tasks were written by the tool's author. They never name quality, but the page kinds are
  ones the tool measures well: forms, text and controls.
- **What axe-core covers.** axe-core checks what can be checked automatically, well under half of WCAG. A page with
  zero violations is not thereby accessible.
- **Not independent of uxgauges.**
  - The text-size measure is uxgauges' own rule; its thresholds were compared with human ratings, but it is not
    independent of the tool.
  - Colour contrast is also one of the checks uxgauges runs (through axe-core), so the agent with uxgauges saw the
    same rule it was scored on.
- **Light theme only.** Pages were scored in their light theme. Dark themes were not scored.
- **Cost figures.** Costs are Claude Code's API-equivalent estimates, not a bill.

## Reproduce

```
node bench2/run.mjs --full      # 180 agent runs, outside the repository; needs Claude Code signed in
node bench2/score.mjs full      # axe-core, text size, functional check, paired bootstrap -> bench2/results-full.json
node bench2/screenshots.mjs landing-2-1
```

- **Raw outputs:** every page each agent wrote, and Claude Code's JSON for the run, are in `bench2/runs/full/<task>-<condition>-<run>/`.
- **Pilot:** the same layout under `bench2/runs/pilot/`. Its scorings are `bench2/results-pilot-registered.json` (check
  as registered) and `bench2/results-pilot.json` (departures 1 and 3).
