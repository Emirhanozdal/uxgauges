// A fix plan for coding agents: each failing or warning measured rule as one task with the measured value, the value to
// reach, the elements behind it, the fix, and how to check the result. Ordered by basis (standards first), then by how
// far the value is from passing.
import { FIXES } from './fixes';
import type { Report } from './report';

export interface FixTask {
  rule: string; heuristic: string; title: string; status: 'fail' | 'warn'; basis: string;
  value: number | undefined; pass: number; fail: number; unit: string;
  elements: string[]; fix: string; source: string;
}
export interface FixPlan { url: string; measuredAt: string; catalog: string; tasks: FixTask[]; verify: string }

const ORDER: Record<string, number> = { standard: 0, research: 1, guideline: 2, reference: 3, provisional: 4 };

export function fixPlan(report: Report): FixPlan {
  const tasks: (FixTask & { gap: number })[] = [];
  for (const h of report.heuristics) for (const r of h.rules) {
    if ((r.rule.kind ?? 'scored') !== 'scored' || r.rule.good === r.rule.bad || (r.status !== 'fail' && r.status !== 'warn')) continue;
    tasks.push({ rule: r.rule.id, heuristic: r.rule.heuristic, title: r.rule.title, status: r.status, basis: r.rule.basis, value: r.value, pass: r.rule.good, fail: r.rule.bad, unit: r.rule.unit,
      elements: r.evidence.slice(0, 8), fix: FIXES[r.rule.id] ?? '', source: r.rule.source, gap: 1 - (r.score ?? 0) });
  }
  tasks.sort((a, b) => (ORDER[a.basis] ?? 9) - (ORDER[b.basis] ?? 9) || b.gap - a.gap);
  return { url: report.url, measuredAt: report.at, catalog: report.catalog, tasks: tasks.map(({ gap: _gap, ...t }) => t), verify: `npx -y uxgauges ${report.url} --fast --brief` };
}

export function fixPlanMarkdown(p: FixPlan): string {
  if (!p.tasks.length) return `No measured rule fails or warns on ${p.url}.`;
  return [`# Fix plan for ${p.url}`, '', `${p.tasks.length} task${p.tasks.length === 1 ? '' : 's'}, standards first. After each change, run \`${p.verify}\` and keep the change only if the rule moved towards its pass value. Never invent content to make a rule pass (contact details, prices, reviews, links to pages that do not exist): leave those rules for the owner.`, '',
    ...p.tasks.flatMap((t, i) => [`${i + 1}. **${t.rule}** ${t.title} (${t.status}, ${t.basis}): ${t.value ?? '–'} now, pass at ${t.pass}`, `   Fix: ${t.fix}`, ...t.elements.slice(0, 4).map((e) => `   - ${e}`)]), ''].join('\n');
}
