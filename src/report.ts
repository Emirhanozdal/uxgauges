// Turns raw measurements into rule results, heuristic scores with their coverage, and a Markdown report.
import { CATALOG_VERSION, HEURISTICS, PLANNED, RULES, VALIDATED, type HeuristicId, type Planned, type Rule } from './catalog';
import type { AxeSummary, JudgedRating, Measurement } from './measure';
import { FIXES } from './fixes';

export type Status = 'pass' | 'warn' | 'fail' | 'info' | 'n/a' | 'error' | 'skipped' | 'unstable';
export interface RuleResult { rule: Rule; status: Status; value?: number; score?: number; n?: number; evidence: string[]; error?: string; agreement?: number }
export interface HeuristicResult {
  id: HeuristicId; name: string;
  /** 0 to 100, the mean of the scored rules that applied; null when none did. */
  score: number | null;
  /** Scored and judged rules that ran (applied or not) over all signals the catalogue defines for the heuristic, planned ones included. */
  coverage: number;
  lowCoverage: boolean;
  /** Scored rules that applied to this page; 0 with full coverage means there was nothing to assess (no forms, for example). */
  applicable: number;
  rules: RuleResult[];
  planned: Planned[];
  /** A language model's 0-4 rating, with every run; never part of the score. */
  judgedRating?: JudgedRating;
}
/** The page as a picture with the elements behind each rule's evidence, and an attention estimate; with the visual option. */
export interface Visual {
  /** A JPEG data URL of the page from the top, `width` by `height` page pixels. */
  image: string; width: number; height: number; pageHeight: number;
  /** Rule id to boxes [x, y, w, h] in page pixels. */
  marks: Record<string, number[][]>;
  /** Rules whose marks are areas of the page rather than elements. */
  areas?: string[];
  controls: { say: string; box: number[] }[];
  /** Where people are expected to look, from a model fitted to eye tracking on web pages (FiWI and UEyes): `w` by `h` cells, 0 to 1, row by row. An estimate of where the eye goes first, not a measurement (docs/attention.md). */
  attention?: { w: number; h: number; v: number[] };
  /** The same at phone width, for the rules measured there; without an attention estimate (it was fitted to desktop pages). */
  phone?: Visual;
}
export interface Report {
  tool: string; catalog: string; validated: boolean; url: string; title: string; at: string;
  viewports: { at: 'desktop' | 'mobile' | 'zoom'; width: number; height: number; ms: number }[];
  axeVersion?: string; heuristics: HeuristicResult[]; axe: (AxeSummary & { at: string })[]; notes: string[];
  visual?: Visual;
}

const kindOf = (r: Rule) => r.kind ?? (r.good === r.bad ? 'descriptive' : 'scored');
const clamp = (x: number) => Math.max(0, Math.min(1, x));

/**
 * Rules that judge a public site's credibility (who runs it, how to reach them, its privacy notice). Inside a signed-in
 * app every page would fail them the same way, so measured signed in they are reported, not scored.
 */
export const PUBLIC_SITE_RULES = new Set(['t.contact', 't.about', 't.privacy']);

export function scoreRule(rule: Rule, m: Measurement | undefined, signedIn = false): RuleResult {
  if (!m) return { rule, status: 'skipped', evidence: [`the ${rule.at} viewport was not measured`] };
  if (m.errors[rule.id]) return { rule, status: 'error', evidence: [], error: m.errors[rule.id] };
  if (!(rule.id in m.values)) return { rule, status: 'skipped', evidence: [rule.method === 'pixels' ? 'no screenshot was given' : rule.method === 'probe' ? 'interaction probes run only from the CLI and MCP server' : rule.method === 'pages' ? 'other pages of the site are visited only from the CLI and MCP server' : rule.method === 'judged' ? 'judged rules run with --judge and Anthropic credentials' : 'not measured'] };
  const raw = m.values[rule.id];
  if (!raw) return { rule, status: 'n/a', evidence: rule.method === 'judged' ? ['most runs could not tell from the evidence'] : [] };
  if (kindOf(rule) === 'judged') {
    // A judgement the runs disagree on is shown, but not as an answer.
    const agreement = raw.agreement ?? 1;
    return { rule, status: agreement < 0.8 || raw.robust === false ? 'unstable' : raw.value >= 0.5 ? 'pass' : 'fail', value: raw.value, n: raw.n, agreement, evidence: raw.evidence };
  }
  if (kindOf(rule) === 'descriptive') return { rule, status: 'info', value: raw.value, n: raw.n, evidence: raw.evidence };
  if (signedIn && PUBLIC_SITE_RULES.has(rule.id)) return { rule, status: 'info', value: raw.value, n: raw.n, evidence: ['measured signed in: a public site is held to this, a signed-in app is not, so it is not scored', ...raw.evidence] };
  const score = clamp((raw.value - rule.bad) / (rule.good - rule.bad));
  return { rule, status: score >= 0.9 ? 'pass' : score <= 0.3 ? 'fail' : 'warn', value: raw.value, score, n: raw.n, evidence: raw.evidence };
}

