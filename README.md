# uxgauges

Measures a web page against Nielsen's 10 usability heuristics, legibility, deceptive patterns, performance, trust and
agent experience, and reads the results through ISO 9241-110, Shneiderman, Norman and the W3C cognitive accessibility objectives. Every rule says what it
measures, the threshold it is held to and where that threshold comes from, and the report says how much of each
heuristic was actually assessed.

![A signup page measured before and after a coding agent worked from the report: 17 failing rules, then 1](docs/img/demo.gif)

```sh
npx -y uxgauges https://example.com              # Markdown report on stdout
npx -y uxgauges http://localhost:3000 --json --out ux.json
npx -y uxgauges init --url http://localhost:3000  # skill, MCP server and edit hook for coding agents
```

The page above is one of the eight in `bench/`; the agent's edited copy and how it was scored are in
`docs/agent-bench.md`.

Needs Node 20 or later and Chrome or Chromium (set `CHROME_PATH` if it is not found).

The same measurements run in the browser, on the tab you have open, in the
[Layerbench extension](https://chromewebstore.google.com/detail/hniehiihcddbbeiehahcedmpbmhcfaan) (UX tab).

Options: `--json`, `--out file`, `--html file` (also a picture of the page with each failing and warning rule's
elements marked on it, and an attention estimate, a model fitted to eye tracking on web pages (docs/attention.md), that
puts first what sits where people look; a prediction from pixels, not part of any score), `--fast` (desktop only, no probes or other pages: a few seconds), `--desktop-only`, `--no-probes` (skip the interaction probes), `--no-pages` (do not visit
other pages of the site), `--judge` (answer the
judged questions with Claude; needs Anthropic credentials, `ant auth login` or `ANTHROPIC_API_KEY`, and uses API
credit), `--runs N` (judged runs, default 5), `--judge-audit` (also ask each judged question reworded two ways, with
unrelated text added to the evidence and with a second model; an answer that changes is reported as unstable; about
2.4 times the API usage).

## In coding agents

```sh
npx -y uxgauges init --url http://localhost:3000
```

Installs the skill for Claude Code, Cursor, Windsurf, Cline, GitHub Copilot, Gemini CLI, Kiro, Roo, Continue, Junie and
agents that read `AGENTS.md`; registers the MCP server (`uxgauges mcp`: `ux_audit`, `ux_check`, `ux_fix_plan`,
`ux_rules`) for Claude Code, Cursor and VS Code; and adds a Claude Code hook that measures the dev server after each edit
of a UI file and tells the agent which measured rules the edit made worse, with fixes. `--plan file` writes the failing
rules as ordered tasks for an agent to work through and verify with `uxgauges check`.

In Claude Code the same skill, MCP server and hook also come as a plugin:

```
/plugin marketplace add Emirhanozdal/uxgauges
/plugin install uxgauges@uxgauges
```

The plugin's hook measures only in projects with a `.uxgauges.json` naming the dev server, for example
`{"url": "http://localhost:3000"}`.

Where the right value can be computed, a finding carries it: the nearest text colour in the same hue that meets the
contrast ratio (`#999999 on #ffffff is 2.84:1, needs 4.5:1. Use color: #767676`), the autofill token a field's name
and label point to (`Use autocomplete="given-name"`), the input type, and the font size, line height or measure to
set. The hook measures desktop only and skips the screenshot clutter metrics, about 3 s after the page reloads.

`bench/` is a repair benchmark for this loop: eight pages with 75 seeded problems, each with its own check, repaired
by the same agent with and without the tool and scored by `node bench/score.mjs`. The first run and what it found in
the tool are in `docs/agent-bench.md`.

`bench2/` asks the question without seeded faults or our own scoring:

- **Setup.** 30 ordinary page requests that never mention accessibility, each built from scratch three times with
  uxgauges installed and three times without. Claude Code with Sonnet 5.5 wrote the pages. axe-core scored them.
- **Result.** With uxgauges, axe-core violations per page fell from 1.18 to 0.14: a paired difference of -1.04, 95% CI
  -1.88 to -0.38. 9 of 90 pages had any violation with it, against 26 of 90 without. Colour contrast went from 55
  failing elements to 0.
- **Cost.** About twice the time and 22% more cost per page.

The method was pre-registered (`bench2/PREREG.md`). Results and limits are in `docs/agent-bench-2.md`.

![The same request built with and without uxgauges; failing elements outlined](docs/img/bench2-side-by-side.png)

## Pages behind a sign-in

Dashboards, settings and checkout steps are measured signed in. Every page the audit opens (both widths, each probe
copy, the other pages it visits) carries the same session; links that sign out are never followed.

```sh
npx -y uxgauges https://app.example.com/dashboard --login login.mjs --save-session session.json
npx -y uxgauges https://app.example.com/settings --session session.json
npx -y uxgauges https://api-backed.example.com/ --header "Authorization: Bearer $TOKEN"
```

A login script signs in on the page it is given and reads credentials from the environment:

```js
// login.mjs
export default async (page) => {
  await page.goto('https://app.example.com/login');
  await page.type('#email', process.env.APP_EMAIL);
  await page.type('#password', process.env.APP_PASSWORD);
  await Promise.all([page.waitForNavigation(), page.click('button[type=submit]')]);
};
```

Some applications keep the open view in memory, not in the address: loading `/reports` shows the start screen. A
steps script reaches the view the way a visitor would, and runs on every page the audit loads (both widths, each probe
copy) before it is measured:

```sh
npx -y uxgauges https://app.example.com/ --session session.json --steps open-reports.mjs
```

```js
// open-reports.mjs
export default async (page) => {
  await page.click('nav button[data-view=reports]');
  await page.waitForSelector('h1.reports-title');
};
```

Load timings (LCP, CLS, Total Blocking Time) belong to loading the address, and may include work the steps caused: read
them for the address, not for the view. If the script fails, the audit stops and says so.

`--session` also takes a Playwright `storageState` file or a JSON array of cookies. If the session has expired and the
page sends the visitor to a sign-in form, the audit stops and says so rather than measuring the sign-in form. Keep
session files out of version control.

Signed in, the trust rules a public site is held to (a contact route, who is behind the site, a privacy notice) are
reported but not scored: inside an app every page would fail them the same way. HTTPS is still scored.

## In continuous integration

```sh
npx -y uxgauges http://localhost:3000 --fail-on fail --sarif ux.sarif   # exit 2 when a measured rule fails
npx -y uxgauges http://localhost:3000 --baseline main.json --fail-on new  # only rules that got worse
```

`npx -y uxgauges scan src` checks source files without a browser, with file and line for each finding. A GitHub
Action, code scanning, ignore entries with reasons and the options are described in `docs/ci.md`.

## Beyond Nielsen

Besides the ten heuristics and legibility, the report has four more groups: **trust and credibility** (contact,
about and privacy links, HTTPS, signs of upkeep), **deceptive patterns** (refusing cookies as
easily as accepting, no pre-ticked marketing consent, no confirmshaming, urgency and scarcity messages) and
**performance** (LCP, CLS and Total Blocking Time from a phone load on Lighthouse's mobile settings) and **agent
experience**: browser agents act through the accessibility tree, so controls without an accessible name and
clickable-looking elements without a control role are scored, and the page's schema.org types, the site's `/llms.txt`
and which published AI agent tokens its robots.txt disallows for the page are reported. Internationalisation rules check
right-to-left pages and whether labels still fit when translation makes them 40% longer; Fitts's index for the main
action, the largest menu's choices, label placement and form length are reported without a score. `--lens` reads the
same results through ISO 9241-110:2020, Shneiderman's eight golden rules, Norman's design principles or the eight
objectives of the W3C note on cognitive accessibility, Making Content Usable for People with Cognitive and Learning
Disabilities, or for agents: whether an agent can read the page, act on it, see what happened, get past what stands in
the way, and find the site's own description (`--lens iso9241-110,shneiderman,norman,coga,agents` or `--lens all`),
with a score and coverage per principle.
The cognitive lens gathers the rules on plain wording, clutter, distraction, memory load and recovery from mistakes:
the conditions under which a tired, hurried or distracted visitor still gets through, not only a visitor with a
cognitive disability.

## Agent experience

Browser agents read a page through its accessibility tree and act on what it names. The report scores the two things
that break them without breaking the page for anyone who can see it: controls with no accessible name, and clickable
elements that are not controls (a `div` with a click handler). It reports the page's schema.org types, the site's
`/llms.txt` and which AI agent tokens its `robots.txt` blocks. `--lens agents` reads the whole report as an agent would
meet the page: can it read the page, act on it, see what happened, get past what stands in the way, and find the site's
own description. What is measured, the research behind it and what is not measured: `docs/agent-experience.md`.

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

Each rule is measured in one of six ways:

- **DOM**: the rendered page and its computed styles, read inside the page.
- **axe-core**: contrast, target size, zoom, page language and bypass blocks come from
  [axe-core](https://github.com/dequelabs/axe-core); its other WCAG violations are listed separately.
- **Pixels**: contour density, colourfulness, feature congestion and subband entropy of the first screen, computed by
  a Rust module compiled to WebAssembly (`pixels/`). It follows [Aalto Interface Metrics](https://github.com/aalto-ui/aim)
  and is tested against AIM's own Python code: contour density matches exactly, the others to the ninth decimal
  (`scripts/aim-check.sh`, `pixels/tests`).
- **Probes**: the CLI presses Tab, clicks toggles and menus, presses Escape and submits forms with invalid input, with
  every outgoing request blocked so nothing is sent. What they do and never do: `docs/probe-safety.md`.
- **Pages**: the CLI visits up to three pages linked from the main navigation, as ordinary visits, and checks that the
  navigation keeps its links and order and the logo its place (WCAG 3.2.3). `--no-pages` skips it.
- **Judged**: eight yes/no questions no measurement settles (is the wording the visitor's, is everything on the first
  screen relevant) answered by Claude from a screenshot and the page's text, five times. The report shows the majority
  answer and how many runs agreed; below 80% agreement the answer is marked unstable. Agreement between runs shows that
  an answer is stable, not that it is right; `--judge-audit` checks how much a reworded question moves it. Judged answers count towards
  coverage but never change the score. With `--judge` each heuristic H1 to H10 also gets a 0 to 4 rating on an anchored
  scale, reported as the median of the runs with every run's value, and marked unstable when two runs are more than one
  point apart; ratings are opinions on the same evidence and never enter the score or the coverage.

The page is measured at 1440×900 and at 390×844.

## Limits

- **Checked against public data.** The rules with a W3C ACT counterpart are run
  on the ACT Rules test cases (`docs/act-report.md`); the clutter metrics are compared with crowd ratings of 1,506 web
  pages (`docs/replication-mm20.md`: feature congestion, contour density and subband entropy correlate 0.51 to 0.59 with
  perceived complexity, against a ceiling of about 0.90, in each of the six source sets). Scores are a structured,
  repeatable checklist, not a usability verdict.
- Some sites show automated browsers a bot check instead of the page. The audit recognises this and declines to measure
  rather than describing the wall; measure such pages from a browser where they load.
- The page is read once, at first load (signed in only when a session is given). Cookie notices and popups are measured as a first-time visitor sees them.
- Some rules read English and Turkish wording, with partial German, French and Spanish coverage (help links, generic
  link text, required-field markers).

## Use from code

```js
import { audit, toMarkdown } from 'uxgauges';
const report = await audit('https://example.com');
console.log(toMarkdown(report));
```

`uxgauges/page.js` is the measuring script on its own. Evaluate it in any page (with axe-core loaded first) and
call `window.__uxgauges.measure('desktop')`. For the pixel rules, take a PNG screenshot of the same screen and pass
it to `analyzePng(png, cssWidth, wasmUrl)` from `uxgauges/pixels` (ship `uxgauges/pixels_bg.wasm` with your
page), then merge `pixelValues(result)` into the measurement before `buildReport` from `uxgauges/report`. Run the
WebAssembly in a page you control: a site's Content-Security-Policy may forbid it.

## Agent skill

`skill/SKILL.md` tells a coding agent how to run the CLI and how to write a review from the report without blurring
measured findings and its own judgement.

## Building

`npm run build` compiles the Rust pixel module (needs `cargo` with the `wasm32-unknown-unknown` target and
`wasm-bindgen-cli`), bundles the TypeScript and writes type declarations. `npm test` runs the rule, probe, judge and
statistics tests; `cd pixels && cargo test --release` checks the pixel module against AIM.

## Licence

MIT. See `LICENSE` for third-party notices.
