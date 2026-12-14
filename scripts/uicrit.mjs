// Agreement between UICrit raters (Duan et al., UIST 2024; CC BY 4.0): holistic ratings and located critiques.
//   node scripts/uicrit.mjs [path/to/uicrit_public.csv]     (default .internal/uicrit/uicrit_public.csv)
// Writes .internal/uicrit/results.json and prints a Markdown summary. No dependencies beyond scripts/stats.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { krippendorffAlpha, bootstrap } from './stats.mjs';
import { icc } from './retest.mjs';

const FILE = process.argv[2] ?? '.internal/uicrit/uicrit_public.csv';
const COLS = [['aesthetics_rating', 10], ['learnability', 5], ['efficency', 5], ['usability_rating', 10], ['design_quality_rating', 10]];
const REPS = 1000, IOU = 0.5, SHUFFLES = 200;

// ---------- parsing ----------
function csv(text) {
  const rows = []; let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
/** A Python list literal of strings, as the CSV stores comments and their sources. */
function pyList(s) {
  const out = []; let i = s.indexOf('[') + 1;
  while (i < s.length) {
    const c = s[i];
    if (c === "'" || c === '"') {
      let v = ''; i++;
      while (i < s.length && s[i] !== c) {
        if (s[i] === '\\') { const n = s[i + 1]; v += n === 'n' ? '\n' : n === 't' ? '\t' : n; i += 2; } else v += s[i++];
      }
      out.push(v); i++;
    } else if (c === ']') break; else i++;
  }
  return out;
}
const box = (comment) => { const m = comment.match(/Bounding Box:\s*\[([^\]]+)\]/); if (!m) return null; const b = m[1].split(',').map(Number); return b.length === 4 && b.every(Number.isFinite) ? b : null; };
const iou = (a, b) => {
  const w = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])), h = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  const i = w * h, u = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i;
  return u > 0 ? i / u : 0;
};

