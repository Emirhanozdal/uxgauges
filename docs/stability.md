# What stays stable

uxgauges follows semantic versioning. Until 1.0, minor versions may change anything below. From 1.0, within a major
version:

## Kept

These are listed in [`surface.json`](../surface.json). The test suite fails if a build drops any of them, so a
removal or rename has to wait for the next major version.

- **Rule ids**, for example `a.control-names` or `l.contrast`. A rule can be added. A rule that is retired keeps its
  id in the catalogue and reports `skipped` with the reason.
- **Report fields** in the `--json` output: the field names and their types, down to `heuristics[].rules[].rule.*`.
  Fields can be added.
- **Statuses**: `pass`, `warn`, `fail`, `info`, `n/a`, `error`, `skipped`, `unstable`. No status is removed or given a
  new meaning.
- **CLI commands and options**, with their meaning and exit codes:
  - measuring a page: 0 when the run finished, 1 for a usage error or a page that could not be measured, 2 when a
    gate that was asked for failed. With several addresses, the highest of their codes.
  - `scan`: 0, or 2 when a finding is at the `--fail-on` level.
  - `check`: 0 when nothing got worse or nothing was measured, 1 when a rule got worse or the page could not be
    measured. With `--hook`: 2 when a rule got worse, otherwise 0, so a failure of the tool never blocks the agent.
- **MCP tools** (`ux_audit`, `ux_check`, `ux_fix_plan`, `ux_rules`) and their input names.
- **GitHub Action** inputs and outputs.
- **Library exports** from `uxgauges` and the package's subpath exports.

## Can change in a minor or patch version

- **Measured values, scores and statuses for a page.** A rule that is corrected, such as a false positive that is
  fixed, changes what it reports. Every such change is named in the release notes. To compare runs across versions,
  read `catalog` in the report: it changes in every release that changes what a rule measures or how it is scored,
  corrections included. Two reports with the same `catalog` were measured the same way.
- **Evidence text, fixes and the Markdown report.** They are written for people and coding agents, not for parsing.
- **Default settings**, such as the settle time or the viewport list, when a change makes measurements more reliable.
  These changes are named in the release notes.
- **The judged rules**, which depend on a language model, and their prompts.

## Not covered

- Internal modules that are not exported, including the script injected into the page (`page.js`), whose
  `window.__uxgauges` object is for the tool's own use.
- `validated` in the report stays `false` until heuristic scores are checked against expert ratings. Read scores as a
  checklist with evidence, not as a usability verdict.
