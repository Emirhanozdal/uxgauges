// Model Context Protocol server over stdio (`layerbench-ux mcp`): the audit, the fast check, the fix plan and the rule
// catalogue as tools for any MCP client. One JSON-RPC message per line, as the stdio transport specifies.
import { createInterface } from 'node:readline';
import { audit } from './audit';
import { check } from './agents';
import { CATALOG_VERSION, HEURISTICS, RULES } from './catalog';
import { FIXES } from './fixes';
import { fixPlan, fixPlanMarkdown } from './plan';
import { toMarkdown } from './report';
import { applyLens, lensMarkdown, LENSES } from './lenses';

const url = { type: 'string', description: 'Address of the page, for example http://localhost:3000 or https://example.com' };
export const TOOLS = [
  { name: 'ux_audit', description: "Measure a page against Nielsen's 10 usability heuristics and legibility rules. Every finding has a measured value, a cited threshold, the elements behind it and a fix; every heuristic says how much of it was assessed. Rules are checked against W3C ACT test cases and public ratings but heuristic scores are not validated against experts: present them as a checklist with evidence. Takes 10 to 60 seconds.",
    inputSchema: { type: 'object', properties: { url, format: { type: 'string', enum: ['markdown', 'json'] }, desktop_only: { type: 'boolean' }, probes: { type: 'boolean', description: 'interaction probes (default true)' }, lens: { type: 'string', description: `also read the result through another framework: ${'iso9241-110, shneiderman, norman'}` } }, required: ['url'] } },
  { name: 'ux_check', description: 'Fast desktop measurement compared with the previous one for the same address: lists only the measured rules that got worse, with evidence and fixes. Use after each UI change.',
    inputSchema: { type: 'object', properties: { url }, required: ['url'] } },
  { name: 'ux_fix_plan', description: 'Measure a page and return the failing and warning rules as ordered tasks (standards first): value now, value to reach, elements, fix and the command to verify. Apply one task, run ux_check, keep the change if the rule improved.',
    inputSchema: { type: 'object', properties: { url, format: { type: 'string', enum: ['markdown', 'json'] } }, required: ['url'] } },
  { name: 'ux_rules', description: 'The rule catalogue: what each rule measures, its threshold and source, and its fix. Optionally for one heuristic (H1 to H10, L).',
    inputSchema: { type: 'object', properties: { heuristic: { type: 'string' } } } },
];

const web = (a: Record<string, unknown>) => {
  const raw = typeof a.url === 'string' ? a.url.trim() : '';
  if (!raw) throw new Error('url is required, for example http://localhost:3000');
  return /^https?:\/\//i.test(raw) ? raw : `${/^(localhost|127\.|\[::1\])/.test(raw) ? 'http' : 'https'}://${raw}`;
};

export async function callTool(name: string, a: Record<string, unknown>): Promise<string> {
  if (name === 'ux_audit') { const r = await audit(web(a), { mobile: a.desktop_only !== true, probes: a.probes !== false }); const lens = typeof a.lens === 'string' && a.lens ? lensMarkdown(applyLens(r, a.lens)) : ''; return a.format === 'json' ? JSON.stringify(r) : `${toMarkdown(r)}${lens ? `\n${lens}` : ''}`; }
  if (name === 'ux_check') { const r = await check({ url: web(a) }); return !r.ran ? `Not measured: ${r.why}.` : r.worse.length ? `Worse since the last check:\n${r.worse.join('\n')}${r.better.length ? `\nBetter: ${r.better.join('; ')}` : ''}` : r.why ?? `No measured rule got worse.${r.better.length ? ` Better: ${r.better.join('; ')}` : ''}`; }
  if (name === 'ux_fix_plan') { const p = fixPlan(await audit(web(a), { probes: false, pages: false })); return a.format === 'json' ? JSON.stringify(p) : fixPlanMarkdown(p); }
  if (name === 'ux_rules') {
    const h = typeof a.heuristic === 'string' ? a.heuristic.toUpperCase() : '';
    const rules = RULES.filter((r) => !h || r.heuristic === h);
    return [`Catalogue ${CATALOG_VERSION}${h ? `, ${h} ${HEURISTICS[h as keyof typeof HEURISTICS] ?? ''}` : ''}: ${rules.length} rules`, ...rules.map((r) => `- ${r.id} ${r.title} [${r.kind ?? 'scored'}, ${r.basis}${r.good !== r.bad ? `, pass ${r.good}, fail ${r.bad}` : ''}]: ${r.measures} Source: ${r.source}${FIXES[r.id] ? ` Fix: ${FIXES[r.id]}` : ''}`)].join('\n');
  }
  throw new Error(`unknown tool ${name}`);
}

export function serve(version: string): void {
  const send = (msg: unknown) => process.stdout.write(JSON.stringify(msg) + '\n');
  // Chrome and the audit must never write to stdout: that stream carries the protocol.
  console.log = (...x: unknown[]) => console.error(...x);
  let pending = 0, closed = false;
  const done = () => { if (closed && !pending) process.exit(0); };
  createInterface({ input: process.stdin }).on('close', () => { closed = true; done(); }).on('line', async (line) => {
    if (!line.trim()) return;
    let msg: { id?: number | string; method?: string; params?: Record<string, unknown> };
    try { msg = JSON.parse(line); } catch { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); return; }
    const { id, method, params = {} } = msg;
    if (id === undefined) return;
    pending++;
    try {
      if (method === 'initialize') send({ jsonrpc: '2.0', id, result: { protocolVersion: typeof params.protocolVersion === 'string' ? params.protocolVersion : '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'layerbench-ux', version } } });
      else if (method === 'ping') send({ jsonrpc: '2.0', id, result: {} });
      else if (method === 'tools/list') send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
      else if (method === 'tools/call') {
        try { send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: await callTool(String(params.name), (params.arguments ?? {}) as Record<string, unknown>) }] } }); }
        catch (e) { send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: e instanceof Error ? e.message : String(e) }], isError: true } }); }
      } else send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
    } catch (e) { send({ jsonrpc: '2.0', id, error: { code: -32603, message: e instanceof Error ? e.message : String(e) } }); }
    finally { pending--; done(); }
  });
}