// Deterministic shuffle, so the order test is reproducible.
let seed = 7;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const quant = (xs, p) => { const s = xs.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

// ---------- analysis ----------
const rows = csv(readFileSync(FILE, 'utf8'));
const screens = new Map();
for (const r of rows) { const l = screens.get(r.rico_id) ?? []; l.push(r); screens.set(r.rico_id, l); }
const all = [...screens.values()];
const three = all.filter((s) => s.length === 3);
const out = { file: FILE, rows: rows.length, screens: all.length, ratersPerScreen: {}, ratings: {}, boxes: {} };
for (const s of all) out.ratersPerScreen[s.length] = (out.ratersPerScreen[s.length] ?? 0) + 1;

const num = (r, c) => (r[c] === '' ? null : Number(r[c]));
for (const [c, max] of COLS) {
  const unitsAll = all.map((s) => s.map((r) => num(r, c)));
  const units3 = three.map((s) => s.map((r) => num(r, c)));
  const dist = {}; for (const r of rows) { const v = num(r, c); if (v !== null) dist[v] = (dist[v] ?? 0) + 1; }
  const vals = rows.map((r) => num(r, c)).filter((v) => v !== null);
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const sd = Math.sqrt(vals.reduce((t, v) => t + (v - mean) ** 2, 0) / (vals.length - 1));
  const mode = Object.entries(dist).sort((a, b) => b[1] - a[1])[0];
  const aI = krippendorffAlpha(unitsAll, 'interval').alpha, aO = krippendorffAlpha(unitsAll, 'ordinal').alpha;
  const aI3 = krippendorffAlpha(units3, 'interval').alpha;
  const m3 = units3.filter((u) => u.every((v) => v !== null));
  const I = icc(m3);
  const ciAI = bootstrap(unitsAll.length, (idx) => krippendorffAlpha(idx.map((i) => unitsAll[i]), 'interval').alpha, { reps: REPS });
  const ciAO = bootstrap(unitsAll.length, (idx) => krippendorffAlpha(idx.map((i) => unitsAll[i]), 'ordinal').alpha, { reps: REPS });
  const ciI11 = bootstrap(m3.length, (idx) => icc(idx.map((i) => m3[i])).icc11, { reps: REPS });
  const ciI1k = bootstrap(m3.length, (idx) => icc(idx.map((i) => m3[i])).icc1k, { reps: REPS });
  // Order: rater identity is not given, so the row order inside a screen must not matter. Alpha and the one-way ICCs
  // are invariant by construction; ICC(2,1) treats columns as raters and so moves with the order, shown for contrast.
  const shuffled = Array.from({ length: SHUFFLES }, () => { const u = m3.map(shuffle); return { a: krippendorffAlpha(u, 'interval').alpha, i11: icc(u).icc11, i21: icc(u).icc21 }; });
  const range = (k) => [Math.min(...shuffled.map((x) => x[k])), Math.max(...shuffled.map((x) => x[k]))];
  // Share of screens where all raters gave the same value, and where they spread over 3+ points.
  const sameAll = m3.filter((u) => new Set(u).size === 1).length / m3.length;
  const spread3 = m3.filter((u) => Math.max(...u) - Math.min(...u) >= 3).length / m3.length;
  out.ratings[c] = { scale: `1-${max}`, n: vals.length, missing: rows.length - vals.length, mean, sd, mode: Number(mode[0]), modeShare: mode[1] / vals.length, dist,
    alphaInterval: aI, alphaIntervalCI: [ciAI[0], ciAI[1]], alphaOrdinal: aO, alphaOrdinalCI: [ciAO[0], ciAO[1]], alphaInterval3only: aI3,
    icc11: I.icc11, icc11CI: [ciI11[0], ciI11[1]], icc1k: I.icc1k, icc1kCI: [ciI1k[0], ciI1k[1]], iccScreens: m3.length,
    shuffle: { alpha: range('a'), icc11: range('i11'), icc21: range('i21') }, allSame: sameAll, spreadAtLeast3: spread3 };
}

// Located critiques: only comments a human wrote alone ("human"); "both" and "llm" are left out.
const raterBoxes = (r) => { const c = pyList(r.comments), s = pyList(r.comments_source); return c.map((x, i) => (s[i] === 'human' ? box(x) : null)).filter(Boolean); };
const per = all.map((s) => s.map(raterBoxes));
const areas = per.flat(2).map((b) => (b[2] - b[0]) * (b[3] - b[1]));
/** Share of A's boxes that have a box of B with IoU above the bar. */
const matchRate = (A, B) => (A.length ? A.filter((a) => B.some((b) => iou(a, b) > IOU)).length / A.length : null);
function pairRates(pick) {
  const rates = [];
  for (let si = 0; si < per.length; si++) {
    const s = per[si];
    for (let i = 0; i < s.length; i++) for (let j = 0; j < s.length; j++) if (i !== j) { const r = matchRate(s[i], pick(si, j)); if (r !== null) rates.push(r); }
  }
  return rates;
}
const same = pairRates((si, j) => per[si][j]);
// Chance: the same rater's boxes against a rater of a different, randomly drawn screen.
seed = 11;
const chance = pairRates((si, j) => { let o = si; while (o === si) o = Math.floor(rand() * per.length); const s = per[o]; return s[j % s.length]; });
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const fullScreen = areas.filter((a) => a > 0.5).length / areas.length;
// Matching with large boxes removed, because a box covering most of the screen overlaps any other large box.
const perSmall = per.map((s) => s.map((bs) => bs.filter((b) => (b[2] - b[0]) * (b[3] - b[1]) <= 0.5)));
const sameSmall = []; const chanceSmall = [];
seed = 13;
for (let si = 0; si < perSmall.length; si++) {
  const s = perSmall[si];
  for (let i = 0; i < s.length; i++) for (let j = 0; j < s.length; j++) if (i !== j) {
    const r = matchRate(s[i], s[j]); if (r !== null) sameSmall.push(r);
    let o = si; while (o === si) o = Math.floor(rand() * perSmall.length);
    const rc = matchRate(s[i], perSmall[o][j % perSmall[o].length]); if (rc !== null) chanceSmall.push(rc);
  }
}
// Screen-level: is any one of rater A's boxes matched by rater B (did they point at a common spot at all)?
const anyCommon = []; for (const s of per) for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) if (s[i].length && s[j].length) anyCommon.push(s[i].some((a) => s[j].some((b) => iou(a, b) > IOU)) ? 1 : 0);
const ciSame = bootstrap(same.length, (idx) => mean(idx.map((i) => same[i])), { reps: REPS });
out.boxes = { humanBoxes: areas.length, perRater: { mean: areas.length / rows.length }, medianArea: quant(areas, 0.5), shareOverHalfScreen: fullScreen,
  pairs: same.length, matchRate: mean(same), matchRateCI: [ciSame[0], ciSame[1]], chanceMatchRate: mean(chance),
  small: { pairs: sameSmall.length, matchRate: mean(sameSmall), chanceMatchRate: mean(chanceSmall) },
  raterPairsWithACommonBox: mean(anyCommon), raterPairsCompared: anyCommon.length };


