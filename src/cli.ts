import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { audit } from './audit';
import { parseHeaders, readSession, type Session } from './session';
import { medianReport, toMarkdown, type Report } from './report';
import { CATALOG_VERSION } from './catalog';
import { applyIgnores, ciSummary, diff, gate, githubAnnotations, toSarif, type CiConfig } from './ci';
import { check, init } from './agents';
import { serve } from './mcp';
import { scanFiles, scanSarif, scanText } from './scan';
import { fixPlan, fixPlanMarkdown } from './plan';
import { applyLens, lensMarkdown, LENSES } from './lenses';
import { toHtml } from './report-html';
/** Exit once stdout and stderr have flushed: process.exit straight after a large write to a pipe cuts the output short. */
/** Nothing after it runs: the returned promise never settles, and the process ends from the flush callbacks. */
function exit(code: number): Promise<never> {
  process.exitCode = code;
  let left = 2;
  const done = () => { if (--left === 0) process.exit(code); };
  process.stdout.write('', done);
  process.stderr.write('', done);
  return new Promise<never>(() => {});
}

const args = process.argv.slice(2);

// Subcommands for coding agents: init installs the skill and hook, check is what the hook runs, mcp serves the tools.
if (args[0] === 'mcp') { serve(CATALOG_VERSION); await new Promise(() => {}); }
if (args[0] === 'scan') {
  const val = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
  const paths = args.slice(1).filter((a, i, all) => !a.startsWith('--') && !['--sarif', '--fail-on'].includes(all[i - 1]));
  const r = scanFiles(paths.length ? paths : ['.']);
  if (args.includes('--json')) console.log(JSON.stringify(r, null, 1)); else console.log(scanText(r));
  if (val('--sarif')) writeFileSync(val('--sarif')!, JSON.stringify(scanSarif(r), null, 1));
  if (args.includes('--github')) for (const f of r.findings) console.log(`::${f.level} file=${f.file},line=${f.line},title=${f.rule}::${f.text}`);
  const failOn = val('--fail-on') ?? 'error';
  await exit(r.findings.some((f) => failOn === 'warning' || (failOn === 'error' && f.level === 'error')) && failOn !== 'none' ? 2 : 0);
}
if (args[0] === 'init') {
  const val = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
  const r = init({ url: val('--url'), force: args.includes('--force'), hook: !args.includes('--no-hook'), mcp: !args.includes('--no-mcp'), targets: val('--targets')?.split(',') });
  for (const w of r.written) console.log(`wrote   ${w}`);
  for (const w of r.skipped) console.log(`kept    ${w} (exists; --force to overwrite)`);
  for (const n of r.notes) console.log(n);
  await exit(0);
}
if (args[0] === 'check') {
  const hook = args.includes('--hook');
  let edited: string | undefined;
  if (hook && !process.stdin.isTTY) {
    // Claude Code passes the tool call on stdin.
    const chunks: Buffer[] = [];
    for await (const c of process.stdin) chunks.push(c as Buffer);
    try { const ev = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); edited = ev.tool_input?.file_path ?? ev.tool_input?.path; } catch { /* not JSON: measure anyway */ }
  }
  let url = args[1] && !args[1].startsWith('--') ? args[1] : undefined;
  if (!url && existsSync('.uxgauges.json')) { try { url = JSON.parse(readFileSync('.uxgauges.json', 'utf8')).url; } catch { /* fall through */ } }
  if (!url) { console.error('No address: pass one, or set "url" in .uxgauges.json (uxgauges init writes it).'); await exit(hook ? 0 : 1); }
  try {
    const r = await check({ url: url!, editedFile: edited });
    if (!r.ran) { if (!hook) console.log(`Not measured: ${r.why}.`); await exit(0); }
    if (r.worse.length) {
      // Exit 2 hands stderr to the agent in Claude Code's PostToolUse hook, so it can fix what the edit made worse.
      console.error(`uxgauges: this edit made ${r.worse.length} measured rule${r.worse.length === 1 ? '' : 's'} worse on ${url}:\n${r.worse.map((w) => `  ${w}`).join('\n')}${r.better.length ? `\nBetter: ${r.better.join('; ')}` : ''}`);
      await exit(hook ? 2 : 1);
    }
    if (!hook) console.log(r.why ?? `No measured rule got worse.${r.better.length ? ` Better: ${r.better.join('; ')}` : ''}`);
    await exit(0);
  } catch (e) {
    // A hook never blocks the agent on its own failure.
    console.error(`uxgauges check could not measure ${url}: ${e instanceof Error ? e.message : String(e)}`);
    await exit(hook ? 0 : 1);
  }
}

