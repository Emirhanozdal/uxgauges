import { writeFileSync } from 'node:fs';
import { audit } from './audit';
import { toMarkdown } from './report';

const args = process.argv.slice(2);
const flag = (f: string) => args.includes(f);
const opt = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const url = args.find((a, i) => !a.startsWith('--') && !['--out', '--runs'].includes(args[i - 1]));
if (!url || flag('--help')) {
  console.log('Usage: layerbench-ux <url> [--json] [--out file] [--desktop-only] [--no-probes] [--no-pages] [--judge [--runs N] [--judge-audit]]\n\nMeasures a page against the Layerbench UX rule catalogue (Nielsen\'s 10 heuristics and legibility) at desktop and phone width.');
  process.exit(url ? 0 : 1);
}
const full = /^https?:\/\//i.test(url) ? url : `https://${url}`;
try {
  const report = await audit(full, { mobile: !flag('--desktop-only'), probes: !flag('--no-probes'), pages: !flag('--no-pages'), judge: flag('--judge') || flag('--judge-audit') ? { runs: Number(opt('--runs')) || 5, audit: flag('--judge-audit') } : false });
  const text = flag('--json') ? JSON.stringify(report, null, 2) : toMarkdown(report);
  const out = opt('--out');
  if (out) { writeFileSync(out, text); console.error(`Wrote ${out}`); } else console.log(text);
} catch (e) {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
}
