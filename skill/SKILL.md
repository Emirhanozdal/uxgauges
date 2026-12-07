---
name: ux-heuristics
description: Evaluate a web page against Nielsen's 10 usability heuristics and legibility rules with measured, cited evidence, using the uxgauges CLI. Use when asked for a UX review, usability audit, heuristic evaluation or design critique of a URL or a local dev server.
---

# UX heuristic evaluation with measured evidence

The `uxgauges` CLI loads a page in Chrome at desktop (1440×900) and phone (390×844) width and measures it against a
catalogue of rules. Each rule has a cited threshold. It reports, for every heuristic, a score and how much of the
heuristic was actually assessed (coverage).

## Run it

```sh
npx -y uxgauges https://example.com --out ux.md      # Markdown report
npx -y uxgauges http://localhost:3000 --json --out ux.json
```

Needs Chrome or Chromium installed (set `CHROME_PATH` if it is not found). A run takes 10 to 40 seconds.

## While you edit a UI

```sh
npx -y uxgauges check http://localhost:3000   # fast desktop pass, compared with the previous one
```

`check` measures the page in a few seconds (no probes, no other pages) and lists only the measured rules your change made
worse, each with its evidence and a fix. Run it after changing markup or styles; fix what it lists before you move on.
`uxgauges init` installs this skill for Claude Code, Cursor, Windsurf, Cline, GitHub Copilot, Gemini CLI, Kiro, Roo,
Continue, Junie and agents that read `AGENTS.md` or `.agents/skills`, and adds a Claude Code hook that runs `check` after
every edit of a UI file.

When no dev server is running, `npx -y uxgauges scan <files>` reads the source itself (fewer rules, with file and
line), and the hook falls back to it for the edited file.

## Read the report

- Statuses: `FAIL` and `WARN` are measured against the rule's threshold; `INFO` is a descriptive value with no
  threshold; `N/A` means the rule does not apply to the page (no forms, for example); `SKIP` and `ERROR` mean it was not
  measured.
- Each rule names its basis: `standard` (WCAG, HTML), `research` (published usability research), `guideline` (design
  convention), `reference` (percentiles of a reference set of pages). Weigh a `standard` failure above a `reference` one.
- Coverage below 50% is marked "low coverage": the score speaks for a small part of the heuristic.
- Scores are a structured, repeatable checklist, not a usability verdict. Say so when you report scores.

## Rules for the review you write

1. Quote measured findings with their rule id, value and evidence (selectors, text). Do not restate a measured rule in
   your own words with a different number.
2. Keep three groups apart in what you write: **measured** (from the report), **your judgement** (anything you add from
   looking at the page), and **not assessed** (the report's "Not assessed in this version" lines you did not cover).
3. For your own judgement on the not-assessed signals, look at the page (open it, read the DOM, take a screenshot), state
   what you looked at, and give a yes/no per signal rather than a score. Do not turn judgements into numbers that look
   measured.
4. Never invent a heuristic score for H9 or any heuristic the report lists as not measured.
   When fixing, never invent facts to make a rule pass: no placeholder email addresses, phone numbers, addresses,
   prices, reviews or links to pages that do not exist. A trust rule that needs the owner's real details stays failing,
   and you list it for the owner.
5. Order fixes by basis (standard first) and by how many elements the evidence lists, and name the element to change.
   Failing and warning rules carry a `Fix:` line: start from it, apply it to the elements in the evidence, then measure
   again and report the before and after values. Where the evidence ends in `Use ...` (a colour, an autofill token, a
   type, a size), that value was computed for the element: apply it as given. Work warnings too, not only failures: a
   warning is a measured value past the pass threshold. Leave one only when fixing it would cost content or a feature,
   and say which.
   Rules with `reference` basis (consistency counts such as radii, colours and font sizes, and the clutter metrics)
   describe the whole page, not a fault in one element: change only the elements their evidence names, and never alter
   a deliberate shape, illustration or brand colour (a circle, a logo, a hero graphic) to lower a count. Change only
   what a finding names; leave everything else on the page as it was.
   Pass several addresses to measure several pages in one command, and `--brief` to get only the tasks (failing and
   warning rules with their elements and fixes) instead of the full report.
6. If the page needs a sign-in, the CLI sees the signed-out page; say so.

## Rule ids

`h1.*` Visibility of system status · `h2.*` Match with the real world · `h3.*` User control and freedom · `h4.*`
Consistency and standards · `h5.*` Error prevention · `h6.*` Recognition rather than recall · `h7.*` Flexibility and
efficiency · `h8.*` Aesthetic and minimalist design · `h9.*` Error recovery · `h10.*` Help and documentation · `l.*`
Legibility. The full catalogue with sources is in `src/catalog.ts` of the package.
