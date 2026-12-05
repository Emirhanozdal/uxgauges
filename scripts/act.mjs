// Runs the rules that have a W3C ACT counterpart on the ACT Rules Community test cases and compares each outcome with the
// expected one (passed, failed, inapplicable). The test case index is validation/public/act/testcases.json, from
// https://act-rules.github.io/testcases.json; pages are loaded from act-rules.github.io.
// Usage: node scripts/act.mjs [--limit N]   Writes validation/act-results.json and docs/act-report.md.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { audit, LAUNCH_ARGS } from '../dist/index.mjs';

/** Our rule, the ACT rule it implements, whether probes are needed, and how far the two rules are meant to agree. */
export const MAP = [
  { rule: 'h1.page-title', act: '2779a5', scope: 'same' },
  { rule: 'h2.lang', act: 'b5c3f8', scope: 'same' },
  { rule: 'h2.lang', act: 'bf051a', scope: 'same' },
  { rule: 'h7.zoom', act: 'b4f0c3', scope: 'same' },
  { rule: 'h7.bypass', act: 'cf77f2', scope: 'same' },
  { rule: 'l.contrast', act: 'afw4f7', scope: 'same' },
  { rule: 'h3.autoplay-sound', act: '80f0bf', scope: 'same' },
  { rule: 'h1.focus-visible', act: 'oj04fd', scope: 'same', probes: true },
  { rule: 'h7.tab-order', act: 'a1b64e', scope: 'same', probes: true, note: 'only the keyboard-trap part of the rule; standard navigation (Tab) only' },
  { rule: 'h7.tab-order', act: '80af7b', scope: 'related', probes: true, note: 'ACT also passes a trap the page explains how to leave with other keys, which a Tab probe cannot read' },
  { rule: 'h4.same-name', act: 'b20e66', scope: 'related', note: 'ours compares link destinations; ACT asks whether the purpose is equivalent' },
  { rule: 'h6.unlabelled-fields', act: 'e086e5', scope: 'stricter', note: 'ours also requires the name to be a visible label' },
  { rule: 'h6.link-purpose', act: 'aizyf1', scope: 'narrower', note: 'ours flags only generic link text such as "click here"' },
  { rule: 'h5.autocomplete', act: '73f2c2', scope: 'different', note: 'ours flags missing autocomplete on personal fields; ACT checks that present values are valid' },
  { rule: 'l.text-clipped', act: '59br37', scope: 'related', note: 'ours reads a 390px phone screen; ACT zooms text to 200%' },
];

const RANK_PERFECT = (r) => (r.unit === 'score' ? 1 : r.good < r.bad ? 0 : 1);
/** ACT judges a page failed when any element fails: so any value off the perfect one is a failure here. */
export function outcome(res) {
  if (!res || ['n/a', 'skipped'].includes(res.status)) return 'inapplicable';
  if (res.status === 'error') return 'error';
  const perfect = RANK_PERFECT(res.rule);
  return Math.abs(res.value - perfect) < 1e-9 ? 'passed' : 'failed';
}

const verdict = (expected, got) => (expected === got ? 'agree' : expected === 'inapplicable' && got === 'passed' ? 'agree' : 'disagree');

if (process.argv[1]?.endsWith('act.mjs')) {
  const index = 'validation/public/act/testcases.json';
  if (!existsSync(index)) { console.error(`Missing ${index}: download https://act-rules.github.io/testcases.json there.`); process.exit(1); }
  const cases = JSON.parse(readFileSync(index, 'utf8')).testcases;
  const limit = Number(process.argv[process.argv.indexOf('--limit') + 1]) || Infinity;
  const only = process.argv.includes('--rules') ? process.argv[process.argv.indexOf('--rules') + 1].split(',') : null;
  const prev = only && existsSync('validation/act-results.json') ? JSON.parse(readFileSync('validation/act-results.json', 'utf8')).filter((r) => !only.includes(r.rule)) : [];
  const jobs = MAP.filter((m) => !only || only.includes(m.rule)).flatMap((m) => cases.filter((c) => c.ruleId === m.act && /\.html?$/.test(c.url)).map((c) => ({ m, c }))).slice(0, limit);
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: LAUNCH_ARGS });
  const results = [...prev];
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const { m, c } = jobs[next++];
      try {
        const rep = await audit(c.url, { browser, settle: 300, probes: !!m.probes, pages: false });
        const res = rep.heuristics.flatMap((h) => h.rules).find((r) => r.rule.id === m.rule);
        const got = outcome(res);
        results.push({ rule: m.rule, act: m.act, scope: m.scope, case: c.testcaseTitle, url: c.url, expected: c.expected, got, verdict: verdict(c.expected, got), value: res?.value, evidence: res?.evidence?.slice(0, 2) });
      } catch (e) {
        results.push({ rule: m.rule, act: m.act, scope: m.scope, case: c.testcaseTitle, url: c.url, expected: c.expected, got: 'error', verdict: 'error', error: String(e.message ?? e).slice(0, 160) });
      }
      process.stderr.write(`\r${results.length - prev.length}/${jobs.length}`);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  await browser.close();
  writeFileSync('validation/act-results.json', JSON.stringify(results, null, 1));
  // Report: per mapping, agreement on passed and failed cases, and inapplicable cases we wrongly flag.
  const rows = MAP.map((m) => {
    const rs = results.filter((r) => r.rule === m.rule && r.act === m.act);
    const by = (e) => rs.filter((r) => r.expected === e);
    const ok = (xs) => xs.filter((r) => r.verdict === 'agree').length;
    return { m, total: rs.length, agree: ok(rs), passed: [ok(by('passed')), by('passed').length], failed: [ok(by('failed')), by('failed').length], inapplicable: [ok(by('inapplicable')), by('inapplicable').length], errors: rs.filter((r) => r.verdict === 'error').length, misses: rs.filter((r) => r.verdict !== 'agree') };
  });
  const name = Object.fromEntries(cases.map((c) => [c.ruleId, c.ruleName]));
  const md = ['# W3C ACT test cases', '', `Run ${new Date().toISOString().slice(0, 10)} on the ACT Rules Community test cases (https://act-rules.github.io/testcases.json), catalogue as in this commit. A case agrees when our outcome matches the expected one; on inapplicable cases, passing also agrees, since ACT only requires that nothing is flagged. Any element off the perfect value counts as a failure, as ACT judges a page by its worst element.`, '',
    '| Our rule | ACT rule | Scope | Agree | Expected passed | Expected failed | Expected inapplicable |', '|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.m.rule} | ${r.m.act} ${name[r.m.act] ?? ''} | ${r.m.scope} | ${r.agree}/${r.total} | ${r.passed[0]}/${r.passed[1]} | ${r.failed[0]}/${r.failed[1]} | ${r.inapplicable[0]}/${r.inapplicable[1]} |`), '',
    'Scope: same = the rules ask the same question; stricter, narrower, related or different = known differences, listed below.', '',
    ...rows.filter((r) => r.m.note).map((r) => `- ${r.m.rule} vs ${r.m.act}: ${r.m.note}.`), '',
    '## Disagreements', '',
    ...rows.flatMap((r) => r.misses.map((x) => `- ${x.rule} on ${x.act} "${x.case}": expected ${x.expected}, got ${x.got}${x.error ? ` (${x.error})` : ''}${x.evidence?.length ? `; ${x.evidence.join('; ').slice(0, 160)}` : ''} (${x.url})`)), ''];
  writeFileSync('docs/act-report.md', md.join('\n'));
  console.error(`\nWrote validation/act-results.json and docs/act-report.md`);
}
