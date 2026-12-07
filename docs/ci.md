# Running uxgauges in continuous integration

Measured rules read the rendered page and give the same value on the same page, so a gate on them fails when the page
changed, not when the tool changed its mind. Judged answers (`--judge`) are never gated, and neither are timings (load speed, layout shift, blocking time, click
response), which move from load to load; they are reported.

Measured three times each in December 2026: python.org gave identical values for all 69 rules, interaction probes
included; a Wikipedia article differed only in the third decimal of two pixel measures, with the same statuses; a news
home page that rotates stories and banners on every load changed 13 rules, some between warn and fail, because the page
itself was different each time. For pages like that, `--repeat 3` measures three times, one after another, and reports
each rule's median with its range, so one unusual load does not decide the result (`args: --repeat 3` in the Action).

## GitHub Actions

```yaml
name: UX heuristics
on: pull_request
jobs:
  ux:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      pull-requests: write
    steps:
      - uses: actions/checkout@v4
      # Start the site, or wait for a preview deployment, then:
      - uses: Emirhanozdal/uxgauges@v0
        with:
          url: https://preview-${{ github.event.number }}.example.com/signup
          fail-on: fail
```

On a pull request the summary is also posted as a comment, one per page, edited in place on each run rather than
added again. The job needs `permissions: pull-requests: write` for it (without it the run goes on with a warning);
`comment: false` turns it off.

The job writes an annotation for each failing or warning rule and a summary with every heuristic's score and coverage,
and uploads the JSON report, a SARIF file and the summary as the `uxgauges` artifact. Ubuntu runners include
Chrome; elsewhere set `CHROME_PATH`.

### Gating on what changed

Measure the main branch, keep its JSON report, and compare pull requests against it:

```yaml
      - uses: Emirhanozdal/uxgauges@v0
        with:
          url: http://localhost:3000/
          baseline: ux-baseline.json
          fail-on: new
```

With `fail-on: new` only rules that got worse fail the job; a page that was already imperfect does not block every
pull request. The summary lists what got worse and what got better.

### Pages behind a sign-in

Give the login script its credentials from repository secrets, as environment variables on the step:

```yaml
      - uses: Emirhanozdal/uxgauges@v0
        env:
          APP_EMAIL: ${{ secrets.UX_TEST_EMAIL }}
          APP_PASSWORD: ${{ secrets.UX_TEST_PASSWORD }}
        with:
          url: https://preview-${{ github.event.number }}.example.com/dashboard
          login: .github/ux-login.mjs
```

Or pass a token: `header: "Authorization: Bearer ${{ secrets.UX_TEST_TOKEN }}"`. Use a test account: the probes press
keys and submit forms with invalid input on its pages, with every write blocked, and the audit visits pages linked
from the navigation, never ones that sign out.

## Source scan on pull requests

`uxgauges scan` reads HTML, JSX/TSX, Vue, Svelte, Astro and CSS files without a browser and reports the rules that
can be read from what is written (language, zoom, positive tabindex, field types and autocomplete, generic link text,
new-tab links, autoplay, click handlers without keyboard access, removed focus outlines, justified text, capitals and
tight line height in running text), each with file and line. Its SARIF has file locations, so GitHub code scanning
shows findings on the changed lines:

```yaml
      - run: npx -y uxgauges scan src --sarif ux-scan.sarif --fail-on none
      - uses: github/codeql-action/upload-sarif@v3
        with:
          sarif_file: ux-scan.sarif
```

A scan sees the source, not the page: it finds fewer problems than a measurement and can be wrong where markup is built
at run time. Use it next to the measurement, not instead of it.

## Options

| CLI | Action input | Effect |
|---|---|---|
| `--fail-on fail` | `fail-on: fail` | Exit 2 when a measured rule fails (the default in GitHub mode) |
| `--fail-on warn` | `fail-on: warn` | Also on warnings |
| `--fail-on new` | `fail-on: new` | Only rules worse than in `--baseline` |
| `--fail-under 80` | `fail-under: 80` | When a heuristic scores below 80, ignored rules left out |
| `--baseline file` | `baseline:` | Show changes against an earlier report |
| `--login script.mjs` | `login:` | Sign in once with the script, then measure signed in |
| `--session file` | `session:` | Measure with saved cookies and local storage |
| `--header 'Name: value'` | `header:` | Send a header with every request |
| | `comment: false` | Do not comment on the pull request |
| `--sarif file` | (always written) | SARIF 2.1.0; locations are the page address and the elements behind each finding |
| `--github` | (always on) | Annotations, and the job summary |
| `--summary file` | (always written) | The summary as Markdown, for a pull request comment |

Exit codes: 0 passed, 1 the page could not be measured, 2 the gate failed.

## Ignoring a finding

`.uxgauges.json` in the working directory (or `--config file`):

```json
{
  "failOn": "fail",
  "ignore": [
    { "rule": "h4.radii", "reason": "Two radii are part of the design system", "until": "2027-06-30" },
    { "rule": "h8.fold-elements", "reason": "Dashboard by design", "urls": ["/dashboard"] }
  ]
}
```

Every entry needs a reason. An ignored rule still appears in the report and still counts in the heuristic's score; it is
left out of the gate. The summary lists entries that no longer match a finding (remove them), entries past their
`until` date, and unknown rule ids.
