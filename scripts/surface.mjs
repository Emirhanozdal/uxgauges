// The public surface that stays compatible within a major version (docs/stability.md): rule ids, report fields,
// CLI options, MCP tools and their inputs, GitHub Action inputs and outputs, and library exports.
//   node scripts/surface.mjs          print the current surface
//   node scripts/surface.mjs --write  record it as the frozen surface in surface.json (only when adding to it)
// The test suite fails when anything in surface.json is missing from the current build. Additions are allowed.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

/** Key paths of a report: what consumers of --json read. Optional fields are collected across all rules. */
export function reportFields(report) {
  const keys = new Set();
  const add = (prefix, o) => { for (const k of Object.keys(o ?? {})) keys.add(prefix + k); };
  add('', report);
  for (const v of report.viewports ?? []) add('viewports[].', v);
  for (const a of report.axe ?? []) add('axe[].', a);
  for (const h of report.heuristics ?? []) {
    add('heuristics[].', h);
    for (const p of h.planned ?? []) add('heuristics[].planned[].', p);
    for (const r of h.rules ?? []) { add('heuristics[].rules[].', r); add('heuristics[].rules[].rule.', r.rule); }
  }
  return [...keys].sort();
}

export async function surface(report) {
  const lib = await import(new URL('../dist/index.mjs', import.meta.url));
  const help = spawnSync(process.execPath, [`${root}dist/cli.mjs`, '--help'], { encoding: 'utf8' }).stdout;
  const action = readFileSync(`${root}action.yml`, 'utf8');
  const block = (name) => (action.split(new RegExp(`^${name}:\\n`, 'm'))[1] ?? '').split(/^\S/m)[0];
  const actionKeys = (name) => [...block(name).matchAll(/^ {2}([a-z][a-z0-9-]*):/gm)].map((m) => m[1]).sort();
  return {
    rules: lib.RULES.map((r) => r.id).sort(),
    report: report ? reportFields(report) : undefined,
    cli: {
      commands: ['init', 'check', 'mcp', 'scan'].filter((c) => new RegExp(`uxgauges ${c}\\b`).test(help)),
      options: [...new Set([...help.matchAll(/(?<![\w-])--[a-z][a-z-]*/g)].map((m) => m[0]))].sort(),
    },
    mcp: Object.fromEntries(lib.MCP_TOOLS.map((t) => [t.name, Object.keys(t.inputSchema?.properties ?? {}).sort()])),
    action: { inputs: actionKeys('inputs'), outputs: actionKeys('outputs') },
    exports: Object.keys(lib).sort(),
    packageExports: Object.keys(JSON.parse(readFileSync(`${root}package.json`, 'utf8')).exports).sort(),
  };
}

/** What the frozen surface lists and the current one lacks. */
export function missing(frozen, current, path = '') {
  if (Array.isArray(frozen)) return frozen.filter((x) => !(current ?? []).includes(x)).map((x) => `${path}: ${x}`);
  if (frozen && typeof frozen === 'object') return Object.entries(frozen).flatMap(([k, v]) => (current && k in current ? missing(v, current[k], path ? `${path}.${k}` : k) : [`${path ? `${path}.` : ''}${k}`]));
  return [];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await surface();
  const file = `${root}surface.json`;
  if (process.argv.includes('--write')) {
    // The report fields come from a full audit in the test suite (WRITE_SURFACE=1 pnpm test); keep what is recorded.
    const old = (() => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return {}; } })();
    s.report = old.report;
    const gone = Object.keys(old).length ? missing(old, s) : [];
    if (gone.length) { console.error(`not written: these would leave the frozen surface\n${gone.join('\n')}`); process.exit(1); }
    writeFileSync(file, `${JSON.stringify(s, null, 2)}\n`);
    console.log(`wrote ${file}`);
  } else console.log(JSON.stringify(s, null, 2));
}
