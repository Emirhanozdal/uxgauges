// Lenses: the same measurements read through other frameworks than Nielsen's. Each principle lists the rules that bear
// on it; its score is the mean of those scored rules that applied, its coverage the share of them that were assessed.
// The mapping is ours, written from each framework's own definitions, and is a reading aid, not part of any standard.
import type { Report, RuleResult } from './report';

export interface Lens { id: string; name: string; source: string; principles: { name: string; says: string; rules: string[] }[] }

export const LENSES: Lens[] = [
  {
    id: 'iso9241-110', name: 'ISO 9241-110:2020 interaction principles', source: 'ISO 9241-110:2020, Ergonomics of human-system interaction, Part 110: Interaction principles',
    principles: [
      { name: 'Suitability for the user\'s tasks', says: 'the page supports the task without unnecessary steps or content', rules: ['h8.relevance', 'h8.fold-elements', 'h8.cta-competition', 'h6.options-visible', 'h7.search', 'h5.autocomplete', 'h7.accelerators'] },
      { name: 'Self-descriptiveness', says: 'visitors can tell where they are, what things are and what is happening', rules: ['h1.page-title', 'h1.current-location', 'h1.busy-state', 'h1.focus-visible', 'h6.icon-only', 'h6.link-purpose', 'h6.unlabelled-fields', 'h6.label-proximity', 'h5.required-marked', 'h6.breadcrumbs'] },
      { name: 'Conformity with user expectations', says: 'the page behaves as visitors expect from convention and from its other pages', rules: ['h4.logo-home', 'h4.same-name', 'h4.across-pages', 'h4.link-distinct', 'h4.headings', 'h4.conventions', 'h2.lang', 'h2.formats', 'h2.wording', 'h3.new-window'] },
      { name: 'Learnability', says: 'the page helps visitors learn to use it', rules: ['h10.help', 'h10.contextual', 'h4.button-styles', 'h4.font-sizes', 'h2.sentence-length'] },
      { name: 'Controllability', says: 'visitors start, pace, stop and leave what happens', rules: ['h3.escape', 'h3.focus-return', 'h3.dialog-close', 'h3.autoplay-sound', 'h8.motion', 'h8.overlays', 'h7.zoom', 'h7.bypass', 'h7.tab-order', 'h7.pointer-only', 'd.cookie-reject'] },
      { name: 'Use error robustness', says: 'errors are prevented, and when they happen they are easy to recover from', rules: ['h5.constraints', 'h5.input-types', 'h5.target-size', 'h5.destructive', 'h9.error-shown', 'h9.error-placed', 'h9.error-kept', 'h9.error-fix'] },
      { name: 'User engagement', says: 'the page is inviting, trustworthy and pleasant to use', rules: ['h8.contour-density', 'h8.feature-congestion', 'h8.subband-entropy', 'l.contrast', 'l.body-size', 'l.line-height', 'l.line-length', 'p.lcp', 'p.cls', 'p.blocking', 'd.preselected', 'd.confirmshaming'] },
    ],
  },
  {
    id: 'shneiderman', name: 'Shneiderman\'s eight golden rules', source: 'Shneiderman et al., Designing the User Interface, 6th edition (2016), chapter 3',
    principles: [
      { name: 'Strive for consistency', says: 'same terms, layouts and actions throughout', rules: ['h4.font-families', 'h4.font-sizes', 'h4.text-colors', 'h4.button-styles', 'h4.spacing-grid', 'h4.radii', 'h4.same-name', 'h4.across-pages', 'h4.link-distinct'] },
      { name: 'Seek universal usability', says: 'novices, experts, people with disabilities and every device are served', rules: ['l.contrast', 'l.body-size', 'h7.zoom', 'h5.target-size', 'h7.bypass', 'h7.pointer-only', 'h1.focus-visible', 'h2.lang', 'l.text-clipped', 'l.text-overlap'] },
      { name: 'Offer informative feedback', says: 'every action gets a response proportionate to it', rules: ['h1.response-time', 'h1.busy-state', 'h1.focus-visible', 'h9.error-shown', 'h1.current-location'] },
      { name: 'Design dialogs to yield closure', says: 'sequences have a clear beginning, middle and end', rules: ['h3.dialog-close', 'h3.focus-return', 'h9.error-placed'] },
      { name: 'Prevent errors', says: 'make errors hard to make', rules: ['h5.constraints', 'h5.input-types', 'h5.autocomplete', 'h5.required-marked', 'h5.target-size', 'h5.destructive'] },
      { name: 'Permit easy reversal of actions', says: 'actions can be undone or left', rules: ['h3.escape', 'h3.focus-return', 'h9.error-kept'] },
      { name: 'Keep users in control', says: 'visitors initiate, the page responds', rules: ['h3.new-window', 'h3.autoplay-sound', 'h8.motion', 'h8.overlays', 'd.cookie-reject', 'd.preselected', 'd.confirmshaming'] },
      { name: 'Reduce short-term memory load', says: 'show rather than make visitors remember', rules: ['h6.unlabelled-fields', 'h6.label-proximity', 'h6.icon-only', 'h6.nav-visible', 'h6.breadcrumbs', 'h6.options-visible', 'h8.fold-elements'] },
    ],
  },
  {
    id: 'norman', name: 'Norman\'s design principles', source: 'Norman, The Design of Everyday Things, revised edition (2013)',
    principles: [
      { name: 'Signifiers and affordances', says: 'what can be done is visible', rules: ['h4.link-distinct', 'h7.pointer-only', 'h6.icon-only', 'h6.nav-visible', 'h8.cta-competition', 'h6.link-purpose'] },
      { name: 'Feedback', says: 'actions show their result at once', rules: ['h1.response-time', 'h1.busy-state', 'h1.focus-visible', 'h9.error-shown', 'h9.error-placed'] },
      { name: 'Mapping', says: 'controls and labels sit where they act', rules: ['h6.label-proximity', 'h3.focus-return', 'h1.current-location'] },
      { name: 'Constraints', says: 'the design limits what can go wrong', rules: ['h5.constraints', 'h5.input-types', 'h5.autocomplete', 'h5.target-size'] },
      { name: 'Conceptual model and consistency', says: 'the page matches how visitors think it works', rules: ['h2.wording', 'h4.conventions', 'h4.across-pages', 'h4.same-name', 'h4.logo-home', 'h2.formats'] },
    ],
  },
  {
    // Cognitive load: written for people with cognitive and learning disabilities, and useful to anyone tired, hurried,
    // distracted or reading in a second language. The objectives are the Note's own; the rules under them are ours.
    id: 'coga', name: 'Cognitive accessibility objectives (W3C COGA)', source: 'W3C, Making Content Usable for People with Cognitive and Learning Disabilities, Working Group Note (2021), design guide objectives',
    principles: [
      { name: 'Help users understand what things are and how to use them', says: 'controls look like what they are and say what they do', rules: ['h4.link-distinct', 'h4.button-styles', 'h4.conventions', 'h6.icon-only', 'h6.link-purpose', 'h7.pointer-only', 'h4.logo-home'] },
      { name: 'Help users find what they need', says: 'navigation and search are visible and the page shows where the visitor is', rules: ['h6.nav-visible', 'h7.search', 'h1.current-location', 'h6.breadcrumbs', 'h4.headings', 'h4.across-pages', 'h7.bypass'] },
      { name: 'Use clear content', says: 'short sentences, familiar words, readable type', rules: ['h2.sentence-length', 'h2.readability', 'h2.wording', 'h2.raw-values', 'h2.formats', 'l.body-size', 'l.line-length', 'l.line-height', 'l.contrast', 'l.all-caps', 'l.justified'] },
      { name: 'Help users avoid mistakes and know how to correct them', says: 'errors are prevented, shown where they happen, and fixable without starting over', rules: ['h5.constraints', 'h5.input-types', 'h5.required-marked', 'h5.destructive', 'h9.error-shown', 'h9.error-placed', 'h9.error-kept', 'h9.error-fix', 'd.preselected'] },
      { name: 'Help users focus', says: 'nothing moves, pops up or competes for attention without reason', rules: ['h8.motion', 'h8.overlays', 'h3.autoplay-sound', 'h8.cta-competition', 'h8.feature-congestion', 'h8.text-density', 'h8.fold-elements', 'h8.relevance', 'd.urgency', 'd.confirmshaming'] },
      { name: 'Ensure processes do not rely on memory', says: 'labels stay visible, browsers can fill in what they know, choices are in view', rules: ['h6.unlabelled-fields', 'h6.label-proximity', 'h5.autocomplete', 'h6.options-visible', 'h6.choices', 'h5.form-length'] },
      { name: 'Provide help and support', says: 'help and a human contact are easy to reach, and visitors can always get back', rules: ['h10.help', 'h10.contextual', 't.contact', 'h3.escape', 'h3.dialog-close'] },
      { name: 'Support adaptation and personalization', says: 'text can be enlarged and reflowed, and the page works with assistive settings', rules: ['h7.zoom', 'l.text-clipped', 'l.text-overlap', 'h2.lang', 'h5.target-size', 'h1.focus-visible'] },
    ],
  },
  {
    id: 'agents', name: 'Agent experience', source: 'Browser agents act through the accessibility tree and the DOM (WAI-ARIA 1.2, Accessible Name Computation 1.2, WCAG 2.2 SC 1.3.5, 2.1.1, 4.1.2); site files per RFC 9309 and the llms.txt proposal. The grouping is ours',
    principles: [
      { name: 'An agent can read the page', says: 'controls have names and roles, the page has structure and a language', rules: ['a.control-names', 'a.semantic-controls', 'h6.unlabelled-fields', 'h6.icon-only', 'h6.link-purpose', 'h6.label-in-name', 'h7.bypass', 'h2.lang', 'h1.page-title'] },
      { name: 'An agent can act on it', says: 'controls work without a pointer, fields say what they want, forms explain errors', rules: ['h7.pointer-only', 'h7.tab-order', 'h5.autocomplete', 'h5.input-types', 'h5.constraints', 'h5.required-marked', 'h9.error-shown', 'h9.error-placed', 'h9.error-kept'] },
      { name: 'An agent can see what happened', says: 'state changes are exposed in the DOM, not only drawn', rules: ['h1.busy-state', 'h1.current-location', 'h1.response-time', 'h3.focus-return'] },
      { name: 'Nothing stands in the way', says: 'no layers, walls or tricks between the agent and the task', rules: ['h8.overlays', 'd.cookie-reject', 'd.preselected', 'd.confirmshaming', 'h3.new-window', 'h3.dialog-close', 'h3.escape'] },
      { name: 'The site describes itself', says: 'machine-readable entry points for agents and search', rules: ['a.structured-data', 'a.llms-txt', 'a.robots-agents'] },
    ],
  },
  {
    id: 'behaviour', name: 'Where visitors get stuck', source: 'The signals behaviour analytics reports from recorded visits after launch (dead clicks, rage clicks, scroll depth, quick backs, script errors), read here from their causes in the page before anyone visits it. The grouping is ours',
    principles: [
      { name: 'Clicks that do nothing', says: 'what looks clickable is clickable, and every control does something', rules: ['h4.false-affordance', 'a.semantic-controls', 'h1.no-response', 'h7.pointer-only'] },
      { name: 'Clicks repeated in frustration', says: 'controls react at once, show progress when slow, and are big enough to hit', rules: ['h1.response-time', 'h1.busy-state', 'h1.no-response', 'h5.target-size', 'p.blocking'] },
      { name: 'Scrolling that stops too early', says: 'the first screen does not look like the end and is not crowded or covered', rules: ['h8.false-floor', 'h8.fold-elements', 'h8.overlays', 'h8.cta-competition'] },
      { name: 'Visits that turn back at once', says: 'links say where they lead, and the page appears and holds still quickly', rules: ['h4.same-name', 'h6.link-purpose', 'h3.new-window', 'p.lcp', 'p.cls'] },
      { name: 'Pages that break', says: 'scripts run without errors and text does not clip or overlap', rules: ['p.script-errors', 'l.text-clipped', 'l.text-overlap'] },
    ],
  },
];