/** `signedIn`: the pages were measured with a session, so rules for public sites are reported, not scored. */
export function buildReport(measured: Measurement[], tool = 'uxgauges', opts: { signedIn?: boolean } = {}): Report {
  const by = (at: string) => measured.find((m) => m.at === at);
  const first = measured[0];
  const heuristics = (Object.keys(HEURISTICS) as HeuristicId[]).map((id): HeuristicResult => {
    const rules = RULES.filter((r) => r.heuristic === id).map((r) => scoreRule(r, by(r.at), opts.signedIn));
    const planned = PLANNED.filter((p) => p.heuristic === id);
    const scoredRules = rules.filter((r) => kindOf(r.rule) === 'scored');
    const judged = rules.filter((r) => kindOf(r.rule) === 'judged');
    const ran = scoredRules.filter((r) => ['pass', 'warn', 'fail', 'n/a'].includes(r.status)).length + judged.filter((r) => ['pass', 'fail'].includes(r.status)).length; // a question no run could answer is not assessed
    const counted = scoredRules.filter((r) => r.score !== undefined);
    const defined = scoredRules.length + judged.length + planned.length;
    const coverage = defined ? ran / defined : 0;
    return {
      ...(by('desktop')?.ratings?.[id] ? { judgedRating: by('desktop')!.ratings![id] } : {}),
      id, name: HEURISTICS[id], rules, planned, coverage, lowCoverage: coverage < 0.5, applicable: counted.length,
      score: counted.length ? Math.round((counted.reduce((t, r) => t + r.score!, 0) / counted.length) * 100) : null,
    };
  });
  const notes: string[] = [];
  const desk = by('desktop');
  if (desk && (desk.width !== 1440 || desk.height !== 900)) notes.push(`Measured at ${desk.width}×${desk.height}, not the reference 1440×900: first-screen counts and pixel measures are not comparable with the reference thresholds.`);
  for (const m of measured) notes.push(...(m.notes ?? []));
  if (!VALIDATED) notes.push('Thresholds come from the sources cited with each rule. Read scores as a structured checklist, not as a usability verdict.');
  return {
    tool, catalog: CATALOG_VERSION, validated: VALIDATED, url: first?.url ?? '', title: first?.title ?? '', at: new Date().toISOString(),
    viewports: measured.map((m) => ({ at: m.at, width: m.width, height: m.height, ms: m.ms })), axeVersion: measured.find((m) => m.axeVersion)?.axeVersion,
    heuristics, axe: measured.flatMap((m) => (m.axe ?? []).map((a) => ({ ...a, at: m.at }))), notes,
  };
}

/**
 * Combine reports of the same page measured several times: each measured rule takes the median of its values, with the
 * run closest to the median as its evidence and the range across runs noted. Pages whose content changes between loads
 * (news, rotating banners, ads) move between runs; the median keeps one odd load from deciding a result.
 */
