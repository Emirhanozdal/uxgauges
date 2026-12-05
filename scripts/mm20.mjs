// Replication on Miniukovich and Marchese (CHI 2020; CC0; https://doi.org/10.7910/DVN/XEYNYW): the pixel metrics on 1,506
// webpage screenshots against crowd ratings of visual complexity and aesthetics.
// Data: validation/public/mm20/{complexity,aesthetics}.txt and the screenshots unzipped into validation/public/mm20/stimuli/.
// Usage: node scripts/mm20.mjs [--limit N] [--workers N]   Writes validation/mm20-metrics.json and docs/replication-mm20.md.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spearman, bootstrap, spearmanBrown } from './stats.mjs';

const DIR = 'validation/public/mm20';

if (!isMainThread) {
  const { analyzePng } = await import('../dist/index.mjs');
  for (const file of workerData.files) {
    try {
      const png = readFileSync(file);
      const w = png.readUInt32BE(16);
      const m = analyzePng(png, w);
      parentPort.postMessage({ file, ok: true, m, bytes: png.length, w, h: png.readUInt32BE(20) });
    } catch (e) { parentPort.postMessage({ file, ok: false, error: String(e.message ?? e) }); }
  }
  process.exit(0);
}

/** Rows are screenshots, columns raters; NA where a rater did not see the page. */
function ratings(file) {
  const [head, ...rows] = readFileSync(file, 'utf8').trim().split('\n').map((l) => l.split('\t'));
  const out = new Map();
  for (const r of rows) out.set(r[0], r.slice(1).map((v) => (v === 'NA' ? null : Number(v))).filter((v) => v !== null));
  return { raters: head.length - 1, out };
}
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Split-half reliability of the mean rating, Spearman-Brown corrected, averaged over random splits. */
function reliability(map, splits = 50) {
  let s = 11; const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const rs = [];
  for (let k = 0; k < splits; k++) {
    const a = [], b = [];
    for (const v of map.values()) {
      if (v.length < 4) continue;
      const sh = [...v].sort(() => rnd() - 0.5), h = Math.floor(sh.length / 2);
      a.push(mean(sh.slice(0, h))); b.push(mean(sh.slice(h)));
    }
    rs.push(spearman(a, b));
  }
  return spearmanBrown(mean(rs), 2);
}

/** Ordinary least squares R² of y on the columns of X (with an intercept). */
function r2(X, y) {
  const n = y.length, k = X[0].length + 1;
  const A = Array.from({ length: k }, () => new Array(k).fill(0)), b = new Array(k).fill(0);
  for (let i = 0; i < n; i++) { const row = [1, ...X[i]]; for (let p = 0; p < k; p++) { b[p] += row[p] * y[i]; for (let q = 0; q < k; q++) A[p][q] += row[p] * row[q]; } }
  for (let p = 0; p < k; p++) { let m = p; for (let r = p + 1; r < k; r++) if (Math.abs(A[r][p]) > Math.abs(A[m][p])) m = r; [A[p], A[m]] = [A[m], A[p]]; [b[p], b[m]] = [b[m], b[p]]; for (let r = p + 1; r < k; r++) { const f = A[r][p] / A[p][p]; for (let q = p; q < k; q++) A[r][q] -= f * A[p][q]; b[r] -= f * b[p]; } }
  const beta = new Array(k).fill(0);
  for (let p = k - 1; p >= 0; p--) { let t = b[p]; for (let q = p + 1; q < k; q++) t -= A[p][q] * beta[q]; beta[p] = t / A[p][p]; }
  const my = mean(y); let ss = 0, sr = 0;
  for (let i = 0; i < n; i++) { const yh = [1, ...X[i]].reduce((t, v, j) => t + v * beta[j], 0); ss += (y[i] - my) ** 2; sr += (y[i] - yh) ** 2; }
  return 1 - sr / ss;
}

const arg = (f, d) => { const i = process.argv.indexOf(f); return i >= 0 ? Number(process.argv[i + 1]) : d; };
const complexity = ratings(join(DIR, 'complexity.txt')), aesthetics = ratings(join(DIR, 'aesthetics.txt'));
const stimDir = join(DIR, 'stimuli');
const find = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? find(p) : /\.png$/i.test(f) ? [p] : []; });
if (!existsSync(stimDir)) { console.error(`Unzip stimuli.zip into ${stimDir} first.`); process.exit(1); }
const files = find(stimDir).filter((f) => complexity.out.has(f.split('/').pop())).slice(0, arg('--limit', Infinity));
const cache = existsSync('validation/mm20-metrics.json') ? JSON.parse(readFileSync('validation/mm20-metrics.json', 'utf8')) : {};
const todo = files.filter((f) => !cache[f.split('/').pop()]);
const workers = Math.min(arg('--workers', Math.max(1, cpus().length - 2)), todo.length || 1);
let done = 0;
await Promise.all(Array.from({ length: workers }, (_, w) => new Promise((resolve) => {
  const part = todo.filter((_, i) => i % workers === w);
  if (!part.length) return resolve();
  const wk = new Worker(fileURLToPath(import.meta.url), { workerData: { files: part } });
  wk.on('message', (msg) => { if (msg.ok) cache[msg.file.split('/').pop()] = { ...msg.m, bytes: msg.bytes, w: msg.w, h: msg.h }; else console.error(`\n${msg.file}: ${msg.error}`); done++; process.stderr.write(`\r${done}/${todo.length}`); });
  wk.on('exit', resolve);
})));
writeFileSync('validation/mm20-metrics.json', JSON.stringify(cache));