export interface LensResult { lens: Lens; principles: { name: string; says: string; score: number | null; coverage: number; rules: RuleResult[] }[] }

export function applyLens(report: Report, id: string): LensResult {
  const lens = LENSES.find((l) => l.id === id);
  if (!lens) throw new Error(`unknown lens ${id}; known: ${LENSES.map((l) => l.id).join(', ')}`);
  const by = new Map(report.heuristics.flatMap((h) => h.rules).map((r) => [r.rule.id, r]));
  return {
    lens,
    principles: lens.principles.map((p) => {
      const rules = p.rules.map((id) => by.get(id)).filter((r): r is RuleResult => !!r);
      const scored = rules.filter((r) => r.score !== undefined);
      const assessed = rules.filter((r) => ['pass', 'warn', 'fail', 'n/a', 'info'].includes(r.status));
      return { name: p.name, says: p.says, rules, score: scored.length ? Math.round((scored.reduce((t, r) => t + r.score!, 0) / scored.length) * 100) : null, coverage: rules.length ? assessed.length / rules.length : 0 };
    }),
  };
}

export function lensMarkdown(r: LensResult): string {
  const mark: Record<string, string> = { pass: 'pass', warn: 'warn', fail: 'FAIL', 'n/a': 'n/a', info: 'info', skipped: 'not assessed', error: 'error', unstable: 'unstable' };
  return [`## ${r.lens.name}`, '', `Source: ${r.lens.source}. The rules under each principle are this tool's reading of the framework, not part of it.`, '',
    '| Principle | Score | Coverage | Rules |', '|---|---|---|---|',
    ...r.principles.map((p) => `| ${p.name} | ${p.score ?? '–'} | ${Math.round(p.coverage * 100)}% | ${p.rules.map((x) => `${x.rule.id} ${mark[x.status] ?? x.status}`).join(', ')} |`), ''].join('\n');
}