export function medianReport(reports: Report[]): Report {
  if (reports.length < 2) return reports[0];
  const base: Report = structuredClone(reports[0]);
  const at = (rep: Report, id: string) => rep.heuristics.flatMap((h) => h.rules).find((r) => r.rule.id === id);
  for (const h of base.heuristics) {
    h.rules = h.rules.map((r) => {
      const kind = kindOf(r.rule);
      if (kind === 'judged') return r;
      const runs = reports.map((rep) => at(rep, r.rule.id)).filter((x): x is RuleResult => !!x && x.value !== undefined);
      if (runs.length < 2) return r;
      const sorted = [...runs].sort((a, b) => a.value! - b.value!);
      const lo = sorted[Math.floor((sorted.length - 1) / 2)].value!, hi = sorted[Math.ceil((sorted.length - 1) / 2)].value!;
      const median = (lo + hi) / 2;
      const nearest = runs.reduce((best, x) => (Math.abs(x.value! - median) < Math.abs(best.value! - median) ? x : best));
      const range = sorted[0].value! === sorted[sorted.length - 1].value! ? `the same in all ${runs.length} runs` : `median of ${runs.length} runs, ranging ${fmt(r.rule, sorted[0].value)} to ${fmt(r.rule, sorted[sorted.length - 1].value)}`;
      const evidence = [range, ...nearest.evidence];
      if (kind === 'descriptive') return { ...nearest, value: median, evidence };
      const score = clamp((median - r.rule.bad) / (r.rule.good - r.rule.bad));
      return { ...nearest, value: median, score, status: score >= 0.9 ? 'pass' : score <= 0.3 ? 'fail' : 'warn', evidence };
    });
    const counted = h.rules.filter((r) => kindOf(r.rule) === 'scored' && r.score !== undefined);
    h.applicable = counted.length;
    h.score = counted.length ? Math.round((counted.reduce((t, r) => t + r.score!, 0) / counted.length) * 100) : null;
  }
  base.notes = [`Measured ${reports.length} times; each measured rule shows the median, with its range when the runs differed.`, ...base.notes];
  return base;
}

export const fmt = (r: Rule, v: number | undefined) => {
  if (v === undefined) return '';
  if (r.unit === 'share') return `${Math.round(v * 1000) / 10}%`;
  if (r.unit === 'score') return v >= 1 ? 'yes' : v <= 0 ? 'no' : 'partly';
  return `${Math.round(v * 100) / 100}${r.unit === 'count' || r.unit === 'index' ? '' : ` ${r.unit}`}`;
};
export const target = (r: Rule) => {
  if (kindOf(r) === 'descriptive') return 'reported, not scored';
  if (kindOf(r) === 'judged') return 'judged, not scored';
  if (r.unit === 'score') return 'expected: yes';
  const better = r.good < r.bad ? '≤' : '≥', worse = r.good < r.bad ? '≥' : '≤';
  return `pass ${better} ${fmt(r, r.good)}, fail ${worse} ${fmt(r, r.bad)}`;
};
const LABEL: Record<Status, string> = { pass: 'PASS', warn: 'WARN', fail: 'FAIL', info: 'INFO', 'n/a': 'N/A', error: 'ERROR', skipped: 'SKIP', unstable: 'UNSTABLE' };
const JUDGED_LABEL: Partial<Record<Status, string>> = { pass: 'JUDGED YES', fail: 'JUDGED NO', 'n/a': 'CANNOT TELL', unstable: 'UNSTABLE' };

export { RULES, PLANNED, HEURISTICS, CATALOG_VERSION } from './catalog';
export { FIXES } from './fixes';
export { LENSES, applyLens, lensMarkdown } from './lenses';
export type { Rule, HeuristicId } from './catalog';
export type { Measurement } from './measure';

