// Continuous integration: ignore entries, a gate that decides whether a build fails, a diff against an earlier report,
// SARIF output and GitHub workflow annotations. Measured rules give the same result on the same page, so a gate on them
// fails only when the page changed; judged rules are never gated.
import { CATALOG_VERSION, RULES } from './catalog';
import { FIXES } from './fixes';
import type { HeuristicResult, Report, RuleResult, Status } from './report';

export interface IgnoreEntry {
  /** Rule id, for example "h4.radii". */
  rule: string;
  /** Why the finding is accepted. Required, so an ignore is a decision someone wrote down. */
  reason: string;
  /** Only for pages whose address contains one of these strings. All pages when left out. */
  urls?: string[];
  /** ISO date after which the entry no longer applies. */
  until?: string;
}
export interface CiConfig {
  ignore?: IgnoreEntry[];
  /** Fail when a heuristic's score, ignored rules left out, is below this. */
  failUnder?: number;
  /** fail: any failing rule; warn: any failing or warning rule; new: only rules worse than in the baseline; none. */
  failOn?: 'fail' | 'warn' | 'new' | 'none';
}

export interface Ignored { result: RuleResult; entry: IgnoreEntry }
export interface IgnoreOutcome { ignored: Ignored[]; /** Entries that matched no failing or warning rule: the problem is gone, or the id is wrong. */ stale: IgnoreEntry[]; expired: IgnoreEntry[]; unknown: IgnoreEntry[] }

const flagged = (s: Status) => s === 'fail' || s === 'warn';
const kindOf = (r: RuleResult) => r.rule.kind ?? (r.rule.good === r.rule.bad ? 'descriptive' : 'scored');
const allRules = (report: Report) => report.heuristics.flatMap((h) => h.rules);

export function applyIgnores(report: Report, entries: IgnoreEntry[] = [], today = new Date()): IgnoreOutcome {
  const known = new Set(RULES.map((r) => r.id));
  const out: IgnoreOutcome = { ignored: [], stale: [], expired: [], unknown: [] };
  for (const e of entries) {
    if (!known.has(e.rule)) { out.unknown.push(e); continue; }
    if (e.until && new Date(e.until) < today) { out.expired.push(e); continue; }
    if (e.urls?.length && !e.urls.some((u) => report.url.includes(u))) continue;
    const hit = allRules(report).find((r) => r.rule.id === e.rule && flagged(r.status));
    if (hit) out.ignored.push({ result: hit, entry: e }); else out.stale.push(e);
  }
  return out;
}

/** A heuristic's score with the ignored rules left out, on the same scale as the report's. */
export function scoreWithout(h: HeuristicResult, skip: Set<string>): number | null {
  const counted = h.rules.filter((r) => kindOf(r) === 'scored' && r.score !== undefined && !skip.has(r.rule.id));
  return counted.length ? Math.round((counted.reduce((t, r) => t + r.score!, 0) / counted.length) * 100) : null;
}

export interface Change { rule: string; title: string; heuristic: string; from: { status: Status; value?: number }; to: { status: Status; value?: number }; worse: boolean }
export interface Diff { changes: Change[]; heuristics: { id: string; from: number | null; to: number | null }[]; catalogChanged: boolean }

const RANK: Partial<Record<Status, number>> = { pass: 0, info: 0, 'n/a': 0, skipped: 0, unstable: 0, warn: 1, error: 1, fail: 2 };

/** What changed between an earlier report of the same page and this one, measured rules only. */
export function diff(before: Report, after: Report): Diff {
  const old = new Map(allRules(before).map((r) => [r.rule.id, r]));
  const changes: Change[] = [];
  for (const r of allRules(after)) {
    if (kindOf(r) === 'judged') continue;
    const b = old.get(r.rule.id);
    if (!b) continue;
    const sameValue = b.value === r.value || (b.value !== undefined && r.value !== undefined && Math.abs(b.value - r.value) < 1e-9);
    if (b.status === r.status && sameValue) continue;
    const worse = (RANK[r.status] ?? 0) > (RANK[b.status] ?? 0) || (b.score !== undefined && r.score !== undefined && r.score < b.score - 1e-9);
    changes.push({ rule: r.rule.id, title: r.rule.title, heuristic: r.rule.heuristic, from: { status: b.status, value: b.value }, to: { status: r.status, value: r.value }, worse });
  }
  const heuristics = after.heuristics.map((h) => ({ id: h.id, from: before.heuristics.find((x) => x.id === h.id)?.score ?? null, to: h.score })).filter((x) => x.from !== x.to);
  return { changes: changes.sort((a, b) => Number(b.worse) - Number(a.worse)), heuristics, catalogChanged: before.catalog !== after.catalog };
}