const VALUED = ['--html', '--lens', '--plan', '--repeat', '--out', '--runs', '--sarif', '--fail-under', '--fail-on', '--baseline', '--config', '--summary', '--session', '--login', '--header', '--save-session', '--color-scheme', '--steps'];
const flag = (f: string) => args.includes(f);
const opt = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const url = args.find((a, i) => !a.startsWith('--') && !VALUED.includes(args[i - 1]));
// Several addresses: each is measured in turn by its own run of this command, so the output is one report after another
// and the exit code is the worst of them. Files written per run would overwrite each other, so those flags need one address.
const urls = args.filter((a, i) => !a.startsWith('--') && !VALUED.includes(args[i - 1]));
if (urls.length > 1) {
  const clash = ['--out', '--html', '--sarif', '--plan', '--summary', '--baseline'].filter(flag);
  if (clash.length) { console.error(`${clash.join(', ')} write one file per page: pass one address at a time.`); await exit(1); }
  const { spawnSync } = await import('node:child_process');
  const rest = args.filter((a) => !urls.includes(a));
  let worst = 0;
  for (const u of urls) {
    const r = spawnSync(process.execPath, [process.argv[1], u, ...rest], { stdio: 'inherit' });
    worst = Math.max(worst, r.status ?? 1);
  }
  await exit(worst);
}
const HELP = `Usage: uxgauges <url> [<url> ...] [options]
       uxgauges init [--url http://localhost:3000] [--targets claude,cursor,windsurf,...] [--no-hook] [--no-mcp] [--force]
       uxgauges check [url] [--hook]
       uxgauges mcp                  (Model Context Protocol server over stdio)
       uxgauges scan [paths] [--json] [--sarif file] [--github] [--fail-on error|warning|none]   (source files, no browser)

Measures a page against the uxgauges rule catalogue (Nielsen's 10 heuristics, legibility, deceptive patterns, performance, trust and agent experience) at desktop and phone width.

Report
  --json                 JSON instead of Markdown
  --out <file>           write the report to a file instead of stdout
  --html <file>          also write an HTML report: the page as a picture with each failing and warning rule's
                         elements marked, and an attention estimate to show which sit where the eye goes first
  --desktop-only         skip the phone-width measurement
  --color-scheme <s>     light (default) or dark: the colour scheme pages are told the visitor prefers
  --brief                only what to fix: failing and warning rules as ordered tasks with their elements and fixes
  --fast                 desktop only, no probes, no other pages, no screenshot clutter metrics: about 3 s
  --no-probes            skip the interaction probes
  --no-pages             do not visit other pages of the site
  --lens <ids>           also read the result through other frameworks: iso9241-110, shneiderman, norman, coga, agents, behaviour (comma-separated, or all)
  --repeat <n>           measure n times and report each rule's median (for pages whose content changes)
  --judge                answer the judged questions with Claude (API credentials and usage)
  --runs <n>             judged runs, default 5
  --judge-audit          also check judged answers reworded, with padded evidence and with a second model

Signed-in pages (every page the audit opens carries the session; nothing is stored by uxgauges)
  --session <file>       cookies and local storage: a Playwright storageState file, or a JSON array of cookies
  --login <script.mjs>   run once before measuring: its default export async (page, url) signs in, reading
                         credentials from the environment; the cookies it leaves are then used throughout
  --save-session <file>  with --login: write the session it made, to reuse with --session
  --header 'Name: value' send with every request, for example an Authorization header (repeatable)
  --steps <script.mjs>   on every page the audit loads (both widths, each probe copy): its default export
                         async (page, url) reaches the view to measure, for apps that do not keep it in the address

Continuous integration (measured rules only; judged answers are never gated)
  --fail-on <mode>       fail (default when gating): exit 2 if a rule fails; warn: if a rule fails or warns;
                         new: if a rule is worse than in the baseline; none
  --fail-under <score>   exit 2 if any heuristic scores below this (ignored rules left out)
  --baseline <file>      an earlier JSON report of the same page, to show and gate on what changed
  --config <file>        ignore entries and defaults; .uxgauges.json is read when present
  --plan <file>          write a fix plan (JSON) for coding agents: failing rules as ordered tasks
  --sarif <file>         write SARIF 2.1.0
  --github               GitHub annotations, and a job summary when GITHUB_STEP_SUMMARY is set
  --summary <file>       write the short CI summary (Markdown) to a file`;
if (!url || flag('--help')) { console.log(HELP); await exit(url || flag('--help') ? 0 : 1); }
const full = /^https?:\/\//i.test(url!) ? url! : `https://${url}`;

