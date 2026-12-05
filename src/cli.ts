import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { audit } from './audit';
import { medianReport, toMarkdown, type Report } from './report';
import { applyIgnores, ciSummary, diff, gate, githubAnnotations, toSarif, type CiConfig } from './ci';

const args = process.argv.slice(2);
const VALUED = ['--repeat', '--out', '--runs', '--sarif', '--fail-under', '--fail-on', '--baseline', '--config', '--summary'];
const flag = (f: string) => args.includes(f);
const opt = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const url = args.find((a, i) => !a.startsWith('--') && !VALUED.includes(args[i - 1]));
const HELP = `Usage: layerbench-ux <url> [options]

Measures a page against the Layerbench UX rule catalogue (Nielsen's 10 heuristics and legibility) at desktop and phone width.

Report
  --json                 JSON instead of Markdown
  --out <file>           write the report to a file instead of stdout
  --desktop-only         skip the phone-width measurement
  --no-probes            skip the interaction probes
  --no-pages             do not visit other pages of the site
  --repeat <n>           measure n times and report each rule's median (for pages whose content changes)
  --judge                answer the judged questions with Claude (API credentials and usage)
  --runs <n>             judged runs, default 5
  --judge-audit          also check judged answers reworded, with padded evidence and with a second model

Continuous integration (measured rules only; judged answers are never gated)
  --fail-on <mode>       fail (default when gating): exit 2 if a rule fails; warn: if a rule fails or warns;
                         new: if a rule is worse than in the baseline; none
  --fail-under <score>   exit 2 if any heuristic scores below this (ignored rules left out)
  --baseline <file>      an earlier JSON report of the same page, to show and gate on what changed
  --config <file>        ignore entries and defaults; .layerbench-ux.json is read when present
  --sarif <file>         write SARIF 2.1.0
  --github               GitHub annotations, and a job summary when GITHUB_STEP_SUMMARY is set
  --summary <file>       write the short CI summary (Markdown) to a file`;
if (!url || flag('--help')) { console.log(HELP); process.exit(url ? 0 : 1); }
const full = /^https?:\/\//i.test(url) ? url : `https://${url}`;

const readJson = <T>(file: string, what: string): T => { try { return JSON.parse(readFileSync(file, 'utf8')) as T; } catch (e) { throw new Error(`Could not read the ${what} ${file}: ${e instanceof Error ? e.message : String(e)}`); } };

try {
  const cfgFile = opt('--config') ?? (existsSync('.layerbench-ux.json') ? '.layerbench-ux.json' : undefined);
  const cfg: CiConfig = cfgFile ? readJson<CiConfig>(cfgFile, 'config') : {};
  if (opt('--fail-under')) cfg.failUnder = Number(opt('--fail-under'));
  if (opt('--fail-on')) cfg.failOn = opt('--fail-on') as CiConfig['failOn'];
  if (cfg.failOn && !['fail', 'warn', 'new', 'none'].includes(cfg.failOn)) throw new Error(`--fail-on must be fail, warn, new or none, not ${cfg.failOn}`);
  if (cfg.failUnder !== undefined && !Number.isFinite(cfg.failUnder)) throw new Error('--fail-under needs a number from 0 to 100');
  const baseline = opt('--baseline') ? readJson<Report>(opt('--baseline')!, 'baseline report') : undefined;

  const repeat = Math.max(1, Math.min(9, Number(opt('--repeat')) || 1));
  const once = (judgeToo: boolean) => audit(full, { mobile: !flag('--desktop-only'), probes: !flag('--no-probes'), pages: !flag('--no-pages'), judge: judgeToo && (flag('--judge') || flag('--judge-audit')) ? { runs: Number(opt('--runs')) || 5, audit: flag('--judge-audit') } : false });
  // Repeats run one after another, so a site is not hit by several loads at once; judged questions are asked once.
  const reports: Report[] = [];
  for (let i = 0; i < repeat; i++) reports.push(await once(i === 0));
  const report = medianReport(reports);
  const text = flag('--json') ? JSON.stringify(report, null, 2) : toMarkdown(report);
  const out = opt('--out');
  if (out) { writeFileSync(out, text); console.error(`Wrote ${out}`); } else console.log(text);

  // Gate only when asked: a plain run never fails on findings.
  const gating = cfg.failOn !== undefined || cfg.failUnder !== undefined || flag('--github') || !!opt('--sarif') || !!opt('--summary') || !!baseline;
  if (gating) {
    const ign = applyIgnores(report, cfg.ignore);
    const g = gate(report, { ...cfg, failOn: cfg.failOn ?? (baseline ? 'new' : 'fail') }, ign.ignored, baseline);
    const d = baseline ? diff(baseline, report) : undefined;
    const summary = ciSummary(report, g, ign, d);
    if (opt('--sarif')) { writeFileSync(opt('--sarif')!, JSON.stringify(toSarif(report, ign.ignored), null, 1)); console.error(`Wrote ${opt('--sarif')}`); }
    if (opt('--summary')) writeFileSync(opt('--summary')!, summary);
    if (flag('--github')) {
      for (const line of githubAnnotations(report, ign.ignored)) console.log(line);
      if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
    }
    // SARIF or a summary on their own report; a build fails only when a gate was asked for (or in GitHub mode).
    const enforce = cfg.failOn !== undefined || cfg.failUnder !== undefined || !!baseline || flag('--github');
    if (enforce) console.error(g.ok ? 'Gate passed.' : `Gate failed:\n${g.reasons.map((r) => `  ${r}`).join('\n')}`);
    if (enforce && !g.ok) process.exit(2);
  }
  process.exit(0);
} catch (e) {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
}
