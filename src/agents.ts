// Working inside coding agents: `init` installs the skill where agents look for it and a post-edit hook for Claude Code;
// `check` is the fast measurement the hook runs after an agent edits a UI file, reporting only what changed.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { audit } from './audit';
import { diff } from './ci';
import { FIXES } from './fixes';
import type { Report } from './report';

const here = dirname(fileURLToPath(import.meta.url));
const skillSource = () => readFileSync(join(here, '..', 'skill', 'SKILL.md'), 'utf8');

export interface InitOptions { cwd?: string; url?: string; force?: boolean; hook?: boolean; targets?: string[] }
export interface InitResult { written: string[]; skipped: string[]; notes: string[] }

/** Where each agent reads project instructions. */
const TARGETS: Record<string, { path: string; render: (skill: string) => string }> = {
  claude: { path: '.claude/skills/ux-heuristics/SKILL.md', render: (s) => s },
  agents: { path: '.agents/skills/ux-heuristics/SKILL.md', render: (s) => s }, // Codex and other agents that read .agents/skills
  cursor: {
    path: '.cursor/rules/ux-heuristics.mdc',
    render: (s) => `---\ndescription: ${/description: (.*)/.exec(s)?.[1] ?? 'UX heuristic evaluation with layerbench-ux'}\nalwaysApply: false\n---\n${s.replace(/^---[\s\S]*?---\n/, '')}`,
  },
};

export function init(opts: InitOptions = {}): InitResult {
  const cwd = opts.cwd ?? process.cwd();
  const out: InitResult = { written: [], skipped: [], notes: [] };
  const write = (rel: string, text: string) => {
    const file = join(cwd, rel);
    if (existsSync(file) && !opts.force) { out.skipped.push(rel); return; }
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    out.written.push(rel);
  };
  const skill = skillSource();
  for (const t of opts.targets ?? Object.keys(TARGETS)) {
    const target = TARGETS[t];
    if (!target) { out.notes.push(`unknown target ${t} (known: ${Object.keys(TARGETS).join(', ')})`); continue; }
    write(target.path, target.render(skill));
  }
  const cfgFile = join(cwd, '.layerbench-ux.json');
  if (!existsSync(cfgFile)) write('.layerbench-ux.json', JSON.stringify({ url: opts.url ?? 'http://localhost:3000', failOn: 'fail', ignore: [] }, null, 2) + '\n');
  else out.skipped.push('.layerbench-ux.json');
  if (opts.hook !== false) {
    // Claude Code: after an edit, measure the dev server and tell the agent what the edit made worse.
    const settingsFile = join(cwd, '.claude/settings.json');
    let settings: { hooks?: Record<string, unknown[]> } = {};
    if (existsSync(settingsFile)) { try { settings = JSON.parse(readFileSync(settingsFile, 'utf8')); } catch { out.notes.push('.claude/settings.json is not valid JSON; the hook was not added'); return out; } }
    const post = (settings.hooks ??= {}).PostToolUse ??= [];
    const command = 'npx -y layerbench-ux check --hook';
    if (JSON.stringify(post).includes('layerbench-ux check')) out.skipped.push('.claude/settings.json (hook already there)');
    else {
      post.push({ matcher: 'Edit|Write|MultiEdit', hooks: [{ type: 'command', command, timeout: 90 }] });
      mkdirSync(dirname(settingsFile), { recursive: true });
      writeFileSync(settingsFile, JSON.stringify(settings, null, 2) + '\n');
      out.written.push('.claude/settings.json (post-edit hook)');
    }
  }
  out.notes.push('Set "url" in .layerbench-ux.json to your dev server. The hook stays silent while the server is not running.');
  return out;
}

const UI_FILE = /\.(tsx?|jsx?|mjs|vue|svelte|astro|html?|css|scss|sass|less|styl|mdx)$/i;

export interface CheckOptions { url: string; stateDir?: string; editedFile?: string }
export interface CheckResult { ran: boolean; why?: string; worse: string[]; better: string[]; report?: Report }

/** A fast desktop measurement compared with the previous one; the state file keeps the last report. */
export async function check(opts: CheckOptions): Promise<CheckResult> {
  if (opts.editedFile && !UI_FILE.test(opts.editedFile)) return { ran: false, why: 'not a UI file', worse: [], better: [] };
  try { const res = await fetch(opts.url, { signal: AbortSignal.timeout(3000) }); if (!res.ok && res.status >= 500) return { ran: false, why: `the server answered ${res.status}`, worse: [], better: [] }; }
  catch { return { ran: false, why: `nothing is listening at ${opts.url}`, worse: [], better: [] }; }
  const dir = opts.stateDir ?? '.layerbench-ux';
  const last = join(dir, 'last.json');
  // Hot reload needs a moment after the edit.
  await new Promise((r) => setTimeout(r, 1500));
  const report = await audit(opts.url, { mobile: false, probes: false, pages: false, settle: 600 });
  const before: Report | null = existsSync(last) && statSync(last).size ? JSON.parse(readFileSync(last, 'utf8')) : null;
  mkdirSync(dir, { recursive: true });
  writeFileSync(last, JSON.stringify(report));
  if (!before || before.url !== report.url) return { ran: true, why: 'first measurement; later edits are compared with it', worse: [], better: [], report };
  const d = diff(before, report);
  const line = (c: (typeof d.changes)[number]) => `${c.rule} ${c.title}: ${c.from.status} → ${c.to.status}${c.to.value !== undefined ? ` (${Math.round(c.to.value * 1000) / 1000})` : ''}`;
  const worse = d.changes.filter((c) => c.worse && (c.to.status === 'fail' || c.to.status === 'warn')).map((c) => {
    const r = report.heuristics.flatMap((h) => h.rules).find((x) => x.rule.id === c.rule);
    return `${line(c)}${r?.evidence[0] ? `\n    ${r.evidence.slice(0, 2).join('\n    ')}` : ''}${FIXES[c.rule] ? `\n    Fix: ${FIXES[c.rule]}` : ''}`;
  });
  const better = d.changes.filter((c) => !c.worse).map(line);
  return { ran: true, worse, better, report };
}