// Named problems: does a rater name the same kind of problem as the other raters of a screen? Each human comment is
// put in categories by keywords of its "expected standard" sentence (a crude, documented coder); per category and
// screen, each rater counts 1 if they wrote at least one comment in it. Alpha (nominal) over 3-rater screens.
const CATEGORIES = {
  hierarchy: /important information|visually dominant|visual prominence|hierarch|importance of content/,
  legibility: /easy to read|easy to understand|typograph|font size|text size|too small|readab|legib/,
  contrast: /contrast|complement|background colou?r/,
  alignment: /connection to another element|arbitrar|align|well organi[sz]ed|grid/,
  consistency: /similar treatment|similar positions|consistent|consistency/,
  clutter: /few elements|minimum elements|space utili[sz]ation|blank space|clutter|breathing|white ?space|comfortable amount of space/,
  navigation: /back (button|icon|arrow)|next button|search bar|home page|ellipsis|three-dot|hamburger|navigation/,
  affordance: /clickable|tappable|affordance|looks? like a button/,
  brief: /design brief|clear message/,
};
// Whole comment, or only its "expected standard" sentence (before "In the current"): the fix text often names other
// topics in passing, so the narrower reading is more precise and the wider one finds more.
const standardOf = (text) => text.split(/In the current/i)[0];
const categoriesOf = (text, narrow = false) => { const t = (narrow ? standardOf(text) : text).toLowerCase(); return Object.keys(CATEGORIES).filter((k) => CATEGORIES[k].test(t)); };
const humanComments = (r) => { const c = pyList(r.comments), s = pyList(r.comments_source); return c.filter((_, i) => s[i] === 'human'); };
const catSets = (narrow) => three.map((sc) => sc.map((r) => { const set = new Set(); for (const c of humanComments(r)) for (const k of categoriesOf(c, narrow)) set.add(k); return set; }));
const cat3 = catSets(false), cat3n = catSets(true);
const allHuman = rows.flatMap(humanComments);
out.named = { comments: allHuman.length, uncategorised: allHuman.filter((c) => !categoriesOf(c).length).length, uncategorisedNarrow: allHuman.filter((c) => !categoriesOf(c, true).length).length,
  humanTaggedStartingWithLLM: allHuman.filter((c) => /^\s*(Comment \d+\s*)?LLM\b/.test(c)).length, categories: {} };
for (const k of Object.keys(CATEGORIES)) {
  const units = cat3.map((sc) => sc.map((set) => (set.has(k) ? 1 : 0)));
  const prevalence = units.flat().reduce((a, b) => a + b, 0) / units.flat().length;
  const a = krippendorffAlpha(units, 'nominal').alpha;
  const ci = bootstrap(units.length, (idx) => krippendorffAlpha(idx.map((i) => units[i]), 'nominal').alpha, { reps: REPS });
  const unitsN = cat3n.map((sc) => sc.map((set) => (set.has(k) ? 1 : 0)));
  out.named.categories[k] = { prevalence, alpha: a, ci: [ci[0], ci[1]], narrowPrevalence: unitsN.flat().reduce((x, y) => x + y, 0) / unitsN.flat().length, narrowAlpha: krippendorffAlpha(unitsN, 'nominal').alpha };
}
const counts = three.map((sc) => sc.map((r) => humanComments(r).length));
out.named.countAlphaInterval = krippendorffAlpha(counts, 'interval').alpha;