export function toMarkdown(rep: Report): string {
  const out = [`# UX heuristics: ${rep.title || rep.url}`, '', `${rep.url}  `, `Measured ${rep.at.slice(0, 16).replace('T', ' ')} UTC at ${rep.viewports.map((v) => `${v.at} ${v.width}×${v.height}`).join(' and ')}. Catalogue ${rep.catalog}${rep.axeVersion ? `, axe-core ${rep.axeVersion}` : ''}.`, ''];
  for (const n of rep.notes) out.push(`> ${n}`, '');
  const rated = rep.heuristics.some((h) => h.judgedRating);
  out.push(`| Heuristic | Score | Coverage | Failing | Judged |${rated ? ' Judged rating (0-4) |' : ''}`, `|---|---|---|---|---|${rated ? '---|' : ''}`);
  for (const h of rep.heuristics) {
    const fails = h.rules.filter((r) => r.status === 'fail').length;
    const j = h.rules.filter((r) => kindOf(r.rule) === 'judged' && r.status !== 'skipped');
    const jt = j.length ? [['yes', 'pass'], ['no', 'fail'], ['unstable', 'unstable'], ['cannot tell', 'n/a']].map(([w, st]) => [w, j.filter((r) => r.status === st).length] as const).filter(([, c]) => c).map(([w, c]) => `${c} ${w}`).join(', ') : '';
    out.push(`| ${h.id} ${h.name} | ${h.score === null ? (h.coverage > 0 ? 'nothing to assess on this page' : 'not measured') : `${h.score}${h.lowCoverage ? ' (low coverage)' : ''}`} | ${Math.round(h.coverage * 100)}% | ${fails || ''} | ${jt} |${rated ? ` ${h.judgedRating ? `${h.judgedRating.median}${h.judgedRating.stable ? '' : ' (unstable)'}` : ''} |` : ''}`);
  }
  out.push('', `Scores come from measured rules only. Judged answers come from a language model run several times on the same evidence; agreement below 80% is reported as unstable.${rated ? ' Judged ratings are the median of the runs on a 0-4 scale (4 = no problems seen); unstable when two runs are more than one point apart. They are opinions on the same evidence, not measurements.' : ''}`, 'Coverage is the share of the signals defined for a heuristic that this version assessed. A rule that does not apply to the page (no forms, for example) counts as assessed but adds nothing to the score.', '');
  for (const h of rep.heuristics) {
    out.push(`## ${h.id} ${h.name}${h.score === null ? '' : `: ${h.score}`}`, '');
    if (h.judgedRating) out.push(`- **JUDGED RATING** ${h.judgedRating.median} of 4${h.judgedRating.stable ? '' : ', unstable'} (runs: ${h.judgedRating.runs.join(', ')}). ${h.judgedRating.reason}`, '');
    const order: Status[] = ['fail', 'warn', 'error', 'unstable', 'pass', 'info', 'n/a', 'skipped'];
    for (const r of [...h.rules].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))) {
      const judgedRule = kindOf(r.rule) === 'judged';
      const label = (judgedRule && JUDGED_LABEL[r.status]) || LABEL[r.status];
      const shown = judgedRule ? (r.agreement !== undefined ? `: ${Math.round(r.agreement * 100)}% of runs agree` : '') : r.value !== undefined ? `: ${fmt(r.rule, r.value)}` : '';
      out.push(`- **${label}** ${r.rule.title}${shown} (${target(r.rule)})${r.n && !judgedRule ? `, over ${r.n}` : ''}  `);
      if (judgedRule && r.rule.question) out.push(`  Question: ${r.rule.question}`);
      out.push(`  ${r.rule.measures} *${r.rule.source}* [${r.rule.basis}, \`${r.rule.id}\`]`);
      if (r.error) out.push(`  - could not measure: ${r.error}`);
      if (r.status !== 'pass' && r.status !== 'n/a') for (const e of r.evidence) out.push(`  - ${e}`);
      if ((r.status === 'fail' || r.status === 'warn') && FIXES[r.rule.id]) out.push(`  - Fix: ${FIXES[r.rule.id]}`);
    }
    if (h.planned.length) out.push(`- **Not assessed in this version:** ${h.planned.map((p) => `${p.title} (${p.via})`).join('; ')}`);
    out.push('');
  }
  if (rep.axe.length) {
    out.push(`## Accessibility violations found by axe-core${rep.axeVersion ? ` ${rep.axeVersion}` : ''}`, '', 'WCAG 2.2 A and AA rules. Listed for completeness; only contrast, target size, zoom and page language feed the heuristic scores.', '');
    for (const a of rep.axe) out.push(`- ${a.impact || 'unknown'} · ${a.help} (\`${a.id}\`, ${a.at}, ${a.nodes} element${a.nodes === 1 ? '' : 's'}): ${a.where.join(' · ')}`);
    out.push('');
  }
  return out.join('\n');
}