export interface GateResult { ok: boolean; reasons: string[] }

export function gate(report: Report, cfg: CiConfig, ignored: Ignored[] = [], baseline?: Report): GateResult {
  const skip = new Set(ignored.map((i) => i.result.rule.id));
  const reasons: string[] = [];
  const failOn = cfg.failOn ?? 'fail';
  // Timings move from load to load: shown, never gated.
  const open = allRules(report).filter((r) => kindOf(r) === 'scored' && !skip.has(r.rule.id) && !r.rule.timing);
  if (failOn === 'fail' || failOn === 'warn') {
    for (const r of open) if (r.status === 'fail' || (failOn === 'warn' && r.status === 'warn')) reasons.push(`${r.rule.id} ${r.status}s: ${r.rule.title} (${fmt(r.value)})`);
  }
  if (failOn === 'new') {
    if (!baseline) reasons.push('fail-on new needs a baseline report (--baseline)');
    else for (const c of diff(baseline, report).changes) if (c.worse && !skip.has(c.rule) && flagged(c.to.status) && !RULES.find((x) => x.id === c.rule)?.timing) reasons.push(`${c.rule} is worse than in the baseline: ${c.from.status} ${fmt(c.from.value)} → ${c.to.status} ${fmt(c.to.value)}`);
  }
  if (cfg.failUnder !== undefined) {
    for (const h of report.heuristics) {
      const s = scoreWithout(h, new Set([...skip, ...h.rules.filter((r) => r.rule.timing).map((r) => r.rule.id)]));
      if (s !== null && s < cfg.failUnder) reasons.push(`${h.id} ${h.name} scores ${s}, under ${cfg.failUnder}`);
    }
  }
  return { ok: !reasons.length, reasons };
}

const fmt = (v?: number) => (v === undefined ? '–' : Math.abs(v) < 1 && v !== 0 ? `${Math.round(v * 1000) / 10}%` : String(Math.round(v * 100) / 100));

/** SARIF 2.1.0. Locations are the page address, with the elements behind each finding as logical locations. */
export function toSarif(report: Report, ignored: Ignored[] = []): object {
  const why = new Map(ignored.map((i) => [i.result.rule.id, i.entry.reason]));
  const results = allRules(report).filter((r) => kindOf(r) === 'scored' && flagged(r.status)).map((r) => ({
    ruleId: r.rule.id,
    level: r.status === 'fail' ? 'error' : 'warning',
    message: { text: `${r.rule.title}: ${fmt(r.value)} (pass ${r.rule.good}, fail ${r.rule.bad}).${r.evidence[0] ? ` ${r.evidence[0]}` : ''}` },
    locations: [{ physicalLocation: { artifactLocation: { uri: report.url } }, logicalLocations: r.evidence.slice(0, 5).map((e) => ({ fullyQualifiedName: e.slice(0, 200), kind: 'element' })) }],
    properties: { heuristic: r.rule.heuristic, basis: r.rule.basis, value: r.value, evidence: r.evidence, fix: FIXES[r.rule.id] },
    ...(why.has(r.rule.id) ? { suppressions: [{ kind: 'external', justification: why.get(r.rule.id) }] } : {}),
  }));
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json', version: '2.1.0',
    runs: [{
      tool: { driver: { name: 'layerbench-ux', version: CATALOG_VERSION, informationUri: 'https://github.com/Emirhanozdal/layerbench-ux', rules: RULES.filter((r) => (r.kind ?? 'scored') === 'scored' && r.good !== r.bad).map((r) => ({ id: r.id, name: r.title, shortDescription: { text: r.title }, fullDescription: { text: r.measures }, help: { text: `${r.measures} Threshold: pass ${r.good}, fail ${r.bad}. Source: ${r.source}${FIXES[r.id] ? ` Fix: ${FIXES[r.id]}` : ''}` }, properties: { heuristic: r.heuristic, basis: r.basis, tags: [r.heuristic, r.basis] } })) } },
      results,
      properties: { url: report.url, measuredAt: report.at, catalog: report.catalog, validated: report.validated },
    }],
  };
}

