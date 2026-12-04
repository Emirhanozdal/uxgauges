# layerbench-ux

Measures a web page against Nielsen's 10 usability heuristics and a set of legibility rules. Every rule says what it
measures, the threshold it is held to and where that threshold comes from, and the report says how much of each
heuristic was actually assessed.

```sh
npx -y layerbench-ux https://example.com              # Markdown report on stdout
npx -y layerbench-ux http://localhost:3000 --json --out ux.json
```

Needs Node 20 or later and Chrome or Chromium (set `CHROME_PATH` if it is not found).

## What a report contains

For each heuristic:

- a **score** from 0 to 100, the mean of its scored rules that applied to the page;
- its **coverage**: the share of the signals the catalogue defines for that heuristic that this version assessed.
  Signals that need interaction probes or human judgement are listed as not assessed rather than guessed. A score with
  coverage under 50% is marked as low coverage;
- every rule with its status, measured value, threshold, source and the elements behind the number.

Rules have one of five bases, shown next to each:

| Basis | Meaning |
|---|---|
| standard | Threshold from a published standard: WCAG 2.2, HTML |
| research | Threshold or direction from published usability research |
| guideline | A widely used design convention; the number is a convention, not a finding |
| reference | The literature gives a direction (less is better) but no number; thresholds are the 25th and 90th percentile of a reference set of pages |
| descriptive | Reported with no score, because the literature gives neither a direction nor a threshold |

The page is measured at 1440×900 and at 390×844. Accessibility checks that feed the scores (contrast, target size,
zoom, page language, bypass blocks) come from [axe-core](https://github.com/dequelabs/axe-core); its other WCAG
violations are listed separately. The visual clutter and colourfulness measures follow the definitions in
[Aalto Interface Metrics](https://github.com/aalto-ui/aim).

## Limits

- **Not validated yet.** No rule has been compared with expert evaluators. Scores are a structured, repeatable
  checklist, not a usability verdict. A validation study is planned; its protocol and results will be published here.
- H9 (error recovery) needs interaction probes and is not measured in this version.
- The page is read once, signed out, at first load. Cookie notices and popups are measured as a first-time visitor sees them.
- Some rules read English and Turkish wording, with partial German, French and Spanish coverage (help links, generic
  link text, required-field markers).

## Use from code

```js
import { audit, toMarkdown } from 'layerbench-ux';
const report = await audit('https://example.com');
console.log(toMarkdown(report));
```

`layerbench-ux/page.js` is the measuring script on its own. Evaluate it in any page (with axe-core loaded first) and
call `window.__layerbenchUx.measure('desktop', { shot })`, where `shot` is an optional screenshot data URL.

## Agent skill

`skill/SKILL.md` tells a coding agent how to run the CLI and how to write a review from the report without blurring
measured findings and its own judgement.

## Licence

MIT. See `LICENSE` for third-party notices.