const ids = files.map((f) => f.split('/').pop()).filter((id) => cache[id] && (complexity.out.get(id)?.length ?? 0) > 0 && (aesthetics.out.get(id)?.length ?? 0) > 0);
const C = ids.map((id) => mean(complexity.out.get(id))), A = ids.map((id) => mean(aesthetics.out.get(id)));
const metric = { 'contour density (m4)': (m) => m.contour_density, 'feature congestion (m8)': (m) => m.feature_congestion, 'subband entropy (m7)': (m) => m.subband_entropy, colourfulness: (m) => m.colourfulness, 'PNG bytes per pixel (baseline)': (m) => m.bytes / (m.w * m.h) };
const col = (f) => ids.map((id) => f(cache[id]));
const relC = reliability(complexity.out), relA = reliability(aesthetics.out);
const rho = (x, y) => { const r = spearman(x, y); const ci = bootstrap(x.length, (idx) => spearman(idx.map((i) => x[i]), idx.map((i) => y[i])), { reps: 1000 }); return { r, ci }; };
const setOf = (id) => /^(IJHCS_12|CHI_13|AVI_14|CHI_15|ICWE_19|CHI_20)/.exec(id)?.[1] ?? 'other';
const sets = [...new Set(ids.map(setOf))];
const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : '–');
const lines = ['# Replication: pixel metrics against perceived complexity and aesthetics', '',
  `Data: Miniukovich and Marchese (CHI 2020), 1,506 webpage screenshots rated for visual complexity and aesthetics on 1-7 scales by crowd raters (CC0, https://doi.org/10.7910/DVN/XEYNYW). ${ids.length} screenshots measured here, each at the size it was rated. Run ${new Date().toISOString().slice(0, 10)}.`, '',
  `Reliability of the mean rating (split-half, Spearman-Brown): complexity ${f2(relC)}, aesthetics ${f2(relA)}. The highest correlation any measure could reach with these means is about ${f2(Math.sqrt(relC))} and ${f2(Math.sqrt(relA))}.`, '',
  '| Measure | Spearman with complexity (95% CI) | Spearman with aesthetics (95% CI) |', '|---|---|---|',
  ...Object.entries(metric).map(([name, f]) => { const x = col(f); const c = rho(x, C), a = rho(x, A); return `| ${name} | ${f2(c.r)} (${f2(c.ci[0])} to ${f2(c.ci[1])}) | ${f2(a.r)} (${f2(a.ci[0])} to ${f2(a.ci[1])}) |`; }), '',
  `Linear models of mean complexity: R² ${f2(r2(ids.map((id) => [metric['PNG bytes per pixel (baseline)'](cache[id])]), C))} for the file-size baseline alone, ${f2(r2(ids.map((id) => [cache[id].contour_density, cache[id].feature_congestion, cache[id].subband_entropy, cache[id].colourfulness]), C))} for the four pixel metrics, ${f2(r2(ids.map((id) => [cache[id].contour_density, cache[id].feature_congestion, cache[id].subband_entropy, cache[id].colourfulness, metric['PNG bytes per pixel (baseline)'](cache[id])]), C))} for both.`, '',
  '## By source set', '', 'Screenshot sizes and eras differ between the sets the dataset pools; a metric that holds within each set is not riding on those differences.', '',
  '| Set | Pages | Feature congestion vs complexity | Subband entropy vs complexity | Contour density vs complexity |', '|---|---|---|---|---|',
  ...sets.map((s) => { const sub = ids.map((id, i) => [id, i]).filter(([id]) => setOf(id) === s).map(([, i]) => i); const x = (f) => sub.map((i) => f(cache[ids[i]])), y = sub.map((i) => C[i]); return `| ${s} | ${sub.length} | ${f2(spearman(x((m) => m.feature_congestion), y))} | ${f2(spearman(x((m) => m.subband_entropy), y))} | ${f2(spearman(x((m) => m.contour_density), y))} |`; }), '',
  'The file-size baseline is weaker here than in the literature because the screenshots are PNG files written by different tools in different years, so their compression is not comparable; a recompressed JPEG size would be the fairer baseline.', '',
  'Complexity is not usability: these figures say whether the clutter metrics track how complex people find a page, which is what the H8 clutter rules claim, and nothing about task success.', ''];
writeFileSync('docs/replication-mm20.md', lines.join('\n'));
console.error(`\nWrote validation/mm20-metrics.json and docs/replication-mm20.md`);