const readJson = <T>(file: string, what: string): T => { try { return JSON.parse(readFileSync(file, 'utf8')) as T; } catch (e) { throw new Error(`Could not read the ${what} ${file}: ${e instanceof Error ? e.message : String(e)}`); } };

try {
  const cfgFile = opt('--config') ?? (existsSync('.uxgauges.json') ? '.uxgauges.json' : undefined);
  const cfg: CiConfig = cfgFile ? readJson<CiConfig>(cfgFile, 'config') : {};
  if (opt('--fail-under')) cfg.failUnder = Number(opt('--fail-under'));
  if (opt('--fail-on')) cfg.failOn = opt('--fail-on') as CiConfig['failOn'];
  if (cfg.failOn && !['fail', 'warn', 'new', 'none'].includes(cfg.failOn)) throw new Error(`--fail-on must be fail, warn, new or none, not ${cfg.failOn}`);
  if (cfg.failUnder !== undefined && !Number.isFinite(cfg.failUnder)) throw new Error('--fail-under needs a number from 0 to 100');
  const baseline = opt('--baseline') ? readJson<Report>(opt('--baseline')!, 'baseline report') : undefined;

  const headers = parseHeaders(args.filter((_, i) => args[i - 1] === '--header'));
  if (opt('--color-scheme') && !/^(light|dark)$/.test(opt('--color-scheme')!)) { console.error(`--color-scheme takes light or dark, not ${opt('--color-scheme')}`); process.exit(1); }
  let session: Session | undefined = opt('--session') ? readSession(opt('--session')!) : undefined;
  if (Object.keys(headers).length) session = { ...session, headers };
  if (opt('--save-session') && !opt('--login')) throw new Error('--save-session needs --login.');
  const repeat = Math.max(1, Math.min(9, Number(opt('--repeat')) || 1));
  const fast = flag('--fast');
  const once = (judgeToo: boolean) => audit(full, { mobile: !fast && !flag('--desktop-only'), probes: !fast && !flag('--no-probes'), pages: !fast && !flag('--no-pages'), ...(fast ? { settle: 800, pixels: false } : {}), session, colorScheme: opt('--color-scheme') === 'dark' ? 'dark' : 'light', login: opt('--login'), steps: opt('--steps'), visual: !!opt('--html'), onSession: (made) => { if (opt('--save-session')) { writeFileSync(opt('--save-session')!, JSON.stringify({ cookies: made.cookies ?? [], origins: made.origins ?? [] }, null, 1), { mode: 0o600 }); console.error(`Wrote ${opt('--save-session')} (keep it out of version control)`); } }, judge: judgeToo && (flag('--judge') || flag('--judge-audit')) ? { runs: Number(opt('--runs')) || 5, audit: flag('--judge-audit') } : false });
  // Repeats run one after another, so a site is not hit by several loads at once; judged questions are asked once.
  const reports: Report[] = [];
  for (let i = 0; i < repeat; i++) reports.push(await once(i === 0));
  const report = medianReport(reports);
  const visual = report.visual;
  delete report.visual; // the picture goes in the HTML report only
  const lenses = (opt('--lens') ?? '').split(',').filter(Boolean).flatMap((id) => (id === 'all' ? LENSES.map((l) => l.id) : [id])).map((id) => applyLens(report, id));
  const text = flag('--brief') ? fixPlanMarkdown(fixPlan(report)) : flag('--json') ? JSON.stringify(lenses.length ? { ...report, lenses: lenses.map((l) => ({ id: l.lens.id, principles: l.principles.map((p) => ({ name: p.name, score: p.score, coverage: p.coverage, rules: p.rules.map((r) => ({ id: r.rule.id, status: r.status })) })) })) } : report, null, 2) : [toMarkdown(report), ...lenses.map(lensMarkdown)].join('\n');
  const out = opt('--out');
  if (out) { writeFileSync(out, text); console.error(`Wrote ${out}`); } else console.log(text);
  if (opt('--html')) { writeFileSync(opt('--html')!, toHtml({ ...report, visual })); console.error(`Wrote ${opt('--html')}`); }
  if (opt('--plan')) { writeFileSync(opt('--plan')!, JSON.stringify(fixPlan(report), null, 1)); console.error(`Wrote ${opt('--plan')} (${fixPlan(report).tasks.length} tasks)`); }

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
    if (enforce && !g.ok) await exit(2);
  }
  await exit(0);
} catch (e) {
  console.error(e instanceof Error ? e.message : String(e));
  await exit(1);
}