const esc = (s: string) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const escProp = (s: string) => esc(s).replace(/:/g, '%3A').replace(/,/g, '%2C');

/** GitHub workflow commands: one annotation per failing or warning measured rule. */
export function githubAnnotations(report: Report, ignored: Ignored[] = []): string[] {
  const skip = new Set(ignored.map((i) => i.result.rule.id));
  return allRules(report).filter((r) => kindOf(r) === 'scored' && flagged(r.status) && !skip.has(r.rule.id))
    .map((r) => `::${r.status === 'fail' ? 'error' : 'warning'} title=${escProp(`${r.rule.heuristic} ${r.rule.title}`)}::${esc(`${fmt(r.value)} (pass ${r.rule.good}, fail ${r.rule.bad}) on ${report.url}${r.evidence.length ? `\n${r.evidence.slice(0, 3).join('\n')}` : ''}${FIXES[r.rule.id] ? `\nFix: ${FIXES[r.rule.id]}` : ''}\n[${r.rule.id}] ${r.rule.source}`)}`);
}

/** A short Markdown summary for a pull request or a job summary: scores, what changed, the gate and the ignores. */
export function ciSummary(report: Report, g: GateResult, out: IgnoreOutcome, d?: Diff): string {
  const lines = [`### UX heuristics: ${report.title || report.url}`, '', `${report.url} · catalogue ${report.catalog}${report.validated ? '' : ' · unvalidated'}`, '',
    `**${g.ok ? 'Passed' : 'Failed'}**${g.reasons.length ? `: ${g.reasons.length} reason${g.reasons.length === 1 ? '' : 's'}` : ''}`, ...g.reasons.map((r) => `- ${r}`), '',
    '| Heuristic | Score | Coverage |', '|---|---|---|',
    ...report.heuristics.map((h) => { const c = d?.heuristics.find((x) => x.id === h.id); return `| ${h.id} ${h.name} | ${h.score ?? '–'}${c && c.from !== null && h.score !== null ? ` (${h.score - c.from >= 0 ? '+' : ''}${h.score - c.from})` : ''} | ${Math.round(h.coverage * 100)}% |`; }), ''];
  if (d) {
    if (d.catalogChanged) lines.push('The baseline was measured with another catalogue version; some changes may come from the rules, not the page.', '');
    lines.push(d.changes.length ? `**Changed since the baseline** (${d.changes.filter((c) => c.worse).length} worse, ${d.changes.filter((c) => !c.worse).length} better or neutral):` : 'No measured rule changed since the baseline.', ...d.changes.slice(0, 20).map((c) => `- ${c.worse ? 'worse' : 'better'}: ${c.rule} ${c.title}, ${c.from.status} ${fmt(c.from.value)} → ${c.to.status} ${fmt(c.to.value)}`), '');
  }
  if (out.ignored.length) lines.push(`Ignored: ${out.ignored.map((i) => `${i.entry.rule} (${i.entry.reason})`).join('; ')}`, '');
  if (out.stale.length) lines.push(`Ignore entries that no longer match a finding (remove them): ${out.stale.map((e) => e.rule).join(', ')}`, '');
  if (out.expired.length) lines.push(`Expired ignore entries: ${out.expired.map((e) => `${e.rule} (until ${e.until})`).join(', ')}`, '');
  if (out.unknown.length) lines.push(`Unknown rule ids in the ignore file: ${out.unknown.map((e) => e.rule).join(', ')}`, '');
  return lines.join('\n');
}
