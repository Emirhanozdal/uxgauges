// Source scan: the rules that can be read from markup and styles without a browser, on HTML, JSX/TSX, Vue, Svelte, Astro
// and CSS files. A static scan sees what is written, not what renders: it finds fewer problems than a measurement and
// can be wrong where markup is built at run time. Findings name the file and line, so they can point at code.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { RULES, CATALOG_VERSION } from './catalog';
import { FIXES } from './fixes';

export interface ScanFinding { rule: string; file: string; line: number; text: string; level: 'error' | 'warning' }
export interface ScanResult { files: number; findings: ScanFinding[] }

const MARKUP = new Set(['.html', '.htm', '.jsx', '.tsx', '.vue', '.svelte', '.astro', '.mdx']);
const STYLES = new Set(['.css', '.scss', '.sass', '.less']);
const SKIP_DIRS = /^(node_modules|dist|build|out|coverage|\.git|\.next|\.nuxt|\.svelte-kit|\.output|vendor|\.turbo|\.cache)$/;

const lineOf = (src: string, i: number) => src.slice(0, i).split('\n').length;
/** Attribute value from a tag's source, for both HTML (name="x") and JSX (name={'x'} / name="x"). */
const attr = (tag: string, name: string): string | null => {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{\\s*["'\`]([^"'\`]*)["'\`]\\s*\\}|\\{([^}]*)\\})`, 'i').exec(tag);
  return m ? (m[1] ?? m[2] ?? m[3] ?? m[4] ?? '') : new RegExp(`\\s${name}(?=[\\s/>])`, 'i').test(tag) ? '' : null;
};
const tags = (src: string, name: string) => Array.from(src.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi')));

type Check = (src: string, add: (rule: string, index: number, text: string, level?: 'error' | 'warning') => void, ext: string) => void;

const markupChecks: Check[] = [
  (src, add, ext) => { // h2.lang: an HTML document without a language
    if (ext !== '.html' && ext !== '.htm') return;
    for (const m of tags(src, 'html')) if (!attr(m[0], 'lang')) add('h2.lang', m.index!, '<html> has no lang attribute', 'error');
  },
  (src, add) => { // h7.zoom: the viewport forbids zooming
    for (const m of tags(src, 'meta')) {
      if (!/name\s*=\s*["']?viewport/i.test(m[0])) continue;
      const c = attr(m[0], 'content') ?? '';
      const max = /maximum-scale\s*=\s*([\d.]+)/i.exec(c);
      if (/user-scalable\s*=\s*(no|0)/i.test(c) || (max && Number(max[1]) < 2)) add('h7.zoom', m.index!, `viewport "${c}" stops zooming`, 'error');
    }
  },
  (src, add) => { // h7.tab-order: positive tabindex reorders the keyboard path
    for (const m of src.matchAll(/\btab[iI]ndex\s*=\s*(?:["']\s*|\{\s*)([1-9]\d*)/g)) add('h7.tab-order', m.index!, `tabindex ${m[1]} takes this element out of document order`, 'warning');
  },
  (src, add) => { // h5.input-types and h5.autocomplete on inputs
    for (const m of tags(src, 'input')) {
      const t = (attr(m[0], 'type') ?? 'text').toLowerCase();
      const hint = [attr(m[0], 'name'), attr(m[0], 'id'), attr(m[0], 'placeholder'), attr(m[0], 'aria-label'), attr(m[0], 'autocomplete')].filter(Boolean).join(' ').toLowerCase();
      const want = /e-?mail|e-?posta/.test(hint) ? 'email' : /phone|telefon|\btel\b|mobile|\bgsm\b/.test(hint) ? 'tel' : /website|\burl\b|homepage/.test(hint) ? 'url' : '';
      if (want && /^(text|search)$/.test(t) && !new RegExp(`inputmode\\s*=\\s*["'{]*${want}`, 'i').test(m[0])) add('h5.input-types', m.index!, `${want} field is type="${t}"`, 'warning');
      // "Address" is personal only when it is not a web address (URL bars, DOI fields).
      const personal = /e-?mail|e-?posta|phone|telefon|\btel\b|first.?name|last.?name|full.?name|given|family|surname|soyad|postal|zip|city|country|username|password|şifre/.test(hint) || (/address|adres/.test(hint) && !/url|web|site|doi|link|bağlantı|internet/.test(hint));
      const ac = attr(m[0], 'autocomplete') ?? attr(m[0], 'autoComplete');
      if (personal && !/^(checkbox|radio|hidden|submit|button|search)$/.test(t) && (ac === null || /^(off|on|nope)?$/i.test(ac))) add('h5.autocomplete', m.index!, `personal field without an autocomplete token (${hint.slice(0, 40)})`, 'warning');
    }
  },
  (src, add) => { // h6.link-purpose: generic link text
    for (const m of src.matchAll(/<a\b[^>]*>\s*(click here|here|read more|more|learn more|buraya tıklayın|tıklayın|devamını oku|devamı|daha fazla)\s*<\/a>/gi)) add('h6.link-purpose', m.index!, `link text "${m[1]}" does not say where it goes`, 'warning');
  },
  (src, add) => { // h3.new-window: own pages opened in a new tab
    for (const m of tags(src, 'a')) {
      const href = attr(m[0], 'href') ?? '';
      if ((attr(m[0], 'target') ?? '') === '_blank' && /^(\/(?!\/)|\.{1,2}\/|#|[\w-]+\.html?)/.test(href) && !/new (tab|window)|yeni sekme/i.test(m[0])) add('h3.new-window', m.index!, `link to ${href} opens a new tab without saying so`, 'warning');
    }
  },
  (src, add) => { // h3.autoplay-sound: media that starts with sound
    for (const m of src.matchAll(/<(video|audio)\b[^>]*>/gi)) if (attr(m[0], 'autoplay') !== null && attr(m[0], 'muted') === null && attr(m[0], 'controls') === null) add('h3.autoplay-sound', m.index!, `<${m[1]}> plays automatically with sound and no controls`, 'error');
  },
  (src, add) => { // h7.pointer-only: click handlers on elements a keyboard cannot reach
    for (const m of src.matchAll(/<(div|span|li|td|img|p|section)\b[^>]*\s(onClick|onclick|@click|on:click|v-on:click)\s*=[^>]*>/g)) {
      // A backdrop that closes a menu (aria-hidden, a scrim or overlay) is a pointer convenience, not the only way in.
      if ((attr(m[0], 'aria-hidden') ?? '') === 'true' || /scrim|backdrop|overlay/i.test(attr(m[0], 'className') ?? attr(m[0], 'class') ?? '')) continue;
      if (attr(m[0], 'role') === null || (attr(m[0], 'tabIndex') === null && attr(m[0], 'tabindex') === null)) add('h7.pointer-only', m.index!, `<${m[1]}> has a click handler but no role and tabindex`, 'warning');
    }
  },
];

const styleChecks: Check[] = [
  (src, add) => { // h1.focus-visible: focus outlines removed with nothing in their place
    if (/:focus-visible|:focus[^{]*\{[^}]*(outline|box-shadow|border)\s*:\s*(?!none|0)/i.test(src)) return;
    for (const m of src.matchAll(/outline\s*:\s*(none|0)\b/gi)) add('h1.focus-visible', m.index!, 'outline removed and no :focus or :focus-visible style replaces it in this file', 'error');
  },
  (src, add) => { // l.justified
    for (const m of src.matchAll(/text-align\s*:\s*justify/gi)) add('l.justified', m.index!, 'text set justified', 'warning');
  },
  (src, add) => { // l.all-caps and l.line-height on running text selectors
    for (const m of src.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const sel = m[1].trim(), body = m[2], at = m.index! + m[1].length - m[1].trimStart().length;
      if (!/(^|[\s,>])(p|body|article|main|li|\.prose|\.content)\b/.test(sel)) continue;
      if (/text-transform\s*:\s*uppercase/i.test(body)) add('l.all-caps', at, `${sel.slice(0, 40)} sets running text in capitals`, 'warning');
      const lh = /line-height\s*:\s*([\d.]+)\s*(;|$|\})/i.exec(body);
      if (lh && Number(lh[1]) > 0 && Number(lh[1]) < 1.3) add('l.line-height', at, `${sel.slice(0, 40)} line-height ${lh[1]}`, 'warning');
    }
  },
];

function walk(path: string, out: string[]) {
  const st = statSync(path);
  if (st.isFile()) { out.push(path); return; }
  for (const f of readdirSync(path)) if (!SKIP_DIRS.test(f)) walk(join(path, f), out);
}

export function scanFiles(paths: string[], root = process.cwd()): ScanResult {
  const files: string[] = [];
  for (const p of paths) walk(p, files);
  const findings: ScanFinding[] = [];
  let n = 0;
  for (const file of files) {
    const ext = extname(file).toLowerCase();
    const checks = MARKUP.has(ext) ? markupChecks : STYLES.has(ext) ? styleChecks : null;
    // Single-file components carry their own <style>: scan both halves.
    if (!checks) continue;
    const src = readFileSync(file, 'utf8');
    if (src.length > 2_000_000) continue;
    n++;
    const add = (rule: string, index: number, text: string, level: 'error' | 'warning' = 'warning') => findings.push({ rule, file: (relative(root, file).startsWith('..') ? file : relative(root, file)) || file, line: lineOf(src, index), text, level });
    for (const c of checks) c(src, add, ext);
    if (/\.(vue|svelte|astro|html?)$/.test(ext)) for (const m of src.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
      const offset = m.index! + m[0].indexOf(m[1]);
      for (const c of styleChecks) c(m[1], (rule, i, text, level) => add(rule, offset + i, text, level), '.css');
    }
  }
  return { files: n, findings };
}

export function scanText(r: ScanResult): string {
  if (!r.findings.length) return `Scanned ${r.files} file${r.files === 1 ? '' : 's'}: no findings. A source scan reads what is written; measure the running page for the rest.`;
  const title = new Map(RULES.map((x) => [x.id, x.title]));
  return [`Scanned ${r.files} files: ${r.findings.length} finding${r.findings.length === 1 ? '' : 's'}.`, '',
    ...r.findings.map((f) => `${f.file}:${f.line}  ${f.level}  ${f.rule} ${title.get(f.rule) ?? ''}: ${f.text}`), '',
    ...[...new Set(r.findings.map((f) => f.rule))].map((id) => `Fix ${id}: ${FIXES[id] ?? ''}`)].join('\n');
}

/** SARIF with file and line locations, so code scanning can annotate the source. */
export function scanSarif(r: ScanResult): object {
  const used = new Set(r.findings.map((f) => f.rule));
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json', version: '2.1.0',
    runs: [{
      tool: { driver: { name: 'layerbench-ux', version: CATALOG_VERSION, informationUri: 'https://github.com/Emirhanozdal/layerbench-ux', rules: RULES.filter((x) => used.has(x.id)).map((x) => ({ id: x.id, name: x.title, shortDescription: { text: x.title }, help: { text: `${x.measures} Source: ${x.source}${FIXES[x.id] ? ` Fix: ${FIXES[x.id]}` : ''}` }, properties: { heuristic: x.heuristic, basis: x.basis } })) } },
      results: r.findings.map((f) => ({ ruleId: f.rule, level: f.level, message: { text: f.text }, locations: [{ physicalLocation: { artifactLocation: { uri: f.file.split('\\').join('/') }, region: { startLine: f.line } } }] })),
    }],
  };
}