// Whose judgement is a rating? A rater's rating against the number of problems that same rater wrote, and against
// the other raters' mean rating of the same screen.
const { spearman } = await import('./stats.mjs');
out.raterSpecific = {};
for (const c of ['usability_rating', 'design_quality_rating', 'aesthetics_rating']) {
  const own = [], ownN = [], othersMean = [], othersN = [];
  for (const sc of three) for (let i = 0; i < 3; i++) {
    const v = num(sc[i], c); if (v === null) continue;
    const others = sc.filter((_, j) => j !== i).map((r) => num(r, c)).filter((x) => x !== null);
    own.push(v); ownN.push(humanComments(sc[i]).length);
    othersMean.push(others.reduce((a, b) => a + b, 0) / others.length);
    othersN.push(sc.filter((_, j) => j !== i).reduce((t, r) => t + humanComments(r).length, 0) / 2);
  }
  out.raterSpecific[c] = { n: own.length, ownRatingVsOwnCount: spearman(own, ownN), othersRatingVsOwnCount: spearman(othersMean, ownN), ownRatingVsOthersCount: spearman(own, othersN), ownRatingVsOthersRating: spearman(own, othersMean) };
}


// Two kinds of rater row. On 969 screens exactly one row has every human comment starting with "LLM"; 2,283 such
// comments, the number of human critiques the paper reports for its first, one-rater release. Read as: that row is
// the original rater, the other two were added later. Agreement within and across the two groups.
const isOriginal = (r) => { const h = humanComments(r); return h.length > 0 && h.every((c) => /^\s*(Comment \d+\s*)?LLM\b/.test(c)); };
const grouped = three.filter((sc) => sc.filter(isOriginal).length === 1).map((sc) => { const o = sc.find(isOriginal); return [o, ...sc.filter((r) => r !== o)]; });
out.groups = { screens: grouped.length, rowsMarkedOriginal: rows.filter(isOriginal).length, ratings: {} };
for (const [c] of COLS) {
  const oa = [], aa = [];
  for (const [o, a, b] of grouped) { oa.push([num(o, c), num(a, c)], [num(o, c), num(b, c)]); aa.push([num(a, c), num(b, c)]); }
  const fit = (p) => { p = p.filter(([x, y]) => x !== null && y !== null); const ci = bootstrap(p.length, (idx) => krippendorffAlpha(idx.map((i) => p[i]), 'interval').alpha, { reps: REPS }); return { alpha: krippendorffAlpha(p, 'interval').alpha, ci: [ci[0], ci[1]], pairs: p.length }; };
  const mo = grouped.map(([o]) => num(o, c)).filter((x) => x !== null), ma = grouped.flatMap(([, a, b]) => [num(a, c), num(b, c)]).filter((x) => x !== null);
  const m = (xs) => xs.reduce((p, q) => p + q, 0) / xs.length;
  out.groups.ratings[c] = { originalAdded: fit(oa), addedAdded: fit(aa), meanOriginal: m(mo), meanAdded: m(ma) };
}

