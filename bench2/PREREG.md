# Agent benchmark 2: pre-registration

Written and committed before any run. Nothing below changes after the first run; any departure is added under
"Departures" at the end, with its reason and date.

## Question

Does a coding agent that has uxgauges installed in the project (skill, MCP server and post-edit hook, as
`npx uxgauges init` sets them up) build everyday web pages with fewer accessibility and legibility faults than the same
agent without it, when the task never mentions usability or accessibility?

## Why this design

The first benchmark (`docs/agent-bench.md`) seeded faults into pages we wrote and scored them with our own rules, so it
cannot stand as an independent figure. Here the agent writes the page from an ordinary request, and the primary
measure is axe-core, a widely used independent checker, not uxgauges' own score.

## Tasks

30 tasks in `bench2/tasks.json`: ten page kinds, three tasks each (sign-up, sign-in, checkout, pricing, product page,
account settings, contact, blog post, dashboard, landing page). Each task is written the way a person would ask for the
page: what it is for and what must be on it. No task mentions usability, accessibility, contrast, legibility, WCAG or
uxgauges. Each task lists the elements a functional check looks for (fields, buttons, sections).

## Stack

A single page in plain HTML, CSS and JavaScript (`index.html`, optionally `styles.css` and `app.js`), no framework, no
build step, served by a local static server. Chosen because it needs no install per run and the served page is exactly
what the agent wrote.

## Conditions

Each run starts from an empty project directory holding only a one-line `index.html` placeholder.

- **with**: `npx -y uxgauges@0.1.6 init --url http://127.0.0.1:<port>/ --targets claude` is run in the directory before
  the agent starts: skill in `.claude/skills/`, post-edit hook in `.claude/settings.json`, MCP server in `.mcp.json`
  (passed to the agent with `--mcp-config .mcp.json`), and `.uxgauges.json` pointing at the run's static server, which
  is running for the whole session.
- **without**: the same directory and the same static server, no `init`.

The agent, both conditions:

- `claude -p "<task>"`, Claude Code 2.1.346, model `claude-sonnet-5-5`, `--output-format json`,
  `--no-session-persistence`, `--setting-sources project` (the user's own settings, plugins, hooks and CLAUDE.md are
  not loaded; checked beforehand: the agent saw no CLAUDE.md, no plugin skills, no MCP servers and no hooks),
  `--strict-mcp-config` (only the MCP servers passed with `--mcp-config`: none in "without", uxgauges in "with").
- Tools allowed: Read, Write, Edit, Glob, Grep, and in "with" the uxgauges MCP tools. No Bash in either condition,
  so the agent cannot start servers or install packages; the hook runs uxgauges itself in "with".
- `--permission-mode acceptEdits`; working directory confined to the run directory.
- A wall-clock limit of 15 minutes per run; a run that hits it is scored as it stands and marked.
- Run order: tasks in a fixed shuffled order (seed 2026), conditions alternating per task, so time-of-day effects do
  not line up with one condition.

## Measures

Measured on the final page by `bench2/score.mjs`, in a fresh Chrome, at 1440x900 and at 390x844 (phone user agent),
after the page settles for 1 s.

Primary:

1. **axe-core violations**: the number of failing nodes for rules tagged wcag2a, wcag2aa, wcag21a, wcag21aa and
   wcag22aa (axe-core 4.14.1 as installed with this repository), desktop plus phone.
2. **Text size**: the share of text failing uxgauges' l.body-size (phone, paragraph text under 14 px) and
   l.ui-text-size (desktop, control and label text under 12 px), averaged. These two, with contrast, are the rules
   whose thresholds were compared with human raters (`.internal/uicrit-agreement.md`); contrast is already inside
   axe-core's color-contrast rule, so it is not counted twice.

Secondary:

3. **Functional check**: every element the task lists is present and visible (a field matched by its label,
   placeholder, name, id or aria-label; a button or link matched by its text). Reported as pass or fail per run, with
   the missing elements. An agent cannot improve the primary measures by leaving things out: see the analysis.
4. **Cost and time**: tokens (input, output, cache), cost in USD and wall-clock time, from Claude Code's JSON output.

uxgauges' own heuristic scores are recorded but are not a measure of this benchmark.

## Runs

- Pilot: the first task of each kind (10 tasks) x 2 conditions x 1 run. After the pilot the work stops and the
  owner decides on the full run from the pilot's results, cost and time.
- Full run, only if approved: 30 tasks x 2 conditions x 3 runs.

## Analysis (fixed now)

- Per task and condition, the mean over its runs.
- Primary comparison: per task, the paired difference with minus without; the mean difference over tasks, with a 95%
  percentile bootstrap interval (10,000 resamples of tasks, seed 1). Also the mean ratio with/without, and the number
  of tasks where with is lower, equal or higher.
- The main analysis uses the tasks where every run in both conditions passes the functional check. The same analysis
  over all tasks is reported next to it. If "with" fails the functional check more often than "without" by more than
  one task in ten, that is reported as a cost of the tool, whatever the primary result.
- The result is stated as an improvement only if the 95% interval of the mean paired difference lies below zero for
  axe-core violations. Text size is reported the same way but does not decide the headline.
- Nothing is dropped after the runs except runs that never produced an `index.html`, which are reported.

## Limits known in advance

- One agent, one model, one stack, local pages; no real users and no task performance.
- The tasks were written by the tool's author. They avoid naming quality, but the page kinds overlap with what the
  tool measures well (forms, text, controls).
- axe-core covers what can be checked automatically, well under half of WCAG; a page with zero violations is not an
  accessible page.

## Departures

1. 2026-12-14, after the pilot and before the full run: the functional check did not recognise a file upload built
   the usual way, a hidden `<input type=file>` behind a visible button ("Upload new photo" in settings-1, with
   condition). A hidden file field now counts when a visible button or label in the same container matches the
   field's pattern. The pilot is reported with the check as it was registered and again with this change.
2. 2026-12-14: pilot and full-run outputs are kept apart (`bench2/runs/pilot/`, `bench2/runs/full/`), since the full
   run reuses the pilot's run names.
3. 2026-12-14, after the full run was first scored and before it was written up: the scorer's Chrome took
   `prefers-color-scheme` from the operating system, which switches to dark automatically in the evening. Twelve of the
   pages define a dark theme, so the same page could score differently depending on the time it was scored (found when
   a pilot page re-scored with 8 colour-contrast failures instead of 0). Scoring now tells every page the visitor
   prefers light. The full run is reported scored this way; the first scoring is kept
   (`bench2/results-full-unpinned.json`) and reported next to it.
