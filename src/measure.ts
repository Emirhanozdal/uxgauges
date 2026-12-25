// Runs inside the page. Reads the rendered DOM and computed styles and returns one raw value per rule.
// Nothing here sends a request or submits anything. It moves keyboard focus through up to 40 controls (which fires their
// focus and blur handlers), scrolls to the top, and for a moment makes the text of up to 80 labels longer to see whether
// it still fits; focus, scroll position and text are put back.
import { RULES } from './catalog';

export interface Raw {
  value: number;
  /** For judged rules: the share of runs that gave the majority answer. */
  agreement?: number;
  /** Elements or values that explain the number, worst first. */
  evidence: string[];
  /** How many things the value was taken over (fields, links, characters). */
  n?: number;
  /** For judged rules in a robustness audit: whether the answer held when reworded, padded and asked of a second model. */
  robust?: boolean;
  /** For probe rules: the controls at fault, named as in the evidence, so a host can place them on the page. */
  at?: string[];
  /** Areas of the page the evidence is about, [x, y, w, h] in page pixels, where no one element is (an empty band). */
  regions?: number[][];
}
/** null: the rule does not apply to this page (no forms, no navigation). */
export type Measured = Record<string, Raw | null>;
export interface AxeSummary { id: string; impact: string; help: string; nodes: number; where: string[] }
/** A language model's 0-4 rating of one heuristic, repeated; reported apart from the measured score. */
export interface JudgedRating { median: number; runs: number[]; spread: number; stable: boolean; reason: string }
/** Text axe-core could not judge (over images or gradients), for the host to check against a screenshot. */
export interface ContrastUnsure { box: [number, number, number, number]; color: [number, number, number]; need: number; say: string }
export interface Measurement { contrastUnsure?: ContrastUnsure[]; ratings?: Record<string, JudgedRating>; at: 'desktop' | 'mobile' | 'zoom'; url: string; title: string; width: number; height: number; elements: number; ms: number; values: Measured; errors: Record<string, string>; axe?: AxeSummary[]; axeVersion?: string; notes?: string[]; digest?: Digest }
/** The page's words, for rules a language model judges. */
export interface Digest { title: string; lang: string; headings: string[]; navigation: string[]; buttons: string[]; fields: string[]; firstScreen: string }
/** Reserved. Pixel metrics are computed by the host from a screenshot (pixels-node.ts, pixels-web.ts), not in the page. */
export type MeasureOptions = Record<string, never>;

interface AxeNode { target: unknown[]; failureSummary?: string; html: string }
interface AxeRule { id: string; impact?: string | null; help: string; nodes: AxeNode[] }
interface AxeResults { violations: AxeRule[]; passes: AxeRule[]; incomplete: AxeRule[]; inapplicable: AxeRule[]; testEngine: { version: string } }
declare global { interface Window { axe?: { run: (ctx: unknown, opts: unknown) => Promise<AxeResults> } } }
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

type Rgba = [number, number, number, number];

/** Elements behind each rule's evidence from the last measure() in this page. */
let lastMarks = new Map<string, Element[]>();

/** Outline the elements behind one rule's evidence on the page, with a numbered label; call with no id to clear. Returns how many were marked. */
export function highlight(ruleId?: string): number {
  document.querySelectorAll('[data-lbx-mark]').forEach((n) => n.remove());
  if (!ruleId) return 0;
  const els = (lastMarks.get(ruleId) ?? []).filter((e) => e.isConnected);
  els.forEach((el, i) => {
    const r = el.getBoundingClientRect();
    const box = document.createElement('div');
    box.setAttribute('data-lbx-mark', '');
    box.style.cssText = `position:absolute;left:${r.left + scrollX - 3}px;top:${r.top + scrollY - 3}px;width:${r.width + 6}px;height:${r.height + 6}px;border:2px solid #d4183d;border-radius:4px;box-shadow:0 0 0 2px #fff;pointer-events:none;z-index:2147483647`;
    const tag = document.createElement('span');
    tag.textContent = String(i + 1);
    tag.style.cssText = 'position:absolute;top:-12px;left:-12px;min-width:18px;height:18px;border-radius:9px;background:#d4183d;color:#fff;font:600 11px/18px system-ui,sans-serif;text-align:center;padding:0 4px';
    box.appendChild(tag);
    document.body.appendChild(box);
  });
  els[0]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  return els.length;
}

/** Where the elements behind each rule's evidence are, in page pixels [x, y, w, h], and where the controls are, named as the probes name them. */
export function boxes(): { marks: Record<string, number[][]>; controls: { say: string; box: number[] }[]; width: number; height: number } {
  const box = (el: Element) => { const r = el.getBoundingClientRect(); return r.width >= 2 && r.height >= 2 ? [Math.round(r.left + scrollX), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)] : null; };
  const marks: Record<string, number[][]> = {};
  for (const [id, els] of lastMarks) { const b = els.filter((e) => e.isConnected).map(box).filter((x): x is number[] => !!x); if (b.length) marks[id] = b; }
  const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
  // The same name the interaction probes give a control in their evidence, so probe results can be placed on the page.
  const say = (el: HTMLElement) => { const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.') : ''; const t = clean(el.innerText || (el as HTMLInputElement).value || el.getAttribute('aria-label') || '').slice(0, 40); return el.tagName.toLowerCase() + (el.id ? '#' + el.id : cls ? '.' + cls : '') + (t ? ' "' + t + '"' : ''); };
  const controls: { say: string; box: number[] }[] = [];
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [role=button], [role=link], [role=tab], [role=menuitem], [role=checkbox], [role=switch], [tabindex]:not([tabindex="-1"]), [onclick]')).slice(0, 1500)) {
    const b = box(el); if (b) controls.push({ say: say(el), box: b });
  }
  return { marks, controls, width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight };
}