writeFileSync('.internal/uicrit/results.json', JSON.stringify(out, null, 1));
const f = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '–' : x.toFixed(d));
console.log([
  `${out.rows} rows, ${out.screens} screens; raters per screen: ${Object.entries(out.ratersPerScreen).map(([k, v]) => `${k}: ${v}`).join(', ')}`, '',
  '| Column | Mean (SD) | Mode share | alpha interval (95% CI) | alpha ordinal (95% CI) | alpha interval, 3-rater screens | ICC(1,1) (95% CI) | ICC(1,k=3) (95% CI) | all raters equal | spread >= 3 |', '|---|---|---|---|---|---|---|---|---|---|',
  ...Object.entries(out.ratings).map(([c, x]) => `| ${c} (${x.scale}) | ${f(x.mean)} (${f(x.sd)}) | ${x.mode}: ${f(x.modeShare * 100, 0)}% | ${f(x.alphaInterval, 3)} (${f(x.alphaIntervalCI[0], 3)} to ${f(x.alphaIntervalCI[1], 3)}) | ${f(x.alphaOrdinal, 3)} (${f(x.alphaOrdinalCI[0], 3)} to ${f(x.alphaOrdinalCI[1], 3)}) | ${f(x.alphaInterval3only, 3)} | ${f(x.icc11, 3)} (${f(x.icc11CI[0], 3)} to ${f(x.icc11CI[1], 3)}) | ${f(x.icc1k, 3)} (${f(x.icc1kCI[0], 3)} to ${f(x.icc1kCI[1], 3)}) | ${f(x.allSame * 100, 0)}% | ${f(x.spreadAtLeast3 * 100, 0)}% |`), '',
  `Row order shuffled within screens ${SHUFFLES} times (3-rater screens):`,
  ...Object.entries(out.ratings).map(([c, x]) => `- ${c}: alpha ${f(x.shuffle.alpha[0], 4)} to ${f(x.shuffle.alpha[1], 4)}; ICC(1,1) ${f(x.shuffle.icc11[0], 4)} to ${f(x.shuffle.icc11[1], 4)}; ICC(2,1) ${f(x.shuffle.icc21[0], 4)} to ${f(x.shuffle.icc21[1], 4)}`), '',
  `Human-only boxes: ${out.boxes.humanBoxes}; median area ${f(out.boxes.medianArea * 100, 1)}% of the screen; ${f(out.boxes.shareOverHalfScreen * 100, 1)}% cover more than half.`,
  `Directed rater pairs: ${out.boxes.pairs}. Share of a rater's boxes matched (IoU > ${IOU}) by another rater of the same screen: ${f(out.boxes.matchRate, 3)} (95% CI ${f(out.boxes.matchRateCI[0], 3)} to ${f(out.boxes.matchRateCI[1], 3)}); against a rater of a random other screen: ${f(out.boxes.chanceMatchRate, 3)}.`,
  `Boxes up to half the screen only: ${f(out.boxes.small.matchRate, 3)} same screen vs ${f(out.boxes.small.chanceMatchRate, 3)} chance (${out.boxes.small.pairs} pairs).`,
  `Rater pairs sharing at least one matched box: ${f(out.boxes.raterPairsWithACommonBox * 100, 1)}% of ${out.boxes.raterPairsCompared}.`, '',
  `Named problems: ${out.named.comments} human comments, ${out.named.uncategorised} in no category. Alpha (nominal) on whether each rater named the category on a 3-rater screen:`, '',
  `Comments tagged human whose text starts with "LLM": ${out.named.humanTaggedStartingWithLLM}. Uncategorised with the standard sentence only: ${out.named.uncategorisedNarrow}.`, '',
  '| Category | Share naming it (whole comment) | alpha (95% CI) | Share (standard sentence only) | alpha |', '|---|---|---|---|---|',
  ...Object.entries(out.named.categories).map(([k, x]) => `| ${k} | ${f(x.prevalence * 100, 1)}% | ${f(x.alpha, 3)} (${f(x.ci[0], 3)} to ${f(x.ci[1], 3)}) | ${f(x.narrowPrevalence * 100, 1)}% | ${f(x.narrowAlpha, 3)} |`), '',
  `Number of human comments per rater, alpha interval: ${f(out.named.countAlphaInterval, 3)}`, '',
  `Rater groups: ${out.groups.rowsMarkedOriginal} rows read as the original rater; ${out.groups.screens} 3-rater screens with exactly one.`, '',
  '| Rating | alpha original-added (95% CI) | alpha added-added (95% CI) | Mean original | Mean added |', '|---|---|---|---|---|',
  ...Object.entries(out.groups.ratings).map(([c, x]) => `| ${c} | ${f(x.originalAdded.alpha, 3)} (${f(x.originalAdded.ci[0], 3)} to ${f(x.originalAdded.ci[1], 3)}) | ${f(x.addedAdded.alpha, 3)} (${f(x.addedAdded.ci[0], 3)} to ${f(x.addedAdded.ci[1], 3)}) | ${f(x.meanOriginal, 2)} | ${f(x.meanAdded, 2)} |`), '',
  '| Rating | Own rating vs own comment count | Others\' rating vs own count | Own rating vs others\' count | Own vs others\' rating |', '|---|---|---|---|---|',
  ...Object.entries(out.raterSpecific).map(([c, x]) => `| ${c} | ${f(x.ownRatingVsOwnCount, 3)} | ${f(x.othersRatingVsOwnCount, 3)} | ${f(x.ownRatingVsOthersCount, 3)} | ${f(x.ownRatingVsOthersRating, 3)} |`),
].join('\n'));
