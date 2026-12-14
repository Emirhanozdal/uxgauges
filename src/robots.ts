// Site files that tell agents how to treat a site: robots.txt rules for AI agents and /llms.txt. No DOM, no Node:
// used by the CLI and by browser extensions alike.
import type { Raw } from './measure';

/** AI crawler and agent user-agent tokens as their operators publish them. */
export const AGENTS = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Meta-ExternalAgent', 'Bytespider'];

/**
 * Whether robots.txt disallows `path` (path and query) for `agent`, per RFC 9309: user-agent lines in a row form one
 * group; every group naming the agent applies, combined, else every `*` group; the longest matching rule wins and allow
 * wins a tie; `*` matches any run of characters and a final `$` anchors the end; an empty Disallow allows everything.
 */
export function robotsDisallows(txt: string, agent: string, path: string): boolean {
  const groups: { agents: string[]; rules: { allow: boolean; pat: string }[] }[] = [];
  let cur: (typeof groups)[number] | null = null, lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim(); const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/); if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === 'user-agent') { if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(val.toLowerCase()); lastWasAgent = true; }
    else if (key === 'allow' || key === 'disallow') { if (cur) { if (val) cur.rules.push({ allow: key === 'allow', pat: val }); } lastWasAgent = false; }
    else if (key !== 'sitemap') lastWasAgent = false; // a Sitemap line belongs to no group and does not end one
  }
  const a = agent.toLowerCase();
  let apply = groups.filter((g) => g.agents.includes(a));
  if (!apply.length) apply = groups.filter((g) => g.agents.includes('*'));
  const re = (pat: string) => {
    const end = pat.endsWith('$'); const body = end ? pat.slice(0, -1) : pat;
    return new RegExp('^' + body.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + (end ? '$' : ''));
  };
  let best: { allow: boolean; len: number } | null = null;
  for (const r of apply.flatMap((g) => g.rules)) if (re(r.pat).test(path) && (!best || r.pat.length > best.len || (r.pat.length === best.len && r.allow))) best = { allow: r.allow, len: r.pat.length };
  return !!best && !best.allow;
}

/** Whether a fetched /llms.txt is the real thing: text, not an HTML page served for every path. */
export const isLlmsTxt = (contentType: string, text: string): boolean => !/html/i.test(contentType) && !/^\s*</.test(text) && text.trim().length > 0;

/** /llms.txt and /robots.txt of the page's origin, read with a short timeout. Not found (404 or 410) and could not be read (another status, a timeout, no permission) are told apart. */
export async function siteFiles(pageUrl: string): Promise<{ values: Record<string, Raw | null>; errors: Record<string, string> }> {
  let u: URL; try { u = new URL(pageUrl); } catch { return { values: {}, errors: {} }; }
  if (!/^https?:$/.test(u.protocol)) return { values: {}, errors: {} };
  type Got = { ok: true; type: string; text: string } | { ok: false; why: string; missing: boolean };
  const get = async (path: string): Promise<Got> => {
    try {
      const r = await fetch(u.origin + path, { signal: AbortSignal.timeout(5000), redirect: 'follow' });
      if (r.ok) return { ok: true, type: r.headers.get('content-type') ?? '', text: (await r.text()).slice(0, 500_000) };
      return { ok: false, why: `HTTP ${r.status}`, missing: r.status === 404 || r.status === 410 };
    } catch (e) { return { ok: false, why: e instanceof Error && e.name === 'TimeoutError' ? 'timed out' : 'could not be fetched', missing: false }; }
  };
  const [llms, robots] = await Promise.all([get('/llms.txt'), get('/robots.txt')]);
  const out: Record<string, Raw | null> = {}, errors: Record<string, string> = {};
  const unread = (file: string, why: string) => `${u.origin}${file} could not be read (${why}), so this is not known`;
  if (llms.ok && isLlmsTxt(llms.type, llms.text)) out['a.llms-txt'] = { value: 1, evidence: [`${u.origin}/llms.txt: ${llms.text.trim().split('\n')[0].slice(0, 80)}`] };
  else if (llms.ok || llms.missing) out['a.llms-txt'] = { value: 0, evidence: [llms.ok ? `${u.origin}/llms.txt returns a web page, not llms.txt` : `${u.origin}/llms.txt not found`] };
  else errors['a.llms-txt'] = unread('/llms.txt', llms.why);
  // A robots.txt is read by its content: some servers send it as text/html.
  if (robots.ok && !/^\s*<(!doctype|html)/i.test(robots.text)) {
    const path = (u.pathname || '/') + u.search;
    const blocked = AGENTS.filter((a) => robotsDisallows(robots.text, a, path));
    out['a.robots-agents'] = { value: blocked.length, n: AGENTS.length, evidence: [blocked.length ? `disallowed for ${path}: ${blocked.join(', ')}` : `none of ${AGENTS.length} AI agents is disallowed for ${path}`] };
  } else if (robots.ok || robots.missing) out['a.robots-agents'] = { value: 0, n: AGENTS.length, evidence: ['no robots.txt: nothing is disallowed'] };
  else errors['a.robots-agents'] = unread('/robots.txt', robots.why);
  return { values: out, errors };
}
