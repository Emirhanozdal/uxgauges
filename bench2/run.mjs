// Agent benchmark 2: run the tasks with and without uxgauges, as pre-registered in bench2/PREREG.md.
//   node bench2/run.mjs --pilot      first task of each kind, both conditions, one run each
//   node bench2/run.mjs --full       all 30 tasks, both conditions, three runs each
// Runs happen outside this repository (so the agent cannot see it), then each run's files are copied to bench2/runs/.
import { spawn, execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';

const MODEL = 'claude-sonnet-5-5';
const LIMIT_MS = 15 * 60 * 1000;
const WORK = process.env.BENCH2_WORK ?? join(tmpdir(), 'uxgauges-bench2');
const { tasks } = JSON.parse(readFileSync('bench2/tasks.json', 'utf8'));
const pilot = process.argv.includes('--pilot');
if (!pilot && !process.argv.includes('--full')) { console.error('Usage: node bench2/run.mjs --pilot | --full'); process.exit(1); }

// Fixed shuffled order (seed 2026); conditions alternate per task.
let seed = 2026; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const chosen = pilot ? [...new Map(tasks.map((t) => [t.kind, t])).values()].map((t) => tasks.find((x) => x.kind === t.kind)) : tasks;
const order = shuffle(chosen);
const reps = pilot ? 1 : 3;
const plan = [];
for (let r = 1; r <= reps; r++) order.forEach((t, i) => { const conds = (i + r) % 2 ? ['with', 'without'] : ['without', 'with']; for (const c of conds) plan.push({ task: t, cond: c, rep: r }); });

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
function serve(dir) {
  return new Promise((done) => {
    const s = createServer((req, res) => {
      const p = decodeURIComponent(req.url.split('?')[0]); const f = join(dir, p.endsWith('/') ? p + 'index.html' : p);
      if (!f.startsWith(dir) || !existsSync(f)) { res.statusCode = 404; res.end('not found'); return; }
      res.setHeader('content-type', TYPES[extname(f)] ?? 'application/octet-stream'); res.end(readFileSync(f));
    }).listen(0, '127.0.0.1', () => done(s));
  });
}
const sh = (cmd, args, cwd) => new Promise((done) => execFile(cmd, args, { cwd, timeout: 300000, maxBuffer: 1 << 26 }, (e, out, err) => done({ code: e ? e.code ?? 1 : 0, out: String(out), err: String(err) })));

async function one({ task, cond, rep }) {
  const id = `${task.id}-${cond}-${rep}`;
  const dir = join(WORK, id); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), '<!doctype html><title>New page</title>\n');
  const server = await serve(dir); const url = `http://127.0.0.1:${server.address().port}/`;
  if (cond === 'with') { const r = await sh('npx', ['-y', 'uxgauges@0.1.6', 'init', '--url', url, '--targets', 'claude'], dir); if (r.code) throw new Error(`init failed: ${r.err}`); }
  const args = ['-p', task.prompt, '--model', MODEL, '--output-format', 'json', '--no-session-persistence', '--setting-sources', 'project', '--strict-mcp-config', '--permission-mode', 'acceptEdits', '--disallowedTools', 'Bash',
    '--allowedTools', ['Read', 'Write', 'Edit', 'Glob', 'Grep', ...(cond === 'with' ? ['mcp__uxgauges'] : [])].join(','), ...(cond === 'with' ? ['--mcp-config', '.mcp.json'] : [])];
  const t0 = Date.now();
  const res = await new Promise((done) => {
    const p = spawn('claude', args, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
    const kill = setTimeout(() => p.kill('SIGTERM'), LIMIT_MS);
    p.on('close', (code, signal) => { clearTimeout(kill); done({ code, signal, out, err }); });
  });
  server.close();
  let json = null; try { json = JSON.parse(res.out); } catch {}
  const meta = { id, task: task.id, kind: task.kind, cond, rep, model: MODEL, ms: Date.now() - t0, timedOut: res.signal === 'SIGTERM', exit: res.code,
    cost: json?.total_cost_usd ?? null, usage: json?.usage ?? null, turns: json?.num_turns ?? null, isError: json?.is_error ?? null, result: json?.result?.slice(0, 2000) ?? null, stderr: res.err.slice(-2000) };
  writeFileSync(join(dir, 'run.json'), JSON.stringify(meta, null, 1));
  const keep = join('bench2/runs', pilot ? 'pilot' : 'full', id); rmSync(keep, { recursive: true, force: true }); mkdirSync(keep, { recursive: true });
  for (const f of ['index.html', 'styles.css', 'app.js', 'run.json']) if (existsSync(join(dir, f))) cpSync(join(dir, f), join(keep, f));
  console.log(`${id}: ${(meta.ms / 1000).toFixed(0)} s, $${meta.cost ?? '?'}${meta.timedOut ? ', timed out' : ''}${meta.isError ? ', error: ' + meta.result : ''}`);
  return meta;
}

mkdirSync(WORK, { recursive: true }); mkdirSync(join('bench2/runs', pilot ? 'pilot' : 'full'), { recursive: true });
const metas = [];
for (const p of plan) metas.push(await one(p).catch((e) => { console.log(`${p.task.id}-${p.cond}-${p.rep}: failed: ${e.message}`); return { id: `${p.task.id}-${p.cond}-${p.rep}`, failed: e.message }; }));
writeFileSync(join('bench2/runs', pilot ? 'pilot' : 'full', 'index.json'), JSON.stringify(metas, null, 1));