export async function measure(at: 'desktop' | 'mobile' | 'zoom', _opts: MeasureOptions = {}): Promise<Measurement> {
  const t0 = performance.now();
  // The performance timeline of the load, read before anything here adds work to it.
  const timeline = (type: string) => new Promise<PerformanceEntry[]>((done) => {
    try { const po = new PerformanceObserver((l) => { po.disconnect(); done(l.getEntries()); }); po.observe({ type, buffered: true } as PerformanceObserverInit); setTimeout(() => { po.disconnect(); done([]); }, 300); } catch { done([]); }
  });
  const [lcpEntries, shiftEntries, longTasks] = await Promise.all([timeline('largest-contentful-paint'), timeline('layout-shift'), timeline('longtask')]);
  // axe-core runs first and on the untouched page; the caller injects it.
  let axe: AxeResults | null = null, axeError = '';
  // At 200% zoom only the reflow rules run: no axe, nothing else.
  if (window.axe && at !== 'zoom') {
    try { axe = await window.axe.run(document, { runOnly: { type: 'tag', values: WCAG_TAGS }, rules: { 'target-size': { enabled: true }, 'label-content-name-mismatch': { enabled: true } }, elementRef: false }); }
    catch (e) { axeError = e instanceof Error ? e.message : String(e); }
  } else axeError = 'axe-core is not loaded in the page';
  // Media playing with sound on: listen for 400 ms to tell a silent audio track from sound. Only media from this origin
  // (or served for cross-origin use) can be listened to; the rest is taken to have sound. The audio still reaches the
  // speakers through the same graph.
  const quiet = new Set<HTMLMediaElement>();
  if (at === 'desktop') {
    const playing = Array.from(document.querySelectorAll<HTMLMediaElement>('video, audio')).filter((md) => !md.paused && !md.muted && md.volume > 0);
    const readable = (md: HTMLMediaElement) => { try { return new URL(md.currentSrc, location.href).origin === location.origin || !!md.crossOrigin; } catch { return false; } };
    if (playing.some(readable)) {
      try {
        const ctx = new AudioContext();
        await ctx.resume().catch(() => {});
        const taps = playing.filter(readable).map((md) => { const src = ctx.createMediaElementSource(md); const an = ctx.createAnalyser(); an.fftSize = 2048; src.connect(an); an.connect(ctx.destination); return { md, an, peak: 0 }; });
        for (let i = 0; i < 8; i++) {
          await new Promise((r) => setTimeout(r, 50));
          for (const t of taps) { const buf = new Float32Array(t.an.fftSize); t.an.getFloatTimeDomainData(buf); for (const v of buf) t.peak = Math.max(t.peak, Math.abs(v)); }
        }
        if (ctx.state === 'running') for (const t of taps) if (t.peak < 0.001) quiet.add(t.md);
      } catch { /* no Web Audio: every playing media counts as sound */ }
    }
  }
  const sx = scrollX, sy = scrollY;
  scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  const W = innerWidth, H = innerHeight;
  const host = location.hostname.replace(/^www\./, '');

  // ── helpers
  const styles = new Map<Element, CSSStyleDeclaration>();
  // The elements each rule names in its evidence, kept so a host can show them on the page (highlight()).
  const marks = new Map<string, Element[]>();
  let current = '';
  const css = (el: Element) => { let s = styles.get(el); if (!s) { s = getComputedStyle(el); styles.set(el, s); } return s; };
  const shownCache = new Map<Element, boolean>();
  const shown = (el: Element): boolean => {
    let v = shownCache.get(el);
    if (v === undefined) {
      const r = el.getBoundingClientRect();
      v = r.width >= 2 && r.height >= 2 && r.right > 0 && r.bottom + scrollY > 0 && (typeof el.checkVisibility === 'function' ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : css(el).visibility !== 'hidden');
      if (v) { const s = css(el); if (s.clip === 'rect(0px, 0px, 0px, 0px)' || s.clipPath === 'inset(50%)') v = false; }
      shownCache.set(el, v);
    }
    return v;
  };
  const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
  const say = (el: Element) => {
    if (current) { const list = marks.get(current) ?? []; if (list.length < 40 && !list.includes(el)) list.push(el); marks.set(current, list); }
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.') : '';
    const text = clean((el as HTMLElement).innerText ?? el.textContent ?? '').slice(0, 50);
    return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : cls ? `.${cls}` : ''}${text ? ` "${text}"` : ''}`;
  };
  const top = <T>(list: T[], n = 6) => list.slice(0, n);
  const inFold = (r: DOMRect) => r.bottom > 0 && r.top < H && r.right > 0 && r.left < W && r.width > 0 && r.height > 0;
  const foldArea = (r: DOMRect) => Math.max(0, Math.min(r.right, W) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, H) - Math.max(r.top, 0));

  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const colorCache = new Map<string, Rgba | null>();
  const rgba = (c: string): Rgba | null => {
    if (colorCache.has(c)) return colorCache.get(c)!;
    let out: Rgba | null = null;
    const m = /^rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+%?))?\)$/.exec(c);
    if (m) out = [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4]];
    else if (canvas && c && c !== 'transparent') {
      canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = '#000'; canvas.fillStyle = c; canvas.fillRect(0, 0, 1, 1);
      const d = canvas.getImageData(0, 0, 1, 1).data;
      out = d[3] ? [d[0] / (d[3] / 255), d[1] / (d[3] / 255), d[2] / (d[3] / 255), d[3] / 255] : [0, 0, 0, 0];
    }
    colorCache.set(c, out);
    return out;
  };
  const lum = ([r, g, b]: Rgba) => { const f = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const contrast = (a: Rgba, b: Rgba) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const over = (fg: Rgba, bg: Rgba): Rgba => { const a = fg[3]; return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1]; };
  const dist = (a: Rgba, b: Rgba) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const hex = (c: Rgba) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const sat = ([r, g, b]: Rgba) => { const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, l = (mx + mn) / 2; return mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)); };
  /** The solid colour behind an element, or null when an image or gradient is behind it. */
  const backdrop = (el: Element | null): Rgba | null => {
    const layers: Rgba[] = [];
    for (let p = el; p; p = p.parentElement) {
      const s = css(p);
      if (s.backgroundImage !== 'none') return null;
      const c = rgba(s.backgroundColor);
      if (c && c[3] > 0) { layers.push(c); if (c[3] >= 0.99) break; }
    }
    let base: Rgba = [255, 255, 255, 1];
    for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base);
    return base;
  };

  /** The name assistive technology would announce, as far as markup decides it. */
  const nameOf = (el: Element): string => {
    const ref = el.getAttribute('aria-labelledby');
    if (ref) { const t = clean(ref.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ')); if (t) return t; }
    const label = el.getAttribute('aria-label')?.trim();
    if (label) return label;
    if (el instanceof HTMLInputElement && /^(submit|button|reset)$/.test(el.type)) return el.value;
    const text = clean((el as HTMLElement).innerText ?? el.textContent ?? '');
    if (text) return text;
    const img = el.querySelector('img[alt], [aria-label]');
    if (img) return (img.getAttribute('alt') ?? img.getAttribute('aria-label') ?? '').trim();
    return clean(el.querySelector('svg title')?.textContent ?? '') || el.getAttribute('title')?.trim() || '';
  };
  const sameSite = (u: URL) => u.hostname.replace(/^www\./, '') === host;
  const urlOf = (a: Element): URL | null => { try { const u = new URL((a as HTMLAnchorElement).href); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; } };
  const pathKey = (u: URL) => `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/(index\.html?)?$/, '') || '/'}`;

  // ── the visible page, read once
  const all = Array.from(document.body?.querySelectorAll('*') ?? []).slice(0, 9000);
  const links = all.filter((e): e is HTMLAnchorElement => e instanceof HTMLAnchorElement && e.hasAttribute('href') && shown(e));
  const fieldSel = 'input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]):not([type=image]), select, textarea';
  const fields = Array.from(document.querySelectorAll<HTMLInputElement>(fieldSel)).filter((f) => shown(f) || (f.labels?.[0] && shown(f.labels[0])));
  const SKIP_TEXT = /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TEXTAREA|OPTION)$/;
  interface TextItem { el: Element; chars: number; s: CSSStyleDeclaration; r: DOMRect; nodes: Text[] }
  const texts = new Map<Element, TextItem>();
  const walker = document.createTreeWalker(document.body ?? document.documentElement, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode() as Text | null, i = 0; n && i < 20000; n = walker.nextNode() as Text | null, i++) {
    const el = n.parentElement;
    const len = n.data.replace(/\s+/g, '').length;
    if (!el || !len || SKIP_TEXT.test(el.tagName) || !shown(el)) continue;
    const item = texts.get(el);
    if (item) { item.chars += len; item.nodes.push(n); } else texts.set(el, { el, chars: len, s: css(el), r: el.getBoundingClientRect(), nodes: [n] });
  }
  const textItems = [...texts.values()];
  const totalChars = textItems.reduce((t, x) => t + x.chars, 0) || 1;
  const isInline = (el: Element) => /^inline(?!-block|-flex|-grid)/.test(css(el).display);
  const blockOf = (el: Element): Element => { let p: Element = el; while (p.parentElement && isInline(p) && p !== document.body) p = p.parentElement; return p; };
  const buttonLike = all.filter((el) => {
    if (!shown(el)) return false;
    const isBtn = el.matches('button, [role=button], input[type=submit], input[type=button], input[type=reset]');
    if (!isBtn && !(el instanceof HTMLAnchorElement)) return false;
    const s = css(el), r = el.getBoundingClientRect();
    if (r.height < 24 || r.height > 90 || r.width > 520 || !clean(el instanceof HTMLInputElement ? el.value : (el as HTMLElement).innerText ?? '')) return false;
    if (isBtn) return true;
    const filled = (rgba(s.backgroundColor)?.[3] ?? 0) > 0.5, bordered = parseFloat(s.borderTopWidth) >= 1 && s.borderTopStyle !== 'none';
    return (filled || bordered) && parseFloat(s.paddingLeft) >= 8;
  });

  const values: Measured = {};
  const errors: Record<string, string> = {};
  const want = new Set(at === 'zoom' ? ['l.text-clipped', 'l.text-overlap'] : RULES.filter((r) => r.at === at).map((r) => r.id));
  const rule = (id: string, fn: () => Raw | null) => {
    if (!want.has(id)) return;
    current = id;
    try { values[id] = fn(); } catch (e) { errors[id] = e instanceof Error ? e.message : String(e); }
    current = '';
  };
  const share = (bad: number, total: number) => (total ? bad / total : 0);
  const axeRule = (id: string) => {
    if (!axe) throw new Error(axeError || 'axe-core did not run');
    const find = (list: AxeRule[]) => list.find((x) => x.id === id);
    return { fail: find(axe.violations), pass: find(axe.passes), unsure: find(axe.incomplete), na: !!find(axe.inapplicable) };
  };
  const axeMark = (rule?: AxeRule) => { for (const n of (rule?.nodes ?? []).slice(0, 40)) { try { const sel = n.target.filter((t) => typeof t === 'string').join(' '); const el = sel ? document.querySelector(sel) : null; if (el && current) { const list = marks.get(current) ?? []; if (!list.includes(el)) list.push(el); marks.set(current, list); } } catch { /* a selector inside a frame or shadow root */ } } };
  const axeWhere = (rule?: AxeRule) => (axeMark(rule), (rule?.nodes ?? []).slice(0, 6)).map((n) => `${n.target.join(' ')}${n.failureSummary ? `: ${clean(n.failureSummary.replace(/^Fix (any|all) of the following:/i, '')).slice(0, 120)}` : ''}`);
  /** Share of the elements a rule looked at that fail it; null when nothing applied. */
  const axeShare = (id: string): Raw | null => {
    const { fail, pass, unsure } = axeRule(id);
    const bad = fail?.nodes.length ?? 0, ok = pass?.nodes.length ?? 0;
    if (bad + ok === 0) return null;
    return { value: bad / (bad + ok), n: bad + ok, evidence: [...axeWhere(fail), ...(unsure?.nodes.length ? [`${unsure.nodes.length} more axe could not decide (text over images, for example) and are left out`] : [])] };
  };
  const axeYes = (...ids: string[]): Raw | null => {
    const rs = ids.map(axeRule);
    if (rs.every((x) => x.na)) return null;
    const failed = rs.filter((x) => x.fail);
    return { value: failed.length ? 0 : 1, evidence: failed.length ? failed.flatMap((x) => axeWhere(x.fail)) : ['passes'] };
  };

  // ── H1
  rule('h1.page-title', () => {
    const t = clean(document.title);
    const generic = /^(home|homepage|untitled|document|index|page|new tab|welcome|react app|vite( \+ \w+)*( \+ ts)?|next\.js|my app|ana ?sayfa)$/i;
    return { value: !t ? 0 : generic.test(t) || t.toLowerCase() === host.toLowerCase() ? 0.5 : 1, evidence: [t ? `"${t}"` : 'no title'] };
  });
  rule('h1.current-location', () => {
    const here = pathKey(new URL(location.href));
    const navLinks = links.filter((a) => a.closest('nav, [role=navigation], header'));
    // In-page anchors ("Skip to content") and language switches point at this page without being the current section.
    const lang = /^(english|türkçe|turkce|deutsch|français|francais|español|espanol|italiano|nederlands|português|русский|العربية|中文|日本語|한국어|[a-z]{2}(-[a-z]{2})?)$/i;
    const current = navLinks.filter((a) => { const u = urlOf(a); return u && pathKey(u) === here && !(a.getAttribute('href') ?? '').startsWith('#') && !u.hash && !a.hasAttribute('hreflang') && !a.hasAttribute('lang') && !lang.test(clean(a.innerText)) && clean(a.innerText) && !a.querySelector('img, svg') && !/logo|brand/i.test(typeof a.className === 'string' ? a.className : ''); });
    if (!current.length) return null;
    const sig = (a: Element) => { const s = css(a); return [s.color, s.fontWeight, s.backgroundColor, s.borderBottomWidth, s.borderBottomColor, s.textDecorationLine].join('|'); };
    for (const a of current) {
      if ((a.getAttribute('aria-current') ?? 'false') !== 'false' || a.closest('[aria-current]:not([aria-current=false])')) return { value: 1, evidence: [`${say(a)} has aria-current`] };
      const group = navLinks.filter((b) => b !== a && b.closest('nav, [role=navigation], header') === a.closest('nav, [role=navigation], header'));
      if (group.length < 2) continue;
      const own = sig(a), counts = new Map<string, number>();
      for (const b of group) counts.set(sig(b), (counts.get(sig(b)) ?? 0) + 1);
      const usual = [...counts].sort((x, y) => y[1] - x[1])[0][0];
      const li = a.closest('li'), liSig = li ? css(li).backgroundColor + css(li).borderBottomWidth : '';
      const liOthers = group.map((b) => b.closest('li')).filter((x): x is HTMLLIElement => !!x && x !== li).map((x) => css(x).backgroundColor + css(x).borderBottomWidth);
      if (own !== usual || (li && liOthers.length && !liOthers.includes(liSig))) return { value: 1, evidence: [`${say(a)} is styled apart from the other links`] };
      return { value: 0, evidence: [`${say(a)} points at this page but looks like the others and has no aria-current`] };
    }
    return null;
  });

  // ── H2
  rule('h2.raw-values', () => {
    const bad: string[] = [];
    for (const t of textItems) {
      if (t.el.closest('pre, code, kbd, samp, [contenteditable]')) continue;
      for (const n of t.nodes) {
        const s = clean(n.data);
        if (/^(undefined|null|NaN)$/.test(s) || /\[object Object\]|\{\{\s*[\w.$]+\s*\}\}|[:=]\s*(undefined|NaN)\b|\b(undefined|NaN)\s*(%|TL|₺|\$|€|USD|EUR)|^(Price|Total|Fiyat|Toplam)\b.*\b(undefined|NaN)\b/.test(s) || /\blorem ipsum\b/i.test(s)) bad.push(`${say(t.el)}: "${s.slice(0, 60)}"`);
      }
    }
    return { value: bad.length, evidence: top(bad) };
  });
  rule('h2.lang', () => axeYes('html-has-lang', 'html-lang-valid'));
  rule('h2.sentence-length', () => {
    if (/^(zh|ja|ko|th|lo|km|my)\b/i.test(document.documentElement.lang)) return null;
    const blocks = all.filter((e) => e.matches('p, dd, blockquote, li') && !e.querySelector('p, ul, ol, div') && shown(e) && !e.closest('nav, footer, [role=navigation]'));
    const sentences: { words: number; text: string }[] = [];
    for (const b of blocks) {
      const text = clean((b as HTMLElement).innerText ?? '');
      if (text.length < 40) continue;
      for (const s of text.split(/(?<=[.!?…])\s+(?=[\p{Lu}\d"“'(])/u)) { const words = (s.match(/\S+/g) ?? []).length; if (words >= 3) sentences.push({ words, text: s }); }
    }
    if (sentences.length < 5) return null;
    const mean = sentences.reduce((t, s) => t + s.words, 0) / sentences.length;
    return { value: Math.round(mean * 10) / 10, n: sentences.length, evidence: top([...sentences].sort((a, b) => b.words - a.words), 3).map((s) => `${s.words} words: "${s.text.slice(0, 90)}${s.text.length > 90 ? '…' : ''}"`) };
  });

  rule('h2.readability', () => {
    // Readability formulas are built on running prose: only paragraph text, and only with 100 words or more.
    const lang = (document.documentElement.lang || '').toLowerCase().split('-')[0];
    if (lang !== 'tr' && lang !== 'en') return null;
    const blocks = all.filter((e) => e.matches('p, dd, blockquote, li') && !e.querySelector('p, ul, ol, div') && shown(e) && !e.closest('nav, footer, header, [role=navigation], pre, code'));
    const sentences: string[][] = [];
    for (const b of blocks) {
      const text = clean((b as HTMLElement).innerText ?? '');
      if (text.length < 40) continue;
      for (const sn of text.split(/(?<=[.!?…])\s+(?=[\p{Lu}\d"“'(])/u)) { const words = sn.match(/[\p{L}\p{N}'’-]+/gu) ?? []; if (words.length >= 3) sentences.push(words); }
    }
    const words = sentences.flat();
    if (words.length < 100) return null;
    const syl = lang === 'tr'
      ? (w: string) => Math.max(1, (w.toLocaleLowerCase('tr-TR').match(/[aeıioöuüâîû]/g) ?? []).length) // a Turkish syllable has exactly one vowel
      : (w: string) => { const x = w.toLowerCase().replace(/[^a-z]/g, ''); if (x.length <= 3) return 1; const t = x.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, ''); return Math.max(1, (t.match(/[aeiouy]{1,2}/g) ?? []).length); };
    const s = words.map(syl);
    const wps = words.length / sentences.length, spw = s.reduce((a, b) => a + b, 0) / words.length;
    const r1 = (v: number) => Math.round(v * 10) / 10;
    if (lang === 'tr') {
      const score = 198.825 - 40.175 * spw - 2.61 * wps;
      const band = score >= 90 ? 'very easy' : score >= 70 ? 'easy' : score >= 50 ? 'medium' : score >= 30 ? 'hard' : 'very hard';
      // Bezirci and Yılmaz: per sentence, the mean number of words with 3, 4, 5 and 6 or more syllables.
      const per = (n: number, more = false) => sentences.reduce((t, ws) => t + ws.filter((w) => (more ? syl(w) >= n : syl(w) === n)).length, 0) / sentences.length;
      const yod = Math.sqrt(wps * (0.84 * per(3) + 1.5 * per(4) + 3.5 * per(5) + 26.25 * per(6, true)));
      const level = yod <= 8 ? 'primary school' : yod <= 12 ? 'secondary school' : yod <= 16 ? 'undergraduate' : 'academic';
      return { value: r1(score), n: words.length, evidence: [`Ateşman ${r1(score)} (${band}) over ${words.length} words in ${sentences.length} sentences`, `Bezirci-Yılmaz ${r1(yod)} (${level} level)`, `${r1(wps)} words per sentence, ${r1(spw)} syllables per word`] };
    }
    const score = 206.835 - 1.015 * wps - 84.6 * spw;
    const grade = 0.39 * wps + 11.8 * spw - 15.59;
    const band = score >= 90 ? 'very easy' : score >= 80 ? 'easy' : score >= 70 ? 'fairly easy' : score >= 60 ? 'plain' : score >= 50 ? 'fairly difficult' : score >= 30 ? 'difficult' : 'very difficult';
    return { value: r1(score), n: words.length, evidence: [`Flesch reading ease ${r1(score)} (${band}) over ${words.length} words in ${sentences.length} sentences`, `Flesch-Kincaid grade ${r1(grade)}`, `${r1(wps)} words per sentence, ${r1(spw)} syllables per word`] };
  });
  rule('h2.formats', () => {
    // Only unambiguous values count: a number with both a thousands and a decimal separator, a money amount or
    // percentage with a one- or two-digit fraction, and a numeric date whose day is above 12.
    const lang = (document.documentElement.lang || '').toLowerCase();
    const base = lang.split('-')[0];
    const region = lang.split('-')[1] ?? '';
    const COMMA = /^(tr|de|fr|es|it|pt|nl|ru|pl|sv|da|fi|nb|no|nn|cs|sk|sl|hr|sr|bs|hu|ro|bg|el|uk|be|lt|lv|et|id|vi|az|kk|ka|hy|ca|eu|gl)$/;
    const POINT = /^(en|ja|zh|ko|he|th|ms|tl|fil|hi|bn|ta|te|ur|ga|cy|mt)$/;
    if (region === 'ch' || region === 'li') return null; // Swiss usage mixes conventions
    const decimal = COMMA.test(base) ? ',' : POINT.test(base) ? '.' : '';
    // Day-month order: everywhere a two-part numeric date is written except the US and a few others; year-first in East Asia.
    const order = lang === 'en-us' || base === 'fil' || lang === 'en-ph' ? 'MD' : /^(zh|ja|ko|hu|lt)$/.test(base) ? 'YMD' : base === 'en' && !region ? '' : decimal || base ? 'DM' : '';
    if (!decimal && !order) return null;
    const MONEY = '(?:[$€£₺¥₹₽]|\\b(?:TL|TRY|USD|EUR|GBP|CHF)\\b)';
    const both = /(?<![\d.,])\d{1,3}([.,])\d{3}(?:\1\d{3})*(?!\1)([.,])\d{1,2}(?![\d.,]*\d)/g;
    const money = new RegExp(`(?:(?:${MONEY}|%)\\s?(\\d{1,3}(?:[.,\\s ]\\d{3})*|\\d+)([.,])(\\d{1,2})(?![\\d.,]*\\d))|(?:(?<![\\d.,])(\\d+)([.,])(\\d{1,2})\\s?(?:${MONEY}|%))`, 'g');
    const date = /(?<![\d.\/-])(\d{1,2})([./])(\d{1,2})\2(\d{4}|\d{2})(?![\d.\/-]*\d)/g;
    const seen: string[] = [], bad: string[] = [];
    for (const t of textItems) {
      if (t.el.closest('pre, code, kbd, samp, [contenteditable]')) continue;
      const own = t.el.closest('[lang]')?.getAttribute('lang')?.toLowerCase();
      if (own && own.split('-')[0] !== base) continue; // a passage in another language follows its own conventions
      const s = t.nodes.map((n) => n.data).join(' ');
      if (decimal) {
        for (const m of s.matchAll(both)) { if (m[1] === m[2]) continue; seen.push(m[0]); if (m[2] !== decimal) bad.push(`${say(t.el)}: "${m[0]}" uses "${m[2]}" as the decimal mark`); }
        for (const m of s.matchAll(money)) {
          const mark = m[2] ?? m[5], whole = m[1] ?? m[4];
          if (!mark || /[.,]/.test(whole ?? '')) continue; // already counted above
          seen.push(m[0].trim()); if (mark !== decimal) bad.push(`${say(t.el)}: "${m[0].trim()}" uses "${mark}" as the decimal mark`);
        }
      }
      if (order === 'DM' || order === 'MD') {
        for (const m of s.matchAll(date)) {
          const a = +m[1], b = +m[3];
          if (!a || !b || (a > 12 && b > 12) || a > 31 || b > 31) continue;
          const shows = a > 12 ? 'DM' : b > 12 ? 'MD' : '';
          if (!shows) continue;
          seen.push(m[0]); if (shows !== order) bad.push(`${say(t.el)}: "${m[0]}" is ${shows === 'MD' ? 'month/day' : 'day/month'}, the page language writes ${order === 'MD' ? 'month/day' : 'day/month'}`);
        }
      }
    }
    if (seen.length < 3) return null;
    return { value: bad.length / seen.length, n: seen.length, evidence: bad.length ? top(bad) : [`${seen.length} values follow ${lang}: ${top(seen, 4).map((x) => `"${x}"`).join(', ')}`] };
  });

  // ── H3
  /** A fixed layer in front of the content: not a decorative backdrop behind it, not something the pointer passes through. */
  const isLayer = (el: Element) => { const s = css(el); return s.position === 'fixed' && s.pointerEvents !== 'none' && !(parseInt(s.zIndex) < 0); };
  const closeWords = /^(x|×|✕|✖|╳|close|dismiss|kapat|hayır|no,? thanks|not now|maybe later|later|skip|reject( all)?|decline( all)?|deny|reddet|tümünü reddet|ablehnen|schließen|fermer|refuser|cerrar|rechazar|cancel|vazgeç|iptal|got it|ok|okay|tamam|anladım|accept|kabul et|allow|agree)(?![\p{L}\p{N}])/iu;
  const layers = all.filter((el) => {
    if (!shown(el)) return false;
    if (el.matches('dialog[open], [role=dialog], [role=alertdialog], [aria-modal=true]')) return true;
    if (!isLayer(el)) return false;
    return foldArea(el.getBoundingClientRect()) >= W * H * 0.3 && !!el.querySelector('a[href], button, input, select, [role=button]');
  }).filter((el, _i, list) => !list.some((o) => o !== el && o.contains(el)));
  rule('h3.dialog-close', () => {
    if (!layers.length) return null;
    const open = layers.filter((d) => !Array.from(d.querySelectorAll('button, a, [role=button], input[type=button], input[type=submit]')).some((c) => closeWords.test(nameOf(c)) || /close|kapat|dismiss/i.test(c.getAttribute('aria-label') ?? '') || /close|dismiss/i.test(typeof c.className === 'string' ? c.className : '')));
    return { value: 1 - open.length / layers.length, n: layers.length, evidence: open.length ? top(open).map((d) => `${say(d)} has no close control`) : layers.map((d) => `${say(d)} can be closed`).slice(0, 3) };
  });
  rule('h3.new-window', () => {
    const own = links.filter((a) => { const u = urlOf(a); return u && sameSite(u); });
    if (own.length < 5) return null;
    const warned = /new (tab|window)|yeni (sekme|pencere)|neue[sn]? (fenster|tab)|nouvel(le)? (onglet|fenêtre)|nueva (pestaña|ventana)/i;
    const bad = own.filter((a) => a.target === '_blank' && !warned.test(`${nameOf(a)} ${a.title}`) && !/\.(pdf|docx?|xlsx?|pptx?|zip)$/i.test(urlOf(a)!.pathname));
    return { value: share(bad.length, own.length), n: own.length, evidence: top(bad).map(say) };
  });
  rule('h3.autoplay-sound', () => {
    const media = Array.from(document.querySelectorAll<HTMLMediaElement>('video, audio'));
    if (!media.length) return null;
    // Playing with sound and longer than three seconds (the host lets pages start sound on their own, as a browser does
    // for a site the visitor has engaged with, so a page's own script decides).
    // WCAG 1.4.2: sound that starts by itself is fine when it stops within three seconds or the page offers a way to
    // pause, stop or mute it (native controls, or a button for it next to the media).
    const span = (md: HTMLMediaElement) => { const f = /#t=([\d.]*),([\d.]+)/.exec(md.currentSrc); return f ? Number(f[2]) - Number(f[1] || 0) : md.duration; };
    const control = (md: HTMLMediaElement) => md.controls || [md.parentElement, md.parentElement?.parentElement].some((box) => box && Array.from(box.querySelectorAll('button, [role=button]')).some((b) => /pause|stop|mute|sound off|duraklat|durdur|sessiz|sesi kapat/i.test(`${(b as HTMLElement).innerText} ${b.getAttribute('aria-label') ?? ''} ${b.id} ${typeof b.className === 'string' ? b.className : ''}`)));
    // A video with no audio track, or whose audio was heard to be silent (measured above), plays without sound.
    const silent = (md: HTMLMediaElement) => { const v = md as HTMLMediaElement & { webkitAudioDecodedByteCount?: number; webkitVideoDecodedByteCount?: number }; return quiet.has(md) || (md instanceof HTMLVideoElement && v.webkitAudioDecodedByteCount === 0 && (v.webkitVideoDecodedByteCount ?? 0) > 0); };
    const loud = media.filter((md) => !md.paused && !md.muted && md.volume > 0 && !silent(md) && !(Number.isFinite(span(md)) && span(md) <= 3) && !control(md));
    return { value: loud.length, n: media.length, evidence: top(loud).map(say) };
  });

  // ── H4
  const textShares = <K>(key: (t: TextItem) => K | null, min: number) => {
    const m = new Map<K, number>();
    for (const t of textItems) { const k = key(t); if (k !== null) m.set(k, (m.get(k) ?? 0) + t.chars); }
    return [...m].filter(([, c]) => c / totalChars >= min).sort((a, b) => b[1] - a[1]);
  };
  const pct = (c: number) => `${Math.round((c / totalChars) * 100)}%`;
  rule('h4.font-families', () => {
    if (totalChars < 200) return null;
    const list = textShares((t) => { const f = t.s.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, ''); return /icon|awesome|symbol|glyph|fontello|ionicons|dashicons|feather/i.test(f) ? null : f; }, 0.02);
    return { value: list.length, evidence: list.map(([f, c]) => `${f}: ${pct(c)} of text`) };
  });
  rule('h4.font-sizes', () => {
    if (totalChars < 200) return null;
    const list = textShares((t) => Math.round(parseFloat(t.s.fontSize)), 0.01);
    return { value: list.length, evidence: [list.sort((a, b) => b[0] - a[0]).map(([s, c]) => `${s}px ${pct(c)}`).join(', ')] };
  });
  rule('h4.text-colors', () => {
    if (totalChars < 200) return null;
    const groups: { c: Rgba; chars: number }[] = [];
    for (const [c, chars] of textShares((t) => (t.el.closest('pre, code') ? null : t.s.color), 0)) {
      const v = rgba(c); if (!v) continue;
      const g = groups.find((x) => dist(x.c, v) < 18);
      if (g) g.chars += chars; else groups.push({ c: v, chars });
    }
    const kept = groups.filter((g) => g.chars / totalChars >= 0.01).sort((a, b) => b.chars - a.chars);
    return { value: kept.length, evidence: [kept.map((g) => `${hex(g.c)} ${pct(g.chars)}`).join(', ')] };
  });
  rule('h4.button-styles', () => {
    if (buttonLike.length < 3) return null;
    const styles = new Map<string, Element[]>();
    for (const b of buttonLike) {
      const s = css(b), r = b.getBoundingClientRect(), bg = rgba(s.backgroundColor);
      const radius = parseFloat(s.borderTopLeftRadius) >= r.height / 2 - 1 ? 'pill' : `${Math.round(parseFloat(s.borderTopLeftRadius))}`;
      const border = parseFloat(s.borderTopWidth) >= 1 && s.borderTopStyle !== 'none' ? hex(rgba(s.borderTopColor) ?? [0, 0, 0, 1]) : '';
      const key = [bg && bg[3] > 0.5 ? hex(bg) : 'none', border, radius, Math.round(parseFloat(s.fontSize)), s.fontWeight, Math.round(r.height / 4) * 4].join(' ');
      styles.set(key, [...(styles.get(key) ?? []), b]);
    }
    const list = [...styles].sort((a, b) => b[1].length - a[1].length);
    return { value: list.length, n: buttonLike.length, evidence: top(list, 8).map(([k, els]) => `${els.length}× fill/border/radius/size/weight/height ${k}, e.g. ${say(els[0])}`) };
  });
  rule('h4.spacing-grid', () => {
    // The grid is the page's own: the base among 4, 5 and 6 px that the most spacing values fit (8 is a multiple of 4).
    const xs: number[] = [];
    for (const el of all.slice(0, 4000)) {
      if (!shown(el)) continue;
      const s = css(el);
      const list = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft, s.marginTop, s.marginBottom];
      if (/flex|grid/.test(s.display)) list.push(s.rowGap, s.columnGap);
      for (const v of list) { const x = parseFloat(v); if (Number.isFinite(x) && x > 0 && x <= 200) xs.push(x); }
    }
    if (xs.length < 30) return null;
    const fits = (x: number, b: number) => Math.abs(x - Math.round(x / b) * b) <= 0.5;
    const [base, on] = [4, 5, 6].map((b) => [b, xs.filter((x) => fits(x, b)).length] as const).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    const off = new Map<number, number>();
    for (const x of xs) if (!fits(x, base)) off.set(Math.round(x * 10) / 10, (off.get(Math.round(x * 10) / 10) ?? 0) + 1);
    return { value: on / xs.length, n: xs.length, evidence: [`grid of ${base}px`, `off the grid: ${[...off].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([v, c]) => `${v}px ×${c}`).join(', ') || 'none'}`] };
  });
  rule('h4.radii', () => {
    const m = new Map<string, number>();
    const where = new Map<string, Element[]>();
    for (const el of all.slice(0, 5000)) {
      if (!shown(el)) continue;
      const s = css(el), raw = s.borderTopLeftRadius, r = el.getBoundingClientRect();
      const rad = raw.trim().endsWith('%') ? (parseFloat(raw) / 100) * Math.min(r.width, r.height) : parseFloat(raw);
      if (!rad) continue;
      const k = rad >= Math.min(r.width, r.height) / 2 - 1 ? 'full' : `${Math.round(rad)}px`;
      m.set(k, (m.get(k) ?? 0) + 1);
      const w = where.get(k) ?? []; if (w.length < 3) w.push(el); where.set(k, w);
    }
    const list = [...m].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]);
    if (!list.length) return null;
    // The rarer radii are the ones to bring onto the common ones; fully rounded shapes (pills, circles) stay as they are.
    const rare = list.slice(2).filter(([k]) => k !== 'full');
    return { value: list.length, evidence: [list.map(([k, c]) => `${k} ×${c}`).join(', '), ...rare.map(([k]) => `${k} on ${(where.get(k) ?? []).map(say).join(', ')}. Use ${list.filter(([x]) => x !== 'full')[0]?.[0] ?? ''} where it is the same kind of component`)] };
  });
  rule('h4.link-distinct', () => {
    const inText = links.filter((a) => {
      const block = blockOf(a);
      return block !== a && isInline(a) && clean((block as HTMLElement).innerText ?? '').length > clean(a.innerText).length + 20 && !a.closest('nav, header, footer, [role=navigation]');
    });
    if (!inText.length) return null;
    const bad = inText.filter((a) => {
      const s = css(a), ps = css(blockOf(a));
      if (/underline/.test(s.textDecorationLine) || parseFloat(s.borderBottomWidth) >= 1 || s.backgroundImage !== 'none') return false;
      if (Math.abs(parseInt(s.fontWeight) - parseInt(ps.fontWeight)) >= 200) return false;
      const a1 = rgba(s.color), a2 = rgba(ps.color);
      return !(a1 && a2 && contrast(a1, a2) >= 3);
    });
    return { value: 1 - bad.length / inText.length, n: inText.length, evidence: top(bad).map((a) => `${say(a)} is told apart by colour alone`) };
  });
  rule('h4.logo-home', () => {
    const topLeft = links.filter((a) => { const r = a.getBoundingClientRect(); return r.top < 160 && r.left < W * 0.4; });
    const marked = (a: Element) => /logo|brand/i.test(`${typeof a.className === 'string' ? a.className : ''} ${a.id} ${a.getAttribute('aria-label') ?? ''} ${Array.from(a.querySelectorAll('img, svg, [class]')).map((x) => `${x.getAttribute('alt') ?? ''} ${x.getAttribute('class') ?? ''}`).join(' ')}`);
    const logo = topLeft.find(marked) ?? topLeft.find((a) => a.querySelector('img, svg, picture') && !clean(a.innerText) && !/back|geri|zurück|retour|volver|skip/i.test(nameOf(a)));
    if (!logo) return null;
    const u = urlOf(logo);
    const home = !!u && sameSite(u) && /^\/((?:[a-z]{2}(?:[-_][a-z]{2})?)\/?)?(index\.html?)?$/i.test(u.pathname);
    return { value: home ? 1 : 0, evidence: [`${say(logo)} → ${logo.getAttribute('href')}`] };
  });
  const GENERIC = /^(click here|here|read more|more|learn more|see more|details|more info|continue|continue reading|link|this|devamı|devamını oku|daha fazla|detaylar|incele|tıklayın|buraya tıklayın|tıkla|mehr|weiterlesen|mehr erfahren|hier|en savoir plus|lire la suite|ici|leer más|más|aquí|ver más|daha fazla bilgi|detaylı bilgi|devamını gör|tümünü gör|hepsini gör)$/i;
  const linkName = (a: Element) => clean(nameOf(a)).toLowerCase().replace(/[\s→›»>…↗]+$/u, '');
  rule('h4.same-name', () => {
    const groups = new Map<string, Set<string>>();
    for (const a of links) {
      const name = linkName(a), u = urlOf(a);
      if (!u || name.length < 2 || name.length > 60 || GENERIC.test(name)) continue;
      groups.set(name, (groups.get(name) ?? new Set()).add(pathKey(u) + u.search));
    }
    const repeated = [...groups].filter(([name]) => links.filter((a) => linkName(a) === name).length > 1);
    if (!repeated.length) return null;
    // One action repeated on each item of a list ("Start course" on every course card) names the same kind of action for
    // different items: that is not inconsistency. Two or so places for one name is.
    const bad = repeated.filter(([n, d]) => d.size > 1 && !(d.size >= 3 && links.filter((a) => linkName(a) === n).length <= d.size + 1));
    return { value: bad.length / repeated.length, n: repeated.length, evidence: top(bad).map(([n, d]) => `"${n}" leads to ${d.size} places: ${[...d].slice(0, 3).join(', ')}`) };
  });
  rule('h4.false-affordance', () => {
    // Where visitors click and nothing happens: text styled exactly like this page's links, and boxes styled exactly like
    // its buttons, that are neither. Only the page's own look counts, so a coloured heading on a page whose links are
    // another colour is not flagged. A pointer cursor means the element is meant to be clicked (a.semantic-controls).
    const CTRL = 'a[href], button, input, select, textarea, summary, label, [onclick], [tabindex]:not([tabindex="-1"]), [contenteditable=true], [role=button], [role=link], [role=tab], [role=menuitem], [role=option], [role=checkbox], [role=radio], [role=switch], [role=combobox]';
    const ownText = (el: Element) => clean(Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => (n as Text).data).join(''));
    // A link look counts only where it sets links apart from the text around them, as WCAG asks of links in running
    // text: an underline the text lacks, or a colour at least 3:1 from it.
    const cr = (a: string, b: string) => { const x = rgba(a), y = rgba(b); if (!x || !y) return 1; const p = lum(x), q = lum(y); return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); };
    const apart = (el: Element, around: Element) => { const s = css(el), t = css(around); return (s.textDecorationLine.includes('underline') && !t.textDecorationLine.includes('underline')) || cr(s.color, t.color) >= 3; };
    const tally = <T>(xs: T[]) => [...xs.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<T, number>())].sort((a, b) => b[1] - a[1])[0];
    // Links inside running text that stand out from it: their colour and decoration are what the page has taught
    // visitors a link looks like.
    const inText = links.filter((a) => { const para = a.closest('p, li, td, dd, blockquote'); return !!para && clean(a.innerText).length >= 2 && !a.querySelector('img, svg') && apart(a, para); });
    const linkSig = (el: Element) => { const s = css(el); return `${s.color}|${s.textDecorationLine.includes('underline') ? 'u' : ''}`; };
    const lt = inText.length >= 3 ? tally(inText.map(linkSig)) : undefined;
    const linkLook = lt && lt[1] >= Math.max(3, inText.length * 0.5) ? lt[0] : null;
    const linkDistinct = !!linkLook;
    const btns = buttonLike.filter((b) => (rgba(css(b).backgroundColor)?.[3] ?? 0) > 0.5);
    const btnSig = (el: Element) => { const s = css(el); return `${s.backgroundColor}|${s.borderTopLeftRadius}|${s.color}`; };
    const bt = btns.length >= 2 ? tally(btns.map(btnSig)) : undefined;
    const btnLook = bt && bt[1] >= 2 ? bt[0] : null;
    const btnH = btns.length ? btns.map((b) => b.getBoundingClientRect().height).sort((a, b) => a - b)[Math.floor(btns.length / 2)] : 0;
    if (!linkDistinct && !btnLook) return null;
    const bad: string[] = [];
    let looked = 0;
    for (const el of all) {
      if (!shown(el) || el.matches(CTRL) || el.closest(CTRL) || el.querySelector(CTRL) || css(el).cursor === 'pointer') continue;
      if (el.matches('h1, h2, h3, h4, h5, h6, svg, svg *, img, nav *')) continue;
      const text = ownText(el);
      if (text.length < 2) continue;
      looked++;
      const parent = el.parentElement;
      // Only words inside running text: an inline element whose parent has text of its own around it, as a link sits in a sentence.
      const inSentence = !!parent && css(el).display.startsWith('inline') && /[\p{L}\p{N}]/u.test(Array.from(parent.childNodes).filter((n) => n.nodeType === 3).map((n) => (n as Text).data).join(''));
      if (linkDistinct && inSentence && linkSig(el) === linkLook && apart(el, parent!) && text.length <= 80) {
        bad.push(`${say(el)} ("${text.slice(0, 40)}") is styled like this page's links but is not one`);
      } else if (btnLook && btnSig(el) === btnLook && text.length <= 40) {
        const h = el.getBoundingClientRect().height;
        if (h >= btnH * 0.6 && h <= btnH * 1.6) bad.push(`${say(el)} ("${text.slice(0, 40)}") is styled like this page's buttons but is not one`);
      }
    }
    return { value: bad.length, n: looked, evidence: bad.length ? top(bad) : [`no text styled like this page's ${[linkDistinct ? 'links' : '', btnLook ? 'buttons' : ''].filter(Boolean).join(' or ')} outside them`] };
  });
  rule('h4.headings', () => {
    const hs = all.filter((e) => /^H[1-6]$/.test(e.tagName) && shown(e));
    if (!hs.length) return { value: 3, evidence: ['no headings'] };
    const problems: string[] = [];
    const h1 = hs.filter((e) => e.tagName === 'H1');
    if (!h1.length) problems.push('no h1');
    if (h1.length > 1) problems.push(`${h1.length} h1 elements: ${h1.slice(0, 3).map(say).join(' · ')}`);
    let prev = 0;
    const skips: string[] = [];
    for (const e of hs) { const l = +e.tagName[1]; if (prev && l > prev + 1) skips.push(`h${prev} → ${say(e)}`); prev = l; }
    if (skips.length) problems.push(`skipped levels: ${skips.slice(0, 3).join(' · ')}`);
    return { value: problems.length, n: hs.length, evidence: problems };
  });

  // ── H5
  // A field with no label often has its caption written just before it, as a span or div: that text says what it is for.
  const caption = (f: HTMLElement) => { if ((f as HTMLInputElement).labels?.length) return ''; const prev = f.previousElementSibling ?? (f.parentElement?.childElementCount === 1 ? f.parentElement.previousElementSibling : null); const t = clean(prev?.textContent ?? ''); return t.length <= 40 ? t : ''; };
  const hint = (f: HTMLElement) => clean([f.getAttribute('name'), f.id, f.getAttribute('autocomplete'), f.getAttribute('placeholder'), f.getAttribute('aria-label'), ...Array.from((f as HTMLInputElement).labels ?? []).map((l) => l.textContent), caption(f)].join(' ')).toLowerCase();
  rule('h5.input-types', () => {
    const cand: { f: HTMLInputElement; want: string }[] = [];
    for (const f of fields) {
      if (!(f instanceof HTMLInputElement) || !/^(text|search|tel|email|url)$/.test(f.type)) continue;
      const h = hint(f);
      const want = /e-?mail|e-?posta/.test(h) ? 'email' : /phone|telefon|\btel\b|gsm|mobile|\bcep\b/.test(h) ? 'tel' : /website|\burl\b|web ?sitesi|homepage/.test(h) ? 'url' : '';
      if (want || /^(email|tel|url)$/.test(f.type)) cand.push({ f, want: want || f.type });
    }
    if (!cand.length) return null;
    // inputmode only changes the keyboard; type=email and type=url also bring the browser's own check, so only a phone field may rely on it.
    const bad = cand.filter(({ f, want }) => f.type !== want && !(want === 'tel' && f.inputMode === 'tel') && !(want === 'email' && /^(text|search)$/.test(f.type) && /user|kullanıcı|login/.test(hint(f))));
    return { value: bad.length / cand.length, n: cand.length, evidence: top(bad).map(({ f, want }) => `${say(f)} [${f.name || f.id}] is type=${f.type}${f.inputMode ? ` with inputmode=${f.inputMode}` : ''}, expected ${want}. Use type="${want}"`) };
  });
  // The WHATWG autofill token a field's own name, label or placeholder points to.
  const acToken = (h: string, f: HTMLInputElement) => f.type === 'email' || /e-?mail|e-?posta/.test(h) ? 'email' : f.type === 'tel' || /phone|telefon|\btel\b|gsm|mobile/.test(h) ? 'tel' : f.type === 'password' || /password|şifre|parola/.test(h) ? (/new|create|sign ?up|register|yeni|kayıt/.test(h + ' ' + (f.form?.textContent ?? '').slice(0, 400).toLowerCase()) ? 'new-password' : 'current-password')
    : /card ?number|\bcard\b|kart no|cc-?num/.test(h) ? 'cc-number' : /\bexp|mm ?\/ ?yy|son kullanma/.test(h) ? 'cc-exp' : /\bcvc|\bcvv|security code|güvenlik kodu/.test(h) ? 'cc-csc'
    : /user ?name|kullanıcı adı/.test(h) ? 'username' : /first|given|\bad\b|isim/.test(h) && !/soyad/.test(h) ? 'given-name' : /last|family|sur ?name|soyad/.test(h) ? 'family-name' : /\bname\b|full ?name|ad soyad/.test(h) ? 'name'
    : /street|address|adres|sokak/.test(h) ? 'street-address' : /postal|zip|posta kodu/.test(h) ? 'postal-code' : /city|şehir|\bil\b/.test(h) ? 'address-level2' : /country|ülke/.test(h) ? 'country-name' : /company|şirket|organi[sz]ation/.test(h) ? 'organization' : '';
  rule('h5.autocomplete', () => {
    const personal = /\b(first|last|full|given|family|sur)?_?name\b|\bad\b|soyad|isim|e-?mail|e-?posta|phone|telefon|\btel\b|address|adres|street|sokak|postal|zip|posta kodu|city|şehir|\bil\b|ilçe|country|ülke|username|kullanıcı adı|password|şifre|parola|company|şirket|organi[sz]ation/;
    const cand = fields.filter((f) => f instanceof HTMLInputElement && !/^(checkbox|radio|file|range|color|date|search|number)$/.test(f.type) && !f.closest('[role=search]') && (/^(email|tel|password)$/.test(f.type) || personal.test(hint(f))));
    if (!cand.length) return null;
    const bad = cand.filter((f) => { const ac = (f.getAttribute('autocomplete') ?? '').trim().toLowerCase(); return !ac || ac === 'off' || ac === 'on' || ac === 'nope'; });
    return { value: bad.length / cand.length, n: cand.length, evidence: top(bad).map((f) => { const t = acToken(hint(f), f as HTMLInputElement); return `${say(f)} [${f.name || f.id || f.type}] autocomplete=${f.getAttribute('autocomplete') ?? 'missing'}${t ? `. Use autocomplete="${t}"` : ''}`; }) };
  });
  rule('h5.required-marked', () => {
    const req = fields.filter((f) => f.required || f.getAttribute('aria-required') === 'true');
    if (!req.length) return null;
    const mark = /\*|required|zorunlu|gerekli|pflicht|erforderlich|obligatoire|requis|obligatorio|obbligatorio/i;
    const bad = req.filter((f) => {
      const form = f.closest('form');
      if (form && /all fields are required|tüm alanlar(ın doldurulması)? zorunlu|alle felder sind pflicht/i.test(form.textContent ?? '')) return false;
      const labels = Array.from(f.labels ?? []);
      const near = [...labels.map((l) => l.textContent ?? ''), ...labels.flatMap((l) => [getComputedStyle(l, '::after').content, getComputedStyle(l, '::before').content]), f.getAttribute('aria-label') ?? '', f.placeholder ?? '', f.getAttribute('aria-describedby')?.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ') ?? ''];
      for (let p = f.parentElement, i = 0; p && i < 2; p = p.parentElement, i++) { const t = p.textContent ?? ''; if (t.length < 160) near.push(t); }
      return !near.some((t) => mark.test(t));
    });
    return { value: 1 - bad.length / req.length, n: req.length, evidence: top(bad).map((f) => `${say(f)} [${f.name || f.id}] is required but not marked`) };
  });
  rule('h5.target-size', () => { const r = axeShare('target-size'); return r && { ...r, evidence: r.evidence.map((e) => /more axe could not decide/.test(e) ? e : `${e.replace(/:.*$/, '')}: under 24 by 24 px with a neighbour too close. Use min-width: 24px; min-height: 24px, or more space around it`) }; });
  rule('h5.constraints', () => {
    // Fields whose label says they take a number or a date, but that accept any text.
    const cand: { f: HTMLInputElement; want: 'number' | 'date' }[] = [];
    for (const f of fields) {
      if (!(f instanceof HTMLInputElement)) continue;
      const h = hint(f);
      // Word starts only: Turkish and German add suffixes ("tarihi", "Geburtsdatum").
      const start = '(?:^|[^\\p{L}])';
      const want = new RegExp(`year|jahr|${start}(yıl|año|année)`, 'u').test(h) ? 'number' : new RegExp(`${start}(quantity|qty|amount|age\\b|count\\b|number of|how many|adet|miktar|tutar|yaş|kaç|anzahl|menge|cantidad|quantité)`, 'u').test(h) && !/phone|telefon|card|kart|iban|account|hesap|\bid\b|\bno\b/.test(h) ? 'number'
        : new RegExp(`${start}(date|birth|dob\\b|tarih|doğum|datum|geburt|fecha|naissance)|datum`, 'u').test(h) ? 'date' : null;
      if (!want || !/^(text|search|number|date|datetime-local|month|week|tel)$/.test(f.type)) continue;
      cand.push({ f, want });
    }
    if (!cand.length) return null;
    const ok = ({ f, want }: { f: HTMLInputElement; want: 'number' | 'date' }) =>
      want === 'number' ? f.type === 'number' || /^(numeric|decimal)$/.test(f.inputMode) || !!f.pattern
        : /^(date|datetime-local|month|week)$/.test(f.type) || !!f.pattern || (f.readOnly && !!f.getAttribute('aria-haspopup')) || /^(dialog|grid|true)$/.test(f.getAttribute('aria-haspopup') ?? '');
    const bad = cand.filter((c) => !ok(c));
    return { value: bad.length / cand.length, n: cand.length, evidence: top(bad).map(({ f, want }) => `${say(f)} [${f.name || f.id}] takes a ${want} but is type=${f.type} with no ${want === 'number' ? 'inputmode or pattern' : 'date type, pattern or picker'}`) };
  });

  rule('h6.label-proximity', () => {
    // Gestalt proximity: a label should sit closer to its own field than to any other field.
    const gap = (a: DOMRect, b: DOMRect) => Math.hypot(Math.max(0, a.left - b.right, b.left - a.right), Math.max(0, a.top - b.bottom, b.top - a.bottom));
    const boxes = fields.filter((f) => shown(f)).map((f) => ({ f, r: f.getBoundingClientRect() }));
    const bad: string[] = [];
    let n = 0;
    for (const { f, r } of boxes) {
      const label = Array.from(f.labels ?? []).find((l) => shown(l) && !l.contains(f) && clean(l.textContent ?? ''));
      if (!label) continue;
      const lr = label.getBoundingClientRect();
      const own = gap(lr, r);
      const others = boxes.filter((o) => o.f !== f && !o.f.contains(label)).map((o) => ({ o, d: gap(lr, o.r) }));
      if (!others.length) continue;
      n++;
      const near = others.sort((a, b) => a.d - b.d)[0];
      if (near.d < own) bad.push(`label "${clean(label.textContent ?? '').slice(0, 40)}" is ${Math.round(near.d)} px from ${say(near.o.f)} but ${Math.round(own)} px from its own field ${say(f)}`);
    }
    if (!n) return null;
    return { value: bad.length / n, n, evidence: top(bad) };
  });

  // ── H6
  rule('h6.unlabelled-fields', () => {
    const cand = fields.filter((f) => !(f instanceof HTMLInputElement && f.type === 'search') && !f.closest('[role=search], form[role=search]') && !/search|\bara\b|arama|suche|recherche|buscar|filter|filtre|filtrar/i.test(`${f.getAttribute('placeholder') ?? ''} ${f.getAttribute('name') ?? ''} ${f.getAttribute('aria-label') ?? ''}`) && shown(f)
      // A field in a table cell is labelled on screen by its column header.
      && !(f.closest('td, [role=gridcell], [role=cell]') && f.closest('table, [role=grid], [role=table]')?.querySelector('th, [role=columnheader]')));
    if (!cand.length) return null;
    const bad = cand.filter((f) => {
      const visibleLabel = Array.from(f.labels ?? []).some((l) => shown(l) && clean(l.textContent ?? '') && !l.contains(f) ? true : shown(l) && clean((l.textContent ?? '').replace((f as HTMLInputElement).value ?? '', '')).length > 0);
      if (visibleLabel) return false;
      const by = f.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => document.getElementById(id)).find((x) => x && shown(x));
      if (by) return false;
      if (f.title && !f.getAttribute('placeholder')) return false;
      return true;
    });
    return { value: bad.length / cand.length, n: cand.length, evidence: top(bad).map((f) => `${say(f)} [${f.name || f.id || (f as HTMLInputElement).type}]${f.getAttribute('placeholder') ? ` placeholder "${f.getAttribute('placeholder')}"` : ''}${f.getAttribute('aria-label') ? ` aria-label "${f.getAttribute('aria-label')}"` : ''}`) };
  });
  rule('h6.icon-only', () => {
    const controls = all.filter((el) => el.matches('a[href], button, [role=button]') && shown(el) && !el.parentElement?.closest('a[href], button, [role=button]'));
    if (controls.length < 5) return null;
    const known = /close|kapat|dismiss|search|\bara\b|arama|menu|menü|hamburger|navigation|cart|sepet|basket|bag|home|ana ?sayfa|facebook|twitter|\bx\b|instagram|linkedin|youtube|github|tiktok|whatsapp|telegram|pinterest|discord|mastodon|threads|bluesky|play|pause|next|prev|previous|ileri|geri|arrow|chevron|share|paylaş|user|account|hesap|profile|login|sign in|giriş|logo|slide|\bdots?\b|scroll|back to top|language|\bdil\b|theme|\btema\b|dark mode|light mode|favorite|wishlist|favori|\blike\b|beğen|\bsave\b|bookmark|kaydet|\bmail\b|email|phone|\bcall\b|apple|google|android|app store|play store/i;
    const iconOnly = controls.filter((el) => {
      if (/[\p{L}\p{N}]/u.test((el as HTMLElement).innerText ?? '')) return false;
      // A checkbox, switch or radio drawn as a button says what it is by its state and its label, not by an icon.
      if (el.matches('[role=checkbox], [role=switch], [role=radio]') || Array.from((el as HTMLButtonElement).labels ?? []).some((l) => shown(l) && clean(l.textContent ?? ''))) return false;
      const icon = el.querySelector('svg, img, i, [class*=icon], [class*=Icon]') ?? (css(el).backgroundImage !== 'none' ? el : null);
      if (!icon) return false;
      const r = icon.getBoundingClientRect();
      return r.width <= 64 && r.height <= 64;
    });
    const unknown = iconOnly.filter((el) => {
      const n = nameOf(el), hay = `${n} ${typeof el.className === 'string' ? el.className : ''} ${el.getAttribute('href') ?? ''} ${el.getAttribute('title') ?? ''} ${el.getAttribute('data-testid') ?? ''}`;
      return !n || !known.test(hay);
    });
    return { value: unknown.length / controls.length, n: controls.length, evidence: top(unknown).map((el) => `${say(el)}${nameOf(el) ? ` named "${nameOf(el).slice(0, 40)}"` : ' with no name at all'}`) };
  });
  rule('h6.nav-visible', () => {
    const topLinks = links.filter((a) => { const r = a.getBoundingClientRect(); return r.top < 200 && r.bottom > 0 && clean(a.innerText).length > 1; });
    if (topLinks.length >= 3) return { value: 1, evidence: [`${topLinks.length} links visible at the top: ${topLinks.slice(0, 5).map((a) => clean(a.innerText).slice(0, 20)).join(', ')}`] };
    // An app's navigation often sits in a sidebar down the side rather than along the top.
    const side = Array.from(document.querySelectorAll('nav, aside, [role=navigation], [data-sidebar]')).find((n) => shown(n) && Array.from(n.querySelectorAll('a[href], button, [role=menuitem]')).filter((a) => shown(a) && clean((a as HTMLElement).innerText ?? '').length > 1).length >= 3);
    if (side) return { value: 1, evidence: [`navigation visible in ${say(side)}`] };
    // A bare disclosure (aria-expanded and aria-controls) counts only without words of its own, as a menu icon has: a
    // select's trigger or an account button with the visitor's name opens something, but not the site's navigation.
    const toggle = all.find((el) => el.matches('button, a, [role=button]') && !el.matches('[role=combobox], [aria-haspopup=listbox]') && shown(el) && el.getBoundingClientRect().top < 200 && clean((el as HTMLElement).innerText ?? '').length <= 12 && (/menu|menü|navigation|☰|hamburger/i.test(`${nameOf(el)} ${typeof el.className === 'string' ? el.className : ''}`) || (el.hasAttribute('aria-expanded') && el.hasAttribute('aria-controls') && clean((el as HTMLElement).innerText ?? '').length <= 1)));
    if (toggle) return { value: 0, evidence: [`navigation is behind ${say(toggle)} at ${W}px wide`] };
    return null;
  });
  rule('h6.label-in-name', () => { const r = axeShare('label-content-name-mismatch'); return r && { ...r, evidence: r.evidence.map((e) => /more axe could not decide/.test(e) ? e : `${e.replace(/:.*$/, '')}: its accessible name does not contain its visible text. Start the aria-label with the words shown on it, or drop the aria-label`) }; });
  rule('h6.link-purpose', () => {
    const named = links.filter((a) => linkName(a));
    // In a navigation landmark a link's text names the page it goes to ("Details" in a sidebar), so it is not generic.
    const bad = named.filter((a) => GENERIC.test(linkName(a)) && !a.getAttribute('aria-describedby') && !a.closest('nav, [role=navigation], [data-sidebar]'));
    // On a page with few links a share is noisy, but one "click here" is still one.
    if (named.length < 5 && !bad.length) return null;
    return { value: bad.length / named.length, n: named.length, evidence: top(bad).map(say) };
  });
  rule('h6.breadcrumbs', () => {
    const depth = location.pathname.split('/').filter((s) => s && !/^[a-z]{2}([-_][a-z]{2})?$/i.test(s)).length;
    if (depth < 2) return null;
    const crumb = all.find((el) => shown(el) && (el.matches('[aria-label*=breadcrumb i], [class*=breadcrumb i], [id*=breadcrumb i], [itemtype*=BreadcrumbList], [aria-label*="içerik yolu" i]')));
    if (crumb) return { value: 1, evidence: [say(crumb)] };
    // Breadcrumbs answer "where am I"; so does navigation on screen that marks the current page or tab, which is how
    // apps with a sidebar or tabs show it. Deep URLs alone do not make a deep hierarchy.
    const here = all.find((el) => shown(el) && el.matches('[aria-current=page], [aria-current=location], [aria-current=true], [role=tab][aria-selected=true]'));
    if (here) return { value: 1, evidence: [`no breadcrumbs, but the current page is marked in the navigation: ${say(here)}`] };
    return { value: 0, evidence: [`no breadcrumbs on a page ${depth} levels deep (${location.pathname}), and no navigation marks the current page`] };
  });

  // ── H7
  rule('h7.search', () => {
    const internal = new Set(links.map(urlOf).filter((u): u is URL => !!u && sameSite(u)).map(pathKey));
    if (internal.size < 30) return null;
    const found = Array.from(document.querySelectorAll('input[type=search], [role=search], form[action*=search i] input, input[name=q], input[name=s], input[name=query], input[name=search], input[name=keyword], input[name=k]')).find(shown)
      ?? all.find((el) => el.matches('a, button, [role=button]') && shown(el) && /^(search|ara|arama|suche|rechercher|buscar|cerca)(?![\p{L}\p{N}])/iu.test(nameOf(el)));
    return { value: found ? 1 : 0, n: internal.size, evidence: [found ? say(found) : `no search on a page linking to ${internal.size} pages of the site`] };
  });
  rule('h7.bypass', () => {
    // WCAG 2.4.1: a way past repeated blocks to the main content. A main landmark, a heading, a skip link to a target on
    // the page, or a control that hides the block each give one; a page whose main content comes before any link needs
    // none. axe-core leaves many of these cases to a person ("needs review"), so they are decided here.
    if (!(document.documentElement instanceof HTMLHtmlElement)) return null;
    const ax = axeRule('bypass');
    if (ax.fail) return { value: 0, evidence: axeWhere(ax.fail) };
    const ways: string[] = [];
    if (document.querySelector('main, [role=main]')) ways.push('a main landmark');
    if (document.querySelector('h1, h2, h3, h4, h5, h6, [role=heading]')) ways.push('headings');
    const skip = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')).find((a) => { const id = decodeURIComponent(a.getAttribute('href')!.slice(1)); return !!id && !!document.getElementById(id); });
    if (skip) ways.push(`a link to a place on the page (${say(skip)})`);
    const hider = Array.from(document.querySelectorAll('button, a[href], [role=button]')).find((b) => /skip|jump|hide|toggle|collapse|atla|gizle/i.test(clean((b as HTMLElement).innerText || b.getAttribute('aria-label') || '')));
    if (hider) ways.push(`a control that skips or hides a block (${say(hider)})`);
    if (ways.length) return { value: 1, evidence: [`a way past repeated blocks: ${ways.join(', ')}`] };
    // No way past: fine only when the main content comes before the first link or control.
    const focusable = document.querySelector('a[href], button, input:not([type=hidden]), select, textarea, [tabindex]:not([tabindex="-1"])');
    const firstText = textItems.find((t) => t.chars >= 40);
    if (!focusable || !firstText || (focusable.compareDocumentPosition(firstText.el) & Node.DOCUMENT_POSITION_PRECEDING)) return { value: 1, evidence: ['the main content comes before any link or control, so there is nothing to bypass'] };
    return { value: 0, evidence: [`${say(focusable)} and what follows it come before the main content, with no landmark, heading or skip link to get past them`] };
  });
  rule('h7.pointer-only', () => {
    const native = 'a[href], button, input, select, textarea, label, summary, iframe, video, audio, [tabindex], [role=button], [role=link], [role=tab], [role=menuitem], [role=checkbox], [role=radio], [role=option], [role=switch], [role=slider], [contenteditable]';
    let ok = 0;
    const bad: Element[] = [];
    for (const el of all) {
      if (!shown(el)) continue;
      if (el.matches(native)) { ok++; continue; }
      if (css(el).cursor !== 'pointer' || (el.parentElement && css(el.parentElement).cursor === 'pointer')) continue;
      if (el.closest(native) || el.querySelector(native)) continue;
      bad.push(el);
    }
    if (ok + bad.length < 5) return null;
    return { value: bad.length / (ok + bad.length), n: ok + bad.length, evidence: top(bad).map(say) };
  });
  rule('h7.zoom', () => axeYes('meta-viewport'));

  // ── H8: the first screen
  const isMedia = (el: Element) => el.matches('img, video, canvas, iframe, picture, object, embed') || (el instanceof SVGSVGElement && !el.parentElement?.closest('svg'));
  const foldText = textItems.filter((t) => inFold(t.r) && !t.el.closest('button, [role=button], select'));
  const foldMedia = all.filter((el) => isMedia(el) && shown(el) && inFold(el.getBoundingClientRect()) && foldArea(el.getBoundingClientRect()) >= 16);
  const foldControls = all.filter((el) => el.matches('button, [role=button], input:not([type=hidden]), select, textarea') && shown(el) && inFold(el.getBoundingClientRect()));
  rule('h8.fold-elements', () => {
    const n = foldText.length + foldMedia.length + foldControls.length;
    return { value: n, evidence: [`${foldText.length} text blocks, ${foldMedia.length} images or media, ${foldControls.length} controls in the first ${W}×${H}px`] };
  });
  rule('h8.whitespace', () => {
    const cols = 96, rows = 60, cw = W / cols, ch = H / rows;
    const grid = new Uint8Array(cols * rows);
    const mark = (r: DOMRect | DOMRectReadOnly) => {
      for (let i = Math.max(0, Math.floor(r.left / cw)); i < Math.min(cols, Math.ceil(r.right / cw)); i++)
        for (let j = Math.max(0, Math.floor(r.top / ch)); j < Math.min(rows, Math.ceil(r.bottom / ch)); j++) grid[j * cols + i] = 1;
    };
    const range = document.createRange();
    for (const t of foldText) for (const n of t.nodes) { range.selectNodeContents(n); for (const r of Array.from(range.getClientRects())) if (inFold(r as DOMRect)) mark(r); }
    for (const el of [...foldMedia, ...foldControls]) mark(el.getBoundingClientRect());
    const empty = grid.reduce((t, v) => t + (v ? 0 : 1), 0) / grid.length;
    return { value: Math.round(empty * 1000) / 1000, evidence: [`${Math.round(empty * 100)}% of the first screen holds no text, image or control`] };
  });
  rule('h8.text-density', () => {
    let words = 0;
    for (const t of foldText) {
      const all = t.nodes.reduce((s, n) => s + (n.data.match(/\S+/g) ?? []).length, 0);
      const r = t.r, frac = r.height > 0 ? Math.max(0, Math.min(r.bottom, H) - Math.max(r.top, 0)) / r.height : 1;
      words += all * Math.min(1, frac);
    }
    return { value: Math.round(words), evidence: [`about ${Math.round(words)} words on the first ${W}×${H}px`] };
  });
  rule('h8.cta-competition', () => {
    const page = backdrop(document.body) ?? [255, 255, 255, 1];
    const loud = buttonLike.filter((b) => {
      const r = b.getBoundingClientRect();
      if (!inFold(r) || r.width * r.height < 1200) return false;
      const bg = rgba(css(b).backgroundColor);
      if (!bg || bg[3] < 0.5) return false;
      const behind = backdrop(b.parentElement) ?? page;
      const c = contrast(over(bg, behind), behind);
      return c >= 3 || (sat(bg) > 0.35 && c >= 1.5);
    });
    return { value: loud.length, evidence: top(loud).map(say) };
  });
  rule('h8.grid-quality', () => {
    const units = new Set<Element>([...foldText.map((t) => blockOf(t.el)), ...foldMedia, ...foldControls]);
    if (units.size < 4) return null;
    const xs = new Set<number>(), ys = new Set<number>();
    for (const el of units) { const r = el.getBoundingClientRect(); xs.add(Math.round(r.left)).add(Math.round(r.right)); ys.add(Math.round(r.top)).add(Math.round(r.bottom)); }
    return { value: xs.size + ys.size, n: units.size, evidence: [`${xs.size} vertical and ${ys.size} horizontal lines over ${units.size} elements`] };
  });
  rule('h8.motion', () => {
    const moving = new Set<Element>();
    for (const a of document.getAnimations()) {
      if (a.playState !== 'running') continue;
      const timing = a.effect?.getComputedTiming();
      const target = (a.effect as KeyframeEffect | null)?.target;
      if (!timing || !(target instanceof Element) || !shown(target) || !inFold(target.getBoundingClientRect())) continue;
      if (timing.iterations === Infinity || Number(timing.endTime) > 5000) moving.add(target);
    }
    for (const v of Array.from(document.querySelectorAll('video'))) if (!v.paused && (v.loop || v.duration > 5) && shown(v) && inFold(v.getBoundingClientRect())) moving.add(v);
    const list = [...moving].filter((el, _i, l) => !l.some((o) => o !== el && o.contains(el)));
    return { value: list.length, evidence: top(list).map(say) };
  });
  rule('h8.false-floor', () => {
    // A first screen that ends in an empty band looks finished: visitors stop scrolling although the page goes on.
    // Content is text, images, media, controls and large background images; fixed and sticky layers do not scroll and
    // are left out. Measured at the top of the page.
    const pageH = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0);
    if (pageH < H * 1.5) return null;
    const y0 = scrollY;
    const floating = (el: Element) => { for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) { const p = css(e).position; if (p === 'fixed' || p === 'sticky') return true; } return false; };
    const boxes: { top: number; bottom: number; el: Element }[] = [];
    for (const el of all) {
      if (!shown(el)) continue;
      const s = css(el);
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n as Text).data.trim());
      const media = el.matches('img, video, canvas, iframe, picture, svg, input, select, textarea, button');
      const r = el.getBoundingClientRect();
      const bg = s.backgroundImage !== 'none' && r.width * r.height > 40000;
      if (!own && !media && !bg) continue;
      if (el.matches('svg *') || (media && r.width * r.height < 400) || floating(el)) continue;
      boxes.push({ top: r.top + y0, bottom: r.bottom + y0, el });
    }
    const lo = H * 0.92, hi = H * 1.12;
    const crossing = boxes.filter((b) => b.bottom > lo && b.top < hi);
    const below = boxes.some((b) => b.top >= hi);
    if (!below) return null;
    if (crossing.length) return { value: 0, evidence: [`${say(crossing[0].el)} reaches across the bottom of the first screen`] };
    const above = boxes.filter((b) => b.bottom <= lo).sort((a, b) => b.bottom - a.bottom)[0];
    const next = boxes.filter((b) => b.top >= hi).sort((a, b) => a.top - b.top)[0];
    return { value: 1, regions: [[0, Math.round(above?.bottom ?? 0), W, Math.round(next.top - (above?.bottom ?? 0))]], evidence: [`nothing between ${Math.round(above?.bottom ?? 0)}px and ${Math.round(next.top)}px: the first screen (${H}px) ends in empty space and the page goes on to ${Math.round(pageH)}px`] };
  });
  rule('h8.overlays', () => {
    const fixed = all.filter((el) => shown(el) && isLayer(el) && inFold(el.getBoundingClientRect())).filter((el, _i, l) => !l.some((o) => o !== el && o.contains(el)));
    const cols = 40, rows = 80, cw = W / cols, ch = H / rows;
    const grid = new Uint8Array(cols * rows);
    const counted: string[] = [];
    for (const el of fixed) {
      const r = el.getBoundingClientRect();
      const bar = r.height < H * 0.15; // headers, footers and floating bars, at any distance from the edge
      if (bar || (rgba(css(el).backgroundColor)?.[3] ?? 0) < 0.05 && !el.querySelector('img, video, iframe') && foldArea(r) > W * H * 0.9) continue; // bars, and transparent full-screen wrappers
      counted.push(`${say(el)} covers ${Math.round((foldArea(r) / (W * H)) * 100)}%`);
      for (let i = Math.max(0, Math.floor(r.left / cw)); i < Math.min(cols, Math.ceil(r.right / cw)); i++)
        for (let j = Math.max(0, Math.floor(r.top / ch)); j < Math.min(rows, Math.ceil(r.bottom / ch)); j++) grid[j * cols + i] = 1;
    }
    const covered = grid.reduce((t, v) => t + v, 0) / grid.length;
    return { value: Math.round(covered * 1000) / 1000, evidence: counted.length ? top(counted) : ['nothing covers the first screen'] };
  });

  // ── H10
  rule('h10.help', () => {
    const words = /help|support|faq|docs|documentation|guide|manual|handbook|belgeler|dokümantasyon|kılavuz|rehber|contact|yardım|destek|sss|sıkça sorulan|iletişim|bize ulaşın|hilfe|kontakt|aide|assistance|ayuda|contacto|soporte|customer service|müşteri hizmetleri/i;
    const found = links.find((a) => words.test(nameOf(a)) || /^(mailto|tel):/i.test(a.getAttribute('href') ?? '') || /\/(help|support|faq|docs?|documentation|guide|contact|iletisim|yardim|destek|sss)\b/i.test(urlOf(a)?.pathname ?? ''))
      ?? document.querySelector('iframe[src*=intercom], iframe[src*=zendesk], iframe[src*=drift], iframe[src*=crisp], iframe[src*=tawk], iframe[title*=chat i], [id*=intercom], [class*=crisp-client]');
    return { value: found ? 1 : 0, evidence: [found ? say(found) : 'no help, support or contact route found'] };
  });

  // ── Legibility
  // The nearest text colour that passes: the same hue moved towards black or white until the ratio is met, so a fix can be applied as it stands.
  const lumOf = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratioOf = (a: number[], b: number[]) => { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const passing = (fg: number[], bg: number[], need: number): string | null => {
    const towards = (t: number, white: boolean) => fg.map((v) => (white ? v + (255 - v) * t : v * (1 - t)));
    let best: number[] | null = null, cost = Infinity;
    for (const white of [false, true]) {
      if (ratioOf(towards(1, white), bg) < need) continue;
      let lo = 0, hi = 1;
      for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (ratioOf(towards(m, white), bg) >= need) hi = m; else lo = m; }
      if (hi < cost) { cost = hi; best = towards(hi, white); }
    }
    return best && hex([best[0], best[1], best[2], 1]);
  };
  const rgbOfHex = (h: string) => { const v = h.replace('#', ''); const full = v.length === 3 ? v.split('').map((c) => c + c).join('') : v.slice(0, 6); return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)); };
  rule('l.contrast', () => {
    const r = axeShare('color-contrast');
    // Text with no letters or digits (rules, decoration) says nothing in a language: WCAG's contrast minimum does not
    // cover it, so a page with only such text passes rather than having nothing to check.
    if (!r && textItems.length && textItems.every((t) => !/[\p{L}\p{N}]/u.test(t.nodes.map((n) => n.data).join('')))) return { value: 0, n: 0, evidence: ['the only visible text has no letters or digits, which the contrast minimum does not cover'] };
    if (!r) return r;
    const { fail } = axeRule('color-contrast');
    const fixes = (fail?.nodes ?? []).slice(0, 6).flatMap((n) => {
      const m = /contrast of ([\d.]+) \(foreground color: (#[0-9a-f]{3,8}), background color: (#[0-9a-f]{3,8}).*?Expected contrast ratio of ([\d.]+):1/i.exec(n.failureSummary ?? '');
      if (!m) return [];
      const to = passing(rgbOfHex(m[2]), rgbOfHex(m[3]), Number(m[4]) + 0.05);
      return to ? [`${n.target.join(' ')}: ${m[2]} on ${m[3]} is ${Number(m[1]).toFixed(2)}:1, needs ${m[4]}:1. Use color: ${to} (${ratioOf(rgbOfHex(to), rgbOfHex(m[3])).toFixed(2)}:1)`] : [];
    });
    return fixes.length ? { ...r, evidence: [...fixes, ...r.evidence.filter((e) => !/foreground color/.test(e))] } : r;
  });
  // What axe could not decide on the first screen: the host reads the pixels behind it from a screenshot.
  const contrastUnsure: ContrastUnsure[] = [];
  if (at === 'desktop' && axe) {
    for (const n of (axe.incomplete.find((x) => x.id === 'color-contrast')?.nodes ?? []).slice(0, 40)) {
      try {
        const sel = n.target.filter((t) => typeof t === 'string').join(' ');
        const el = sel ? document.querySelector(sel) : null;
        if (!el || !shown(el) || el.closest('svg')) continue; // SVG text is outside this rule, as in W3C ACT
        // The box the glyphs occupy, not the whole block: the background that matters is behind the letters.
        const range = document.createRange(); range.selectNodeContents(el);
        const r = range.getBoundingClientRect().width ? range.getBoundingClientRect() : el.getBoundingClientRect();
        if (!inFold(r)) continue;
        // Text under another element (a popup, a search box) is covered, not low in contrast: h8.overlays covers that.
        const front = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!front || !(el === front || el.contains(front) || front.contains(el))) continue;
        const s = css(el), c = rgba(s.color);
        if (!c || c[3] < 0.5) continue;
        const size = parseFloat(s.fontSize), bold = parseInt(s.fontWeight) >= 700;
        el.setAttribute('data-lbx-cu', String(contrastUnsure.length));
        contrastUnsure.push({ box: [Math.max(0, r.left), Math.max(0, r.top), Math.min(r.width, W - Math.max(0, r.left)), Math.min(r.height, H - Math.max(0, r.top))], color: [c[0], c[1], c[2]], need: size >= 24 || (bold && size >= 18.66) ? 3 : 4.5, say: say(el) });
      } catch { /* selector in a frame or shadow root */ }
    }
  }
  // Running text: paragraphs and list items, and sentence-length text set straight in a div or span, as many sites do.
  const paragraphs = textItems.filter((t) => (t.el.closest('p, li, dd, blockquote, td, article') || (t.el.matches('div, span') && t.chars >= 60 && /[.!?]/.test(t.el.textContent ?? ''))) && !t.el.closest('nav, header, footer, button, label, [role=navigation], [role=button]'));
  rule('l.body-size', () => {
    const total = paragraphs.reduce((s, t) => s + t.chars, 0);
    if (total < 200) return null;
    const small = paragraphs.filter((t) => parseFloat(t.s.fontSize) < 14);
    return { value: small.reduce((s, t) => s + t.chars, 0) / total, n: total, evidence: top(small.sort((a, b) => b.chars - a.chars)).map((t) => `${say(t.el)} ${parseFloat(t.s.fontSize)}px. Use font-size: 16px`) };
  });
  const lineHeight = (s: CSSStyleDeclaration) => (s.lineHeight === 'normal' ? parseFloat(s.fontSize) * 1.2 : parseFloat(s.lineHeight));
  // Headings that wrap: their lines and last line, read from the text's own line boxes.
  const headingLines = all.filter((e) => /^H[1-4]$/.test(e.tagName) && shown(e)).slice(0, 60).map((h) => {
    const range = document.createRange(); range.selectNodeContents(h);
    const rects = Array.from(range.getClientRects()).filter((r) => r.width > 1 && r.height > 1);
    const tops = [...new Set(rects.map((r) => Math.round(r.top)))].sort((a, b) => a - b);
    return { h, s: css(h), lines: tops.length, last: tops.length ? rects.filter((r) => Math.round(r.top) === tops[tops.length - 1]).reduce((w, r) => w + r.width, 0) : 0, width: h.getBoundingClientRect().width };
  });
  rule('l.heading-leading', () => {
    const multi = headingLines.filter((x) => x.lines >= 2);
    if (!multi.length) return null;
    const tight = multi.filter((x) => lineHeight(x.s) / parseFloat(x.s.fontSize) < 0.99);
    return { value: tight.length / multi.length, n: multi.length, evidence: top(tight).map((x) => `${say(x.h)} line height ${(lineHeight(x.s) / parseFloat(x.s.fontSize)).toFixed(2)} over ${x.lines} lines. Use line-height: 1.15`) };
  });
  rule('l.straggler', () => {
    const multi = headingLines.filter((x) => x.lines >= 2);
    if (!multi.length) return null;
    const lone = multi.filter((x) => { const words = clean((x.h as HTMLElement).innerText ?? '').split(' '); return words.length >= 3 && x.last < x.width * 0.25 && !/\s/.test(clean(words[words.length - 1])); });
    return { value: lone.length, n: multi.length, evidence: top(lone).map((x) => `${say(x.h)} ends with a word alone on its last line`) };
  });
  rule('l.ui-text-size', () => {
    // Labels, buttons, navigation and field text: the words people act on.
    const ui = textItems.filter((t) => t.el.closest('button, [role=button], a, label, nav, [role=tab], [role=menuitem], select, legend, th') && t.chars >= 2 && !t.el.closest('sup, sub, footer small, [aria-hidden=true]'));
    const total = ui.reduce((s, t) => s + t.chars, 0);
    if (total < 40) return null;
    const small = ui.filter((t) => parseFloat(t.s.fontSize) < 12);
    return { value: small.reduce((s, t) => s + t.chars, 0) / total, n: ui.length, evidence: top(small.sort((a, b) => b.chars - a.chars)).map((t) => `${say(t.el)} ${parseFloat(t.s.fontSize)}px. Use font-size: 12px or more`) };
  });
  const prose = all.filter((e) => e.matches('p, dd, blockquote, li') && !e.querySelector('p, ul, ol, div') && shown(e) && !e.closest('nav, header, footer, [role=navigation]'))
    .map((el) => ({ el, s: css(el), chars: clean((el as HTMLElement).innerText ?? '').length, r: el.getBoundingClientRect() })).filter((p) => p.chars >= 80);
  rule('l.line-height', () => {
    const total = prose.reduce((t, p) => t + p.chars, 0);
    if (total < 300) return null;
    const bad = prose.filter((p) => lineHeight(p.s) / parseFloat(p.s.fontSize) < 1.3);
    return { value: bad.reduce((t, p) => t + p.chars, 0) / total, n: total, evidence: top(bad).map((p) => `${say(p.el)} line height ${(lineHeight(p.s) / parseFloat(p.s.fontSize)).toFixed(2)}. Use line-height: 1.5`) };
  });
  rule('l.line-length', () => {
    const multi = prose.map((p) => ({ ...p, lines: Math.round(p.r.height / lineHeight(p.s)) })).filter((p) => p.lines >= 2);
    const total = multi.reduce((t, p) => t + p.chars, 0);
    if (total < 300) return null;
    const bad = multi.filter((p) => p.chars / p.lines > 80);
    return { value: bad.reduce((t, p) => t + p.chars, 0) / total, n: total, evidence: top(bad).map((p) => `${say(p.el)} about ${Math.round(p.chars / p.lines)} characters a line. Use max-width: 70ch`) };
  });

  rule('l.justified', () => {
    // Justified text in left-to-right scripts opens uneven gaps between words ("rivers").
    if (/^(ar|fa|ur|he|zh|ja|ko|th)\b/i.test(document.documentElement.lang)) return null;
    const total = prose.reduce((t, p) => t + p.chars, 0);
    if (total < 300) return null;
    const bad = prose.filter((p) => /^justify/.test(p.s.textAlign));
    return { value: bad.reduce((t, p) => t + p.chars, 0) / total, n: total, evidence: top(bad).map((p) => `${say(p.el)} is justified. Use text-align: start`) };
  });
  rule('l.all-caps', () => {
    const total = prose.reduce((t, p) => t + p.chars, 0);
    if (total < 300) return null;
    const caps = (p: (typeof prose)[number]) => {
      if (p.s.textTransform === 'uppercase') return true;
      const letters = ((p.el as HTMLElement).innerText ?? '').replace(/[^\p{L}]/gu, '');
      return letters.length >= 40 && letters.replace(/[^\p{Lu}]/gu, '').length / letters.length > 0.8;
    };
    const bad = prose.filter(caps);
    return { value: bad.reduce((t, p) => t + p.chars, 0) / total, n: total, evidence: top(bad).map((p) => `${say(p.el)} is set in capitals. Use text-transform: none, or retype it in sentence case`) };
  });
  rule('l.text-clipped', () => {
    // Text cut off by a box that hides its overflow, without an ellipsis or a line clamp that shows it was meant.
    const clips = (el: Element) => { const s = css(el); return /hidden|clip/.test(s.overflowX + s.overflowY); };
    const cand = textItems.filter((t) => t.chars >= 3 && t.r.width > 0);
    if (!cand.length) return null;
    const bad: string[] = [];
    for (const t of cand) {
      for (let el: Element | null = t.el, i = 0; el && i < 3; el = el.parentElement, i++) {
        if (!(el instanceof HTMLElement) || !clips(el)) continue;
        const s = css(el);
        const meant = s.textOverflow === 'ellipsis' || (s.webkitLineClamp && s.webkitLineClamp !== 'none') || el.matches('[aria-hidden=true], .sr-only, .visually-hidden') || el.clientWidth < 4 || el.clientHeight < 4;
        if (meant) break;
        if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2) {
          // Where the text itself runs, not its element: a block's box is the clipping box.
          const r = el.getBoundingClientRect(), range = document.createRange();
          range.selectNodeContents(t.nodes[0]);
          const tr = range.getBoundingClientRect();
          // Only text that starts inside the box and runs past its edge: a slide parked wholly outside is a carousel.
          const starts = tr.left >= r.left - 2 && tr.top >= r.top - 2 && tr.left < r.right && tr.top < r.bottom;
          if (starts && (tr.right > r.right + 2 || tr.bottom > r.bottom + 2)) { bad.push(`${say(t.el)} is cut off by ${say(el)}`); }
          break;
        }
      }
    }
    return { value: bad.length / cand.length, n: cand.length, evidence: top(bad) };
  });

  rule('l.text-overlap', () => {
    // Lines of text drawn over other lines: each text node's line boxes against every other node's, on the first two screens.
    const lines: { el: Element; r: DOMRect }[] = [];
    // A line is only drawn inside the boxes of ancestors that hide their overflow (a ticker scrolling under a button is clipped, not overlapping).
    const clipOf = (el: Element) => {
      let x0 = -Infinity, y0 = -Infinity, x1 = Infinity, y1 = Infinity;
      for (let p = el.parentElement, i = 0; p && i < 8; p = p.parentElement, i++) {
        const st = css(p);
        if (!/hidden|clip|auto|scroll/.test(st.overflowX + st.overflowY)) continue;
        const r = p.getBoundingClientRect();
        x0 = Math.max(x0, r.left); y0 = Math.max(y0, r.top); x1 = Math.min(x1, r.right); y1 = Math.min(y1, r.bottom);
      }
      return { x0, y0, x1, y1 };
    };
    for (const t of textItems) {
      if (t.r.top > H * 2 || t.r.bottom < 0 || parseFloat(t.s.opacity) === 0) continue;
      const c = clipOf(t.el);
      for (const n of t.nodes) {
        if (!n.data.trim()) continue;
        const range = document.createRange(); range.selectNodeContents(n);
        for (const q of Array.from(range.getClientRects())) {
          const r = new DOMRect(Math.max(q.left, c.x0), Math.max(q.top, c.y0), 0, 0);
          r.width = Math.min(q.right, c.x1) - r.x; r.height = Math.min(q.bottom, c.y1) - r.y;
          if (r.width > 4 && r.height > 4) lines.push({ el: t.el, r });
        }
      }
      if (lines.length > 1500) break;
    }
    if (lines.length < 10) return null;
    const hit = new Set<Element>(), pairs: string[] = [];
    for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
      const a = lines[i], b = lines[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w <= 0 || h <= 0) continue;
      const small = Math.min(a.r.width * a.r.height, b.r.width * b.r.height);
      if ((w * h) / small < 0.3) continue;
      // Text that is hidden behind an opaque box is not drawn over: only count when both lines are what a point in the overlap shows.
      const top = document.elementFromPoint(Math.max(a.r.left, b.r.left) + w / 2, Math.max(a.r.top, b.r.top) + h / 2);
      if (!top || !(a.el.contains(top) || top.contains(a.el) || b.el.contains(top) || top.contains(b.el))) continue;
      // A layer with its own background covers what is under it (cookie bars, sticky headers): that is h8.overlays, not
      // text drawn over text. Only a see-through upper text counts.
      const upper = a.el.contains(top) || top.contains(a.el) ? a.el : b.el, lower = upper === a.el ? b.el : a.el;
      let covers = false;
      for (let p: Element | null = upper; p && !p.contains(lower); p = p.parentElement) {
        const st = css(p);
        if (/fixed|sticky/.test(st.position) || (rgba(st.backgroundColor)?.[3] ?? 0) > 0.5 || st.backgroundImage !== 'none') { covers = true; break; }
      }
      if (covers) continue;
      if (!hit.has(a.el) || !hit.has(b.el)) pairs.push(`${say(a.el)} overlaps ${say(b.el)}`);
      hit.add(a.el); hit.add(b.el);
    }
    const items = new Set(lines.map((l) => l.el)).size;
    return { value: hit.size / items, n: items, evidence: top(pairs) };
  });

  // ── Deceptive patterns
  const accept = /^(accept( all)?( cookies)?|allow( all)?( cookies)?|agree|i agree|ok(ay)?|got it|kabul( et)?|tümünü kabul et|hepsini kabul et|onayla|izin ver|tamam|anladım|alle akzeptieren|akzeptieren|tout accepter|aceptar( todo)?)\b/i;
  const reject = /\b(reject|decline|deny|refuse|necessary only|only (necessary|essential)|essential only|continue without|reddet|tümünü reddet|kabul etme|sadece (gerekli|zorunlu)|zorunlu olanlar|ablehnen|alle ablehnen|tout refuser|refuser|rechazar)\b/i;
  rule('d.cookie-reject', () => {
    const banners = all.filter((el) => {
      if (!shown(el) || !(isLayer(el) || css(el).position === 'sticky' || el.matches('dialog[open], [role=dialog], [aria-modal=true]'))) return false;
      const t = ((el as HTMLElement).innerText ?? '').slice(0, 3000);
      return /cookie|çerez|consent|onay|tracking|gizlilik|privacy|datenschutz/i.test(t) && el.querySelector('button, [role=button], a, input[type=button], input[type=submit]');
    });
    const outer = banners.filter((b) => !banners.some((o) => o !== b && o.contains(b)));
    if (!outer.length) return null;
    const ctrls = outer.flatMap((b) => Array.from(b.querySelectorAll<HTMLElement>('button, [role=button], a, input[type=button], input[type=submit]')).filter((c) => shown(c)));
    const label = (c: HTMLElement) => clean(c instanceof HTMLInputElement ? c.value : c.innerText || c.getAttribute('aria-label') || '');
    const acc = ctrls.find((c) => accept.test(label(c)));
    if (!acc) return null;
    const rej = ctrls.find((c) => reject.test(label(c)));
    if (!rej) return { value: 0, evidence: [`${say(acc)} has no reject or "necessary only" button beside it on the first layer`] };
    const area = (c: Element) => { const r = c.getBoundingClientRect(); return r.width * r.height; };
    const filled = (c: Element) => (rgba(css(c).backgroundColor)?.[3] ?? 0) > 0.5;
    const weaker = area(rej) < area(acc) * 0.5 || (filled(acc) && !filled(rej) && !(parseFloat(css(rej).borderTopWidth) >= 1));
    return { value: weaker ? 0.5 : 1, evidence: [weaker ? `${say(rej)} is visibly weaker than ${say(acc)}` : `${say(rej)} sits beside ${say(acc)} with comparable weight`] };
  });
  rule('d.preselected', () => {
    const boxes = fields.filter((f) => f instanceof HTMLInputElement && f.type === 'checkbox');
    if (!boxes.length) return null;
    const marketing = /newsletter|bülten|offers?|promotion|kampanya|fırsat|marketing|pazarlama|ticari ileti|elektronik ileti|partners?|third part|üçüncü|sms|e-?posta (almak|gönderil)|haber(dar)? (olmak|ol)|iletişim izni|updates|special deals/i;
    const bad = boxes.filter((b) => (b as HTMLInputElement).checked && b.defaultChecked !== false && marketing.test(hint(b) + ' ' + clean(b.closest('label, li, p, div')?.textContent ?? '').slice(0, 200)));
    return { value: bad.length, n: boxes.length, evidence: top(bad).map((b) => `${say(b.closest('label') ?? b)} is ticked before the visitor touches it`) };
  });
  rule('d.confirmshaming', () => {
    const shame = /^(no|nope|hayır|vazgeç)\b[^.!]{0,12}[,.!]?\s.*\b(i('| a)?m not|i don'?t|i do not|i'?d rather|i prefer|i hate|istemiyorum|sevmiyorum|ilgilenmiyorum|kaçırmak istiyorum|tam fiyat|full price)\b/i;
    // Dismiss links are often plain text with a click handler, not a link or a button.
    const cand = all.filter((el) => el.matches('a, button, [role=button], [onclick]') && shown(el));
    const bad = cand.filter((el) => { const t = clean((el as HTMLElement).innerText ?? ''); return t.length >= 15 && t.length <= 120 && shame.test(t); });
    return { value: bad.length, n: cand.length, evidence: top(bad).map(say) };
  });
  // Countdown timers: clock-like text that changes within a second and a bit.
  const clocks = textItems.filter((t) => /\b\d{1,2}:\d{2}(:\d{2})?\b/.test(t.nodes.map((n) => n.data).join(' '))).slice(0, 50).map((t) => ({ t, before: t.el.textContent ?? '' }));
  if (clocks.length && want.has('d.urgency')) await new Promise((r) => setTimeout(r, 1100));
  // Re-read the element, not its old text nodes: setting textContent replaces them.
  const ticking = clocks.filter((c) => c.t.el.isConnected && (c.t.el.textContent ?? '') !== c.before);
  rule('d.urgency', () => {
    const scarcity = /\b(only \d+ (left|remaining)|\d+ left in stock|selling fast|almost gone|last chance|\d+ (people|others) (are )?(viewing|looking|watching)|in \d+ (carts|baskets)|son \d+ (ürün|adet)|stokta (sadece|son) \d+|tükenmek üzere|\d+ kişi (bakıyor|inceliyor|görüntülüyor)|son fırsat)\b/i;
    const msgs = [...ticking.map((c) => `${say(c.t.el)} counts down`), ...textItems.filter((t) => scarcity.test(t.nodes.map((n) => n.data).join(' '))).map((t) => say(t.el))];
    return { value: msgs.length, evidence: top(msgs) };
  });

  // ── Performance
  rule('p.lcp', () => {
    type Lcp = PerformanceEntry & { element?: Element; size?: number };
    // Candidates count until 5 s after the load event, as a lab trace ends once the page has been quiet for a while:
    // a larger element drawn later (the next slide of a carousel, content swapped in on a timer) is not the main content
    // arriving, and a visitor would usually have scrolled or tapped by then, which ends LCP in the browser.
    const loaded = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.loadEventEnd ?? 0;
    const window_ = loaded > 0 ? loaded + 5000 : Infinity;
    const inTime = (lcpEntries as Lcp[]).filter((e) => e.startTime <= window_);
    const last = inTime[inTime.length - 1] ?? (lcpEntries[0] as Lcp | undefined);
    if (!last) return null;
    const late = (lcpEntries as Lcp[]).filter((e) => e.startTime > window_);
    const evidence = [`${last.element ? say(last.element) : 'the largest element'} drawn at ${Math.round(last.startTime)} ms (one load on slow 4G with a CPU four times slower)`];
    if (late.length) { const l = late[late.length - 1]; evidence.push(`${l.element ? say(l.element) : 'a larger element'} drawn later, at ${Math.round(l.startTime)} ms, more than 5 s after the load event, is left out`); }
    return { value: Math.round(last.startTime / 10) / 100, evidence };
  });
  rule('p.cls', () => {
    // Largest session window: shifts less than 1 s apart, at most 5 s long, without recent input.
    const shifts = (shiftEntries as (PerformanceEntry & { value: number; hadRecentInput: boolean; sources?: { node?: Node }[] })[]).filter((e) => !e.hadRecentInput);
    let best = 0, cur = 0, start = 0, prev = -Infinity;
    const movers = new Map<Element, number>();
    for (const e of shifts) {
      if (e.startTime - prev > 1000 || e.startTime - start > 5000) { cur = 0; start = e.startTime; }
      cur += e.value; prev = e.startTime; best = Math.max(best, cur);
      for (const s of e.sources ?? []) if (s.node instanceof Element) movers.set(s.node, (movers.get(s.node) ?? 0) + e.value);
    }
    return { value: Math.round(best * 1000) / 1000, n: shifts.length, evidence: [...movers].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([el, v]) => `${say(el)} moved (${v.toFixed(3)})`) };
  });
  rule('p.blocking', () => {
    const recorded = (window as unknown as { __lbxLong?: { startTime: number; duration: number }[] }).__lbxLong;
    if (!recorded && !longTasks.length) return null; // loaded before anyone was listening: nothing to say
    const tasks = (recorded ?? longTasks).filter((t) => t.startTime < t0);
    const tbt = tasks.reduce((sum, t) => sum + Math.max(0, t.duration - 50), 0);
    return { value: Math.round(tbt), n: tasks.length, evidence: [`${tasks.length} long task${tasks.length === 1 ? '' : 's'} during load, longest ${Math.round(Math.max(0, ...tasks.map((t) => t.duration)))} ms (one load on slow 4G with a CPU four times slower)`] };
  });

  // ── Trust and credibility
  const anchors = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href]'));
  const linkTo = (words: RegExp, paths: RegExp) => anchors.find((a) => words.test(clean(a.textContent ?? '') + ' ' + (a.getAttribute('aria-label') ?? '')) || paths.test(urlOf(a)?.pathname ?? ''));
  rule('t.contact', () => {
    const page = linkTo(/contact|iletişim|bize ulaşın|kontakt|contacto|nous contacter/i, /\/(contact|iletisim|contact-us|kontakt|contacto)\b/i);
    const direct = anchors.find((a) => /^(mailto|tel):/i.test(a.getAttribute('href') ?? ''));
    const address = document.querySelector('address') ?? textItems.find((t) => /\b(street|st\.|avenue|road|cad(desi)?\.?|sok(ak|\.)|mah(allesi|\.)|no ?: ?\d+|posta kodu|\d{5} [A-ZÇĞİÖŞÜ][a-zçğıöşü]+)\b/.test(t.nodes.map((n) => n.data).join(' ')))?.el;
    const found = page ?? direct ?? address;
    return { value: found ? 1 : 0, evidence: [found ? `${say(found as Element)}` : 'no contact page, email, phone or address found'] };
  });
  rule('t.about', () => {
    const a = linkTo(/about|hakkımızda|hakkında|kurumsal|biz kimiz|who we are|our team|ekibimiz|company|über uns|à propos|quiénes somos|من نحن|عن |אודות|درباره/i, /\/(about|hakkimizda|hakkinda|kurumsal|company|team|ueber-uns|a-propos)/i);
    return { value: a ? 1 : 0, evidence: [a ? say(a) : 'no about or company page link found'] };
  });
  rule('t.privacy', () => {
    const a = linkTo(/privacy|gizlilik|kvkk|kişisel veri|aydınlatma metni|datenschutz|confidentialité|privacidad/i, /\/(privacy|gizlilik|kvkk|datenschutz|privacidad|confidentialite)/i);
    return { value: a ? 1 : 0, evidence: [a ? say(a) : 'no privacy notice link found'] };
  });
  rule('t.https', () => {
    if (/^(localhost|127\.|\[::1\])|\.(localhost|test)$/.test(location.hostname) || location.protocol === 'file:') return null;
    return { value: location.protocol === 'https:' ? 1 : 0, evidence: [location.protocol] };
  });
  rule('t.freshness', () => {
    const now = new Date().getFullYear();
    let newest = 0, where: Element | null = null;
    for (const t of textItems) for (const m of t.nodes.map((n) => n.data).join(' ').matchAll(/\b(19[9]\d|20\d\d)\b/g)) { const y = +m[1]; if (y <= now && y > newest) { newest = y; where = t.el; } }
    if (!newest) return null;
    return { value: now - newest, evidence: [`newest year on the page: ${newest}${where ? ` in ${say(where)}` : ''}`] };
  });

  // ── Agent experience: what a browser agent reads (the accessibility tree) and what it can act on.
  const ROLE_CONTROL = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=checkbox], [role=radio], [role=switch], [role=tab], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option], [role=combobox], [role=textbox], [role=searchbox], [role=slider], [role=spinbutton], [contenteditable=true]';
  /**
   * Accessible name, simplified from Accessible Name and Description Computation 1.2: aria-labelledby, aria-label, then
   * by kind. Fields (input, select, textarea and the textbox-like roles) take their name from labels, never from what
   * they contain; buttons, links and the other roles that allow it take it from their content.
   */
  const NO_NAME_FROM_CONTENT = /^(textbox|searchbox|combobox|listbox|slider|spinbutton)$/;
  /**
   * Name from content when innerText has none: innerText is empty for content that content-visibility skips (off
   * screen) and leaves out CSS generated content, both of which the accessibility tree keeps. Walks the subtree,
   * leaving out display:none, visibility:hidden and aria-hidden parts, and adds ::before and ::after strings. Icon-font
   * glyphs (private use characters) are not a name: Chrome puts the glyph in the name, but it reads as nothing.
   */
  const pseudo = (n: Element, which: '::before' | '::after') => {
    const c = getComputedStyle(n, which).content;
    if (!c || c === 'none' || c === 'normal') return '';
    const strings = [...c.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1].replace(/\\(.)/g, '$1')).join('');
    // Only quoted strings: Chrome's accessibility tree leaves counter() values out of the name.
    return strings;
  };
  const nameFromContent = (el: Element): string => {
    const walk = (n: Node): string => {
      if (n.nodeType === Node.TEXT_NODE) return (n as Text).data;
      if (n.nodeType !== Node.ELEMENT_NODE) return '';
      const e = n as Element;
      if (e !== el && e.getAttribute('aria-hidden') === 'true') return '';
      const cs = getComputedStyle(e);
      if (cs.display === 'none') return '';
      const own = e !== el && e.getAttribute('aria-label');
      if (own && clean(own)) return ` ${own} `;
      if (e instanceof HTMLImageElement) return ` ${e.alt ?? ''} `;
      const inner = cs.visibility === 'hidden' ? Array.from(e.children).map(walk).join('') : Array.from(e.childNodes).map(walk).join('');
      return cs.visibility === 'hidden' ? inner : `${pseudo(e, '::before')}${inner}${pseudo(e, '::after')}`;
    };
    return clean(walk(el).replace(/[-]/g, ''));
  };
  const accName = (el: Element): string => {
    const by = el.getAttribute('aria-labelledby');
    if (by) { const t = clean(by.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ')); if (t) return t; }
    const lab = el.getAttribute('aria-label'); if (lab && clean(lab)) return clean(lab);
    const role = el.getAttribute('role') ?? '';
    const field = el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !/^(submit|button|reset|image)$/.test(el.type)) || NO_NAME_FROM_CONTENT.test(role) || (el as HTMLElement).isContentEditable;
    // Every labelable element takes its name from its labels: a button (Radix renders checkboxes, switches and select
    // triggers as buttons, named by <label for>) as much as an input.
    const ls = Array.from((el as HTMLButtonElement).labels ?? []).map((l) => clean(l.textContent ?? '')).join(' ').trim(); if (ls) return ls;
    if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
      if (el instanceof HTMLInputElement) {
        if (/^(submit|button|reset)$/.test(el.type)) return clean(el.value) || (el.type === 'submit' ? 'Submit' : el.type === 'reset' ? 'Reset' : clean(el.title));
        if (el.type === 'image') return clean(el.alt || el.value || el.title);
      }
    }
    if (field) return clean(el.getAttribute('title') || el.getAttribute('placeholder') || '');
    const text = clean((el as HTMLElement).innerText ?? '') || nameFromContent(el); if (text) return text;
    const img = el.querySelector('img[alt]:not([alt=""]), svg[aria-label], [role=img][aria-label]'); if (img) return clean(img.getAttribute('alt') || img.getAttribute('aria-label') || '');
    const svgTitle = el.querySelector('svg title'); if (svgTitle && clean(svgTitle.textContent ?? '')) return clean(svgTitle.textContent ?? '');
    return clean(el.getAttribute('title') || '');
  };
  rule('a.control-names', () => {
    const shownCtrls = all.filter((el) => el.matches(ROLE_CONTROL) && shown(el));
    const ctrls = shownCtrls.filter((el) => !(el as HTMLElement).closest('[aria-hidden=true], [inert]'));
    // An open modal dialog that hides the rest of the page leaves only its own controls in the tree: measuring those
    // would describe the dialog, not the page.
    const modal = Array.from(document.querySelectorAll('[aria-modal=true], dialog[open]')).find((d) => shown(d) && (d.getAttribute('aria-modal') === 'true' || (d as HTMLDialogElement).matches(':modal')));
    const hiddenCount = shownCtrls.length - ctrls.length;
    if (modal && hiddenCount >= 3 && hiddenCount >= ctrls.length) throw new Error(`not measured: an open modal dialog (${say(modal)}) hid ${hiddenCount} of ${shownCtrls.length} controls from the accessibility tree when the page was measured`);
    if (ctrls.length < 3) return null;
    const bad = ctrls.filter((el) => !accName(el));
    return { value: bad.length / ctrls.length, n: ctrls.length, evidence: bad.length ? top(bad).map((el) => `${say(el)} has no accessible name`) : [`all ${ctrls.length} controls have an accessible name`] };
  });
  rule('a.semantic-controls', () => {
    // Clickable-looking elements (pointer cursor, outermost) that are neither a native control nor carry a control role:
    // in the accessibility tree they are plain text or groups, so an agent reading it does not see something to act on.
    let ok = 0;
    const bad: Element[] = [];
    for (const el of all) {
      if (!shown(el)) continue;
      if (el.matches(ROLE_CONTROL)) { ok++; continue; }
      if (css(el).cursor !== 'pointer' || (el.parentElement && css(el.parentElement).cursor === 'pointer')) continue;
      if (el.closest(ROLE_CONTROL) || el.querySelector(ROLE_CONTROL) || el.matches('label, iframe, video, audio')) continue;
      // Only what receives the click counts: when a real control lies on top at the element's centre (a card's link
      // stretched over its picture), the click reaches that control and the agent sees it.
      // Off screen, elementFromPoint cannot tell, so look for a control within six levels up whose box covers the centre.
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (cx >= 0 && cy >= 0 && cx < innerWidth && cy < innerHeight) {
        const hit = document.elementFromPoint(cx, cy);
        if (hit && !el.contains(hit) && hit !== el && hit.closest(ROLE_CONTROL)) continue;
      } else {
        let covered = false;
        for (let up = el.parentElement, i = 0; up && i < 6 && !covered; up = up.parentElement, i++) {
          covered = Array.from(up.querySelectorAll(ROLE_CONTROL)).some((c) => { if (el.contains(c)) return false; const q = c.getBoundingClientRect(); return q.left <= cx && q.right >= cx && q.top <= cy && q.bottom >= cy && q.width * q.height >= r.width * r.height * 0.5; });
        }
        if (covered) continue;
      }
      bad.push(el);
    }
    if (ok + bad.length < 5) return null;
    return { value: bad.length / (ok + bad.length), n: ok + bad.length, evidence: bad.length ? top(bad).map((el) => `${say(el)} looks clickable but has no control role`) : [`${ok} controls, none of them role-less`] };
  });
  rule('a.structured-data', () => {
    const types: string[] = [];
    let broken = 0;
    for (const sc of Array.from(document.querySelectorAll('script[type="application/ld+json"]'))) {
      try {
        const walk = (v: unknown): void => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') { const o = v as Record<string, unknown>; if (o['@type']) types.push(...([] as unknown[]).concat(o['@type']).map((t) => String(t).replace(/\/+$/, '').split(/[/#:]/).pop() ?? '')); for (const k of Object.keys(o)) if (k !== '@type' && k !== '@context') walk(o[k]); } };
        walk(JSON.parse(sc.textContent ?? ''));
      } catch { broken++; }
    }
    for (const el of Array.from(document.querySelectorAll('[itemscope][itemtype]'))) types.push(...(el.getAttribute('itemtype') ?? '').trim().split(/\s+/).map((t) => t.replace(/\/+$/, '').split(/[/#]/).pop() ?? ''));
    const uniq = [...new Set(types.filter(Boolean))];
    return { value: uniq.length, evidence: [uniq.length ? `schema.org types: ${uniq.slice(0, 8).join(', ')}` : 'no JSON-LD or microdata', ...(broken ? [`${broken} JSON-LD block${broken === 1 ? '' : 's'} could not be parsed`] : [])] };
  });

  // ── Internationalisation
  rule('i.direction', () => {
    const lang = (document.documentElement.lang || '').toLowerCase().split('-')[0];
    if (!/^(ar|he|fa|ur|ps|yi|dv|ckb)$/.test(lang)) return null;
    const rtl = document.documentElement.dir === 'rtl' || document.body?.dir === 'rtl' || css(document.body).direction === 'rtl';
    return { value: rtl ? 1 : 0, evidence: [rtl ? 'the page is set right to left' : `lang="${lang}" but the page runs left to right`] };
  });
  rule('i.expansion', () => {
    // Make each short label 40% longer for a moment, see whether it still fits, and put the text back.
    const ctrls = all.filter((el) => el.matches('button, [role=button], nav a, [role=tab], label') && shown(el) && el.getBoundingClientRect().top < H * 2).slice(0, 80);
    const cand = ctrls.map((el) => ({ el, nodes: Array.from(el.childNodes).filter((n): n is Text => n.nodeType === 3 && !!(n as Text).data.trim()) })).filter((c) => c.nodes.length && clean(c.nodes.map((n) => n.data).join('')).length >= 2);
    if (cand.length < 3) return null;
    const fits = (el: Element) => { const e = el as HTMLElement; return e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1; };
    const before = cand.map((c) => fits(c.el));
    const saved = cand.map((c) => c.nodes.map((n) => n.data));
    const bad: string[] = [];
    try {
      for (const c of cand) for (const n of c.nodes) { const extra = Math.max(1, Math.ceil(n.data.trim().length * 0.4)); n.data = n.data.replace(/(\S)(\s*)$/, `$1${'x'.repeat(extra)}$2`); }
      cand.forEach((c, i) => { if (before[i] && !fits(c.el)) bad.push(`${say(c.el)} no longer fits`); });
    } finally { cand.forEach((c, i) => c.nodes.forEach((n, j) => { n.data = saved[i][j]; })); }
    return { value: bad.length / cand.length, n: cand.length, evidence: top(bad) };
  });

  // ── Interaction cost and forms, reported
  rule('h7.fitts', () => {
    const main = buttonLike.filter((el) => { const r = el.getBoundingClientRect(); return inFold(r) && (rgba(css(el).backgroundColor)?.[3] ?? 0) > 0.5; }).sort((a, b) => { const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return rb.width * rb.height - ra.width * ra.height; })[0];
    if (!main) return null;
    const r = main.getBoundingClientRect();
    const d = Math.hypot(r.left + r.width / 2 - W / 2, r.top + r.height / 2 - H / 2), w = Math.min(r.width, r.height);
    return { value: Math.round(Math.log2(d / w + 1) * 100) / 100, evidence: [`${say(main)}: ${Math.round(d)}px from the centre, ${Math.round(w)}px across`] };
  });
  rule('h6.choices', () => {
    const lists = Array.from(document.querySelectorAll('nav ul, nav ol, [role=navigation] ul, [role=menubar], header ul')).map((l) => ({ l, n: l.querySelectorAll(':scope > li > a, :scope > li > button, :scope > a, :scope > [role=menuitem]').length })).filter((x) => x.n);
    if (!lists.length) return null;
    const big = lists.sort((a, b) => b.n - a.n)[0];
    return { value: big.n, evidence: [`${say(big.l)} lists ${big.n} items`] };
  });
  rule('h5.label-position', () => {
    const pairs = fields.filter((f) => shown(f) && !/^(checkbox|radio)$/.test((f as HTMLInputElement).type)).map((f) => ({ f, l: Array.from(f.labels ?? []).find((l) => shown(l) && !l.contains(f)) })).filter((p): p is { f: HTMLInputElement; l: HTMLLabelElement } => !!p.l);
    if (!pairs.length) return null;
    const above = pairs.filter(({ f, l }) => l.getBoundingClientRect().bottom <= f.getBoundingClientRect().top + 4);
    return { value: above.length / pairs.length, n: pairs.length, evidence: [`${above.length} of ${pairs.length} labels sit above their field`] };
  });
  rule('h5.form-length', () => {
    const forms = Array.from(document.forms).map((f) => ({ f, n: Array.from(f.elements).filter((e) => e.matches(fieldSel) && shown(e)).length })).filter((x) => x.n);
    if (!forms.length) return null;
    const big = forms.sort((a, b) => b.n - a.n)[0];
    return { value: big.n, evidence: [`${say(big.f)} has ${big.n} visible fields`] };
  });

  // ── last, because it moves focus
  rule('h1.focus-visible', () => {
    const before = document.activeElement as HTMLElement | null;
    const cand = all.filter((el): el is HTMLElement => el instanceof HTMLElement && el.matches('a[href], button:not([disabled]), input:not([type=hidden]):not([disabled]), select, textarea, summary, [tabindex]:not([tabindex="-1"])') && shown(el)).slice(0, 40);
    if (!cand.length) return null;
    const look = (el: Element) => {
      const s = getComputedStyle(el), a = getComputedStyle(el, '::after'), b = getComputedStyle(el, '::before'), p = el.parentElement ? getComputedStyle(el.parentElement) : null;
      return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.borderColor, s.backgroundColor, s.color, s.textDecorationLine, a.content, a.boxShadow, a.borderColor, a.opacity, b.boxShadow, b.opacity, p?.boxShadow, p?.outlineStyle].join('|');
    };
    let tested = 0, unfair = 0;
    const bad: Element[] = [];
    // Transitions would be read mid-way; switch them off for the length of the test.
    const still = document.createElement('style');
    still.textContent = '*, *::before, *::after { transition: none !important; }';
    document.head.appendChild(still);
    for (const el of cand) {
      const was = look(el);
      el.focus({ preventScroll: true });
      if (document.activeElement !== el || !el.matches(':focus-visible')) { unfair++; el.blur(); continue; } // styles keyed to :focus-visible would not show: not a fair test
      tested++;
      if (look(el) === was) bad.push(el);
      el.blur();
    }
    still.remove();
    if (before && before !== document.body) before.focus({ preventScroll: true }); else (document.activeElement as HTMLElement | null)?.blur?.();
    if (!tested) return null;
    return { value: 1 - bad.length / tested, n: tested, evidence: [...top(bad).map((el) => `${say(el)} shows no change on focus`), ...(unfair ? [`${unfair} controls left out: the browser would not show their keyboard focus style to a script (it does after a mouse click)`] : [])] };
  });

  // On a phone: when the main navigation's links are hidden, the menu button must show them. Clicked once, read, and
  // clicked again to put the page back; only buttons and in-page links are clicked, so nothing navigates away.
  if (want.has('h6.menu-opens')) {
    const navLinks = () => Array.from(document.querySelectorAll<HTMLAnchorElement>('nav a[href], header a[href], [role=navigation] a[href]')).filter((a) => clean(a.textContent ?? '').length > 1);
    const all0 = navLinks();
    // Read fresh each time: shown() caches, and the click changes what is visible.
    const visible = () => navLinks().filter((a) => { const r = a.getBoundingClientRect(); return r.width >= 2 && r.height >= 2 && (typeof a.checkVisibility !== 'function' || a.checkVisibility({ opacityProperty: true, visibilityProperty: true })); }).length;
    let raw: Raw | null = null;
    if (all0.length >= 3 && visible() < 2) {
      // A select's trigger (a language or country picker) also carries aria-expanded: clicking it would not show the menu.
      // An account or workspace dropdown is expandable too: the control that says it opens the menu or sidebar comes first.
      const says = (el: HTMLElement) => /menu|menü|navigation|☰|hamburger|nav|sidebar|drawer/i.test(`${nameOf(el)} ${typeof el.className === 'string' ? el.className : ''} ${el.id}`);
      const toggles = Array.from(document.querySelectorAll<HTMLElement>('button, [role=button], a[href^="#"], summary')).filter((el) => !el.matches('[role=combobox], [aria-haspopup=listbox]') && shown(el) && (el.getBoundingClientRect().top < 200 || !!el.closest('header, nav, [role=banner], [role=navigation]')) && (says(el) || el.hasAttribute('aria-expanded') || el.hasAttribute('aria-controls')));
      const toggle = toggles.find(says) ?? toggles.find((el) => el.getAttribute('aria-haspopup') !== 'menu') ?? toggles[0];
      if (!toggle) raw = { value: 0, evidence: [`${all0.length} navigation links are hidden at ${W}px wide and no menu button was found`] };
      else {
        toggle.click();
        await new Promise((r) => setTimeout(r, 400));
        const now = visible();
        toggle.click();
        await new Promise((r) => setTimeout(r, 200));
        raw = now >= 2 ? { value: 1, evidence: [`${say(toggle)} shows ${now} navigation links`] } : { value: 0, evidence: [`${say(toggle)} was clicked and the ${all0.length} hidden navigation links stayed hidden. Use a button with aria-expanded and aria-controls that shows the menu, and set aria-expanded to match`] };
      }
    }
    rule('h6.menu-opens', () => raw);
  }

  scrollTo({ top: sy, left: sx, behavior: 'instant' as ScrollBehavior });
  const uniq = (xs: string[], n: number) => [...new Set(xs.map((x) => clean(x).slice(0, 80)).filter(Boolean))].slice(0, n);
  const digest: Digest | undefined = at !== 'desktop' ? undefined : {
    title: document.title, lang: document.documentElement.lang,
    headings: uniq(all.filter((e) => /^H[1-6]$/.test(e.tagName) && shown(e)).map((e) => `${e.tagName.toLowerCase()}: ${(e as HTMLElement).innerText}`), 40),
    navigation: uniq(links.filter((a) => a.closest('nav, header, [role=navigation]')).map(nameOf), 60),
    buttons: uniq(all.filter((e) => e.matches('button, [role=button], input[type=submit], input[type=button]') && shown(e)).map(nameOf), 50),
    fields: uniq(fields.map((f) => [Array.from((f as HTMLInputElement).labels ?? []).map((l) => l.textContent).join(' '), f.getAttribute('placeholder') ?? '', f.getAttribute('aria-label') ?? '', `(${(f as HTMLInputElement).type || f.tagName.toLowerCase()}${f.hasAttribute('required') ? ', required' : ''})`].join(' ')), 40),
    firstScreen: clean(foldText.map((t) => t.nodes.map((n) => n.data).join(' ')).join(' · ')).slice(0, 2500),
  };
  const axeList = axe?.violations.map((v) => ({ id: v.id, impact: v.impact ?? '', help: v.help, nodes: v.nodes.length, where: v.nodes.slice(0, 4).map((n) => n.target.join(' ')) }));
  lastMarks = marks;
  return { ...(contrastUnsure.length ? { contrastUnsure } : {}), at, url: location.href, title: document.title, width: W, height: H, elements: document.getElementsByTagName('*').length, ms: Math.round(performance.now() - t0), values, errors, axe: axeList, axeVersion: axe?.testEngine.version, digest };
}
