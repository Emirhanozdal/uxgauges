// Site files that tell agents how to treat a site: robots.txt rules for AI agents and /llms.txt. No DOM, no Node:
// used by the CLI and by browser extensions alike.
import type { Raw } from './measure';

/** AI crawler and agent user-agent tokens as their operators publish them. */
export const AGENTS = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Meta-ExternalAgent', 'Bytespider'];

/** Whether robots.txt disallows `path` for `agent` (RFC 9309: the most specific matching group, the longest matching rule, allow wins ties). */
export function robotsDisallows(txt: string, agent: string, path: string): boolean {
  const groups: { agents: string[]; rules: { allow: boolean; pat: string }[] }[] = [];
  let cur: (typeof groups)[number] | null = null, lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim(); const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/); if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === 'user-agent') { if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(val.toLowerCase()); lastWasAgent = true; }
    else if ((key === 'allow' || key === 'disallow') && cur) { if (val || key === 'allow') cur.rules.push({ allow: key === 'allow', pat: val }); lastWasAgent = false; }
    else lastWasAgent = false;
  }
  const a = agent.toLowerCase();
  const group = groups.find((g) => g.agents.includes(a)) ?? groups.find((g) => g.agents.includes('*'));
  if (!group) return false;
  const re = (pat: string) => new RegExp('^' + pat.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
  let best: { allow: boolean; len: number } | null = null;
  for (const r of group.rules) { if (!r.pat) continue; if (re(r.pat).test(path) && (!best || r.pat.length > best.len || (r.pat.length === best.len && r.allow))) best = { allow: r.allow, len: r.pat.length }; }
  return !!best && !best.allow;
}

/** Whether a fetched /llms.txt is the real thing: text, not an HTML page served for every path. */
export const isLlmsTxt = (contentType: string, text: string): boolean => !/html/i.test(contentType) && !/^\s*</.test(text) && text.trim().length > 0;

/** /llms.txt and /robots.txt of the page's origin, read with a short timeout. */
export async function siteFiles(pageUrl: string): Promise<Record<string, Raw | null>> {
  let u: URL; try { u = new URL(pageUrl); } catch { return {}; }
  if (!/^https?:$/.test(u.protocol)) return {};
  const get = async (path: string) => { try { const r = await fetch(u.origin + path, { signal: AbortSignal.timeout(5000), redirect: 'follow' }); return r.ok ? { type: r.headers.get('content-type') ?? '', text: (await r.text()).slice(0, 500_000) } : null; } catch { return null; } };
  const [llms, robots] = await Promise.all([get('/llms.txt'), get('/robots.txt')]);
  const llmsOk = !!llms && isLlmsTxt(llms.type, llms.text);
  const out: Record<string, Raw | null> = {
    'a.llms-txt': { value: llmsOk ? 1 : 0, evidence: [llmsOk ? `${u.origin}/llms.txt: ${llms!.text.trim().split('\n')[0].slice(0, 80)}` : `${u.origin}/llms.txt not found`] },
  };
  if (!robots || /html/i.test(robots.type)) out['a.robots-agents'] = { value: 0, evidence: ['no robots.txt'] };
  else {
    const blocked = AGENTS.filter((a) => robotsDisallows(robots.text, a, u.pathname || '/'));
    out['a.robots-agents'] = { value: blocked.length, n: AGENTS.length, evidence: [blocked.length ? `disallowed for ${u.pathname}: ${blocked.join(', ')}` : `none of ${AGENTS.length} AI agents is disallowed for ${u.pathname}`] };
  }
  return out;
}

