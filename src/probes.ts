// Interaction probes: press Tab, click controls, press Escape, submit forms with invalid input, and watch what the page
// does. Node side only (puppeteer). What they guarantee, and the limits, are in docs/probe-safety.md. In short, the
// safety does not rest on recognising dangerous buttons: once a page has loaded, it can no longer reach the network
// at all, so whatever a probe clicks can only change the page in this throwaway browser context.
//   - from the first request, only GET, HEAD and OPTIONS requests are let through (no POST even while loading);
//   - once loaded ("armed"), every request is aborted, whatever its method, and the page is put offline;
//   - service workers cannot register, window.open is a no-op, forms and links cannot target a new tab, WebSocket and
//     data-channel sends are dropped, sendBeacon sends nothing; any new tab that still appears is closed at once;
//   - controls whose name suggests deleting, paying, ordering, subscribing, signing out and similar are not clicked;
//   - each probe runs in a fresh browser context, closed afterwards; alerts and prompts are dismissed.
import type { Browser, ElementHandle, Page } from 'puppeteer-core';
import { newContext, runSteps } from './session';
import type { Measured, Raw } from './measure';

/** A second layer only: the network guard is what keeps a probe harmless. Matched against lower-cased text with
 * Turkish casing folded (İ → i, I → ı → i). */
export const DANGER = /delete|remove|erase|\bsil\b|silin|kaldır|\bpay\b|payment|paypal|stripe|klarna|ödeme|öde\b|\bbuy\b|satın|\border\b|sipariş|checkout|purchase|transfer|withdraw|donate|bağış|subscribe|abone|unsubscribe|cancel|iptal|vazgeç|log[ _-]?out|log[ _-]?off|sign[ _-]?out|cikis|sign ?up|register|kayıt ol|üye ol|çıkış|oturumu kapat|deactivate|close account|hesab|reset|sıfırla|publish|yayınla|send|gönder|submit|confirm|onayla|approve|accept|kabul|book|rezerv|add to (cart|bag|basket)|sepete ekle|apply|başvur|follow|takip et|vote|oy ver|\blike\b|beğen|bid\b|teklif|revoke|disconnect|bağlantıyı kes/;
/** For forms the bar is lower: submitting is the point, and the network is already cut off. Only forms that delete,
 * pay, order, transfer or close something are left alone. */
export const FORM_DANGER = /delete|remove|erase|\bsil\b|silin|kaldır|\bpay\b|payment|paypal|stripe|klarna|ödeme|öde\b|\bbuy\b|satın|\border\b|sipariş|checkout|purchase|transfer|withdraw|donate|bağış|unsubscribe|deactivate|close account|hesab(ı|i) kapat|reset|sıfırla|publish|yayınla|revoke|bid\b|teklif/;
export const dangerous = (text: string) => DANGER.test(text.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFKD').replace(/\p{M}/gu, '')) || DANGER.test(text.toLowerCase());

export interface ProbeOutput { values: Measured; errors: Record<string, string>; blocked: string[]; errorTexts: string[] }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Gives up on a probe that runs too long; its rules are then reported as errors. */
const within = <T>(ms: number, p: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, rej) => { timer = setTimeout(() => rej(new Error(`took longer than ${ms / 1000} s`)), ms); });
  // The timer is cleared either way, so a finished audit does not keep the process alive.
  return Promise.race([p, limit]).finally(() => clearTimeout(timer));
};

/** Runs in every frame before the page's own scripts: take away the ways a page could reach out past the guard. */
const PRELUDE = `(() => {
  const note = (what) => { try { (window.__lbxStopped = window.__lbxStopped || []).push(what); } catch (e) {} };
  try { if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.reject(new Error('service workers are off while probing')); } catch (e) {}
  try { window.open = () => { note('window.open'); return null; }; } catch (e) {}
  try {
    // Sockets never connect while probing: a stand-in that accepts sends and drops them.
    const Stub = function (u) { note('websocket ' + u); this.readyState = 0; this.url = String(u); this.send = () => note('websocket send'); this.close = () => {}; this.addEventListener = () => {}; this.removeEventListener = () => {}; };
    Stub.CONNECTING = 0; Stub.OPEN = 1; Stub.CLOSING = 2; Stub.CLOSED = 3;
    window.WebSocket = Stub;
  } catch (e) {}
  try { if (window.RTCDataChannel) window.RTCDataChannel.prototype.send = function () { note('data channel send'); }; } catch (e) {}
  try { navigator.sendBeacon = () => { note('beacon'); return true; }; } catch (e) {}
  const keepHere = (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    const f = t.closest('form'); if (f && f.target && f.target !== '_self') f.target = '_self';
    const b = t.closest('[formtarget]'); if (b) b.removeAttribute('formtarget');
    const a = t.closest('a[target]'); if (a) a.removeAttribute('target');
  };
  document.addEventListener('click', keepHere, true);
  document.addEventListener('submit', keepHere, true);
})()`;

/** Responses of the first load of a run, served to every later copy: the copies load from memory, the site is asked once. */
type Cached = { status: number; headers: Record<string, string>; body: Buffer };
const caches = new WeakMap<string[], Map<string, Cached>>();
const cacheOf = (sink: string[]) => { let c = caches.get(sink); if (!c) { c = new Map(); caches.set(sink, c); } return c; };

/** Run fn for 0..count-1, at most `size` at a time. */
async function pool(count: number, size: number, fn: (i: number) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, count) }, async () => { while (next < count) await fn(next++); }));
}

interface Guarded { page: Page; close: () => Promise<void>; blocked: string[]; left: () => boolean; /** Whether the loaded document was replaced (a reload or a navigation to the same address). */ replaced: () => Promise<boolean>; /** Requests the page tried after it was cut off. */ tried: { at: number; type: string; url: string }[] }

/** A control under test that reloads or replaces the page cannot be measured: skip it instead of failing the probe. */
async function unlessReplaced(g: Guarded, fn: () => Promise<void>): Promise<void> {
  try { await fn(); } catch (e) { if (g.left() || (await g.replaced())) return; throw e; }
}

/** Open the page in a throwaway context, guarded from the first request and cut off from the network once loaded. */
/** fresh: load from the network instead of the run's cache, for a second opinion on what a cached copy found. */
async function guarded(browser: Browser, url: string, settle: number, sink: string[], hold = 0, fresh = false): Promise<Guarded> {
  const context = await newContext(browser);
  const blocked: string[] = [];
  const tried: Guarded['tried'] = [];
  const close = () => context.close().catch(() => {});
  try {
    const page = await context.newPage();
    // A tab the page manages to open is closed before it can load anything.
    context.on('targetcreated', (t) => { if (t.type() === 'page' && t !== page.target()) void t.page().then((p) => { blocked.push(`new tab ${t.url().slice(0, 100)}`); return p?.close(); }).catch(() => {}); });
    await page.setBypassServiceWorker(true);
    await page.evaluateOnNewDocument(PRELUDE);
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
    page.on('dialog', (d) => void d.dismiss().catch(() => {}));
    let armed = false;
    await page.setRequestInterception(true);
    const cache = cacheOf(sink);
    page.on('response', (res) => {
      // Fill the run's cache from loads that went to the network (not from it, not after the copy was cut off).
      const req = res.request();
      if (armed || req.method() !== 'GET' || res.status() !== 200 || cache.has(req.url()) || cache.size > 600) return;
      void res.buffer().then((body) => { if (body.length < 8_000_000) cache.set(req.url(), { status: 200, headers: Object.fromEntries(Object.entries(res.headers()).filter(([k]) => !/^(content-encoding|content-length|transfer-encoding|set-cookie)$/i.test(k))), body }); }).catch(() => {});
    });
    page.on('request', (req) => {
      if (req.isInterceptResolutionHandled()) return;
      const writes = !/^(GET|HEAD|OPTIONS)$/.test(req.method());
      const hit = !armed && !fresh && req.method() === 'GET' ? cache.get(req.url()) : undefined;
      if (hit) { void req.respond({ status: hit.status, headers: hit.headers, body: hit.body }).catch(() => {}); return; }
      if (armed || writes) {
        const line = `${req.method()} ${req.url().slice(0, 120)}`;
        blocked.push(line);
        sink.push(line);
        if (armed) tried.push({ at: Date.now(), type: req.resourceType(), url: req.url().slice(0, 120) });
        // With hold, the request waits unanswered (it is never sent) before it fails, so a page has time to show that it is busy.
        if (armed && hold) setTimeout(() => void req.abort('blockedbyclient').catch(() => {}), hold).unref();
        else void req.abort('blockedbyclient').catch(() => {});
        return;
      }
      void req.continue().catch(() => {});
    });
    if (!cache.size || fresh) await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 }).catch((e) => { if (!/timeout/i.test(String(e))) throw e; });
    else {
      // A copy served from the run's cache waits for the load event or for the network to go quiet, whichever comes
      // first, at most 15 s: on pages whose load event never fires (a request that hangs), waiting for it alone cost
      // every copy its full timeout and ran the probes past their limit (edition.cnn.com in the retest).
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch((e) => { if (!/timeout/i.test(String(e))) throw e; });
      await Promise.race([
        page.waitForFunction(() => document.readyState === 'complete', { timeout: 15000 }).catch(() => {}),
        page.waitForNetworkIdle({ idleTime: 500, concurrency: 2, timeout: 15000 }).catch(() => {}),
      ]);
    }
    await sleep(settle);
    // Before the copy is cut off: the steps script may load what the view it opens shows (GET only, as on load).
    if (await runSteps(page, url)) await sleep(settle);
    armed = true;
    await page.setOfflineMode(true);
    const home = page.url().split('#')[0];
    // Transitions would be caught half-way when styles are read straight after an event.
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' }).catch(() => {});
    // A mark on the loaded document: if it is gone later, the page was reloaded or replaced.
    const token = Math.random().toString(36).slice(2);
    await page.evaluate((t) => { (window as unknown as { __lbxDoc: string }).__lbxDoc = t; }, token).catch(() => {});
    const replaced = () => page.evaluate(() => (window as unknown as { __lbxDoc?: string }).__lbxDoc).then((t) => t !== token, () => true);
    return { page, close, blocked, tried, replaced, left: () => page.url().startsWith('chrome-error:') || page.url().split('#')[0] !== home };
  } catch (e) {
    await close();
    throw e;
  }
}

/** In-page helpers, evaluated once per page. */
const HELPERS = `(() => {
  const D = new RegExp(${JSON.stringify(DANGER.source)}), F = new RegExp(${JSON.stringify(FORM_DANGER.source)});
  const clean = (s) => (s || '').replace(/\\s+/g, ' ').trim();
  const fold = (t) => [(t || '').toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFKD').replace(/\\p{M}/gu, ''), (t || '').toLowerCase()];
  const say = (el) => { if (!el || !el.tagName) return 'nothing'; const cls = typeof el.className === 'string' ? el.className.trim().split(/\\s+/).filter(Boolean).slice(0, 2).join('.') : ''; const t = clean(el.innerText || el.value || el.getAttribute('aria-label') || '').slice(0, 40); return el.tagName.toLowerCase() + (el.id ? '#' + el.id : cls ? '.' + cls : '') + (t ? ' "' + t + '"' : ''); };
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width >= 2 && r.height >= 2 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  const look = (el) => { const s = getComputedStyle(el), a = getComputedStyle(el, '::after'), b = getComputedStyle(el, '::before'), p = el.parentElement ? getComputedStyle(el.parentElement) : null; return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.outlineOffset, s.boxShadow, s.borderColor, s.borderWidth, s.backgroundColor, s.backgroundImage, s.color, s.textDecorationLine, s.transform, s.filter, s.opacity, a.content, a.boxShadow, a.borderColor, a.opacity, a.transform, b.boxShadow, b.opacity, b.transform, p && p.boxShadow, p && p.outlineStyle].join('|'); };
  const name = (el) => clean(el.getAttribute('aria-label') || el.innerText || el.value || el.title || '');
  /** Whether anything about the control suggests it deletes, pays, sends or signs out: name, address, form action, id, class. */
  const risky = (el, forForm) => {
    const parts = [name(el), el.getAttribute('href'), el.getAttribute('formaction'), el.id, typeof el.className === 'string' ? el.className : '', el.getAttribute('title'), el.getAttribute('data-testid'), el.querySelector && el.querySelector('svg title') && el.querySelector('svg title').textContent, el.form && el.form.getAttribute('action')].filter(Boolean).join(' ');
    return fold(parts).some((t) => (forForm ? F : D).test(t));
  };
  /** The element really is what a click at its centre lands on, and that is not a risky control either. */
  const hits = (el, forForm) => {
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = el.getBoundingClientRect();
    const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!h && (h === el || el.contains(h)) && !risky(h.closest('a, button, [role=button], input') || h, forForm);
  };
  /** The focused element, looking inside shadow roots. */
  const deepActive = () => { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; };
  window.__lbx = { clean, say, shown, look, name, risky, hits, deepActive };
})()`;
type Lbx = { clean: (s: string) => string; say: (e: Element | null) => string; shown: (e: Element) => boolean; look: (e: Element) => string; name: (e: Element) => string; risky: (e: Element, forForm?: boolean) => boolean; hits: (e: Element, forForm?: boolean) => boolean; deepActive: () => Element | null };

// ── keyboard: Tab through the page, read the order and whether focus can be seen
/**
 * A keyboard trap that goes round: the last steps repeat a period of a few controls twice over, and the first control
 * reached is not among them (going back to it is the normal wrap). Returns the controls of the cycle.
 */
function cycleOf<T extends { key: string; say: string }>(steps: T[]): T[] | null {
  const keys = steps.map((s) => s.key);
  for (let L = 1; L <= 6; L++) {
    if (keys.length < 3 * L) continue;
    const tail = keys.slice(-3 * L);
    if (!tail.every((k, i) => k && k === tail[i % L])) continue;
    if (new Set(tail.slice(0, L)).size !== L) continue;
    if (L > 1 || keys.length >= 3) return steps.slice(-L);
  }
  return null;
}

async function keyboard(page: Page): Promise<Record<string, Raw | null>> {
  await page.evaluate(HELPERS);
  await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur?.(); scrollTo(0, 0); });
  type Step = { key: string; say: string; top: number; left?: number; focused: string; lost: boolean; frame: boolean; pinned: boolean; seg?: boolean };
  const steps: Step[] = [];
  let first = '';
  let inside = 0;
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    await sleep(60);
    const s = await page.evaluate(() => {
      const x = (window as unknown as { __lbx: Lbx }).__lbx;
      const el = x.deepActive();
      if (!el || el === document.body) return { key: '', say: 'nothing', top: 0, focused: '', lost: true, frame: false, pinned: false };
      let pinned = false;
      for (let p: Element | null = el; p; p = p.parentElement || ((p.getRootNode() as ShadowRoot).host ?? null)) if (/^(fixed|sticky)$/.test(getComputedStyle(p).position)) { pinned = true; break; }
      if (!el.hasAttribute('data-lbx')) el.setAttribute('data-lbx', String(Math.random()).slice(2));
      const r = el.getBoundingClientRect();
      // Date and time inputs take one Tab per part (day, month, year) without focus leaving the input.
      const seg = el.matches('input[type=date], input[type=time], input[type=datetime-local], input[type=month], input[type=week]');
      return { key: el.getAttribute('data-lbx')!, say: x.say(el), top: Math.round(r.top + scrollY), left: Math.round(r.left + scrollX), focused: x.look(el), lost: false, frame: el.tagName === 'IFRAME', pinned, seg };
    }) as Step;
    if (s.frame) continue; // focus inside an embedded frame follows that frame's own order
    if (s.seg && steps.length && steps[steps.length - 1].key === s.key && ++inside <= 6) continue; // the next part of the same date or time input
    if (!s.seg || steps[steps.length - 1]?.key !== s.key) inside = 0;
    if (s.key && s.key === first) break; // wrapped back to the first control
    if (!first && s.key) first = s.key;
    steps.push(s);
    if (steps.length >= 3 && steps.slice(-3).every((x) => x.key && x.key === s.key)) break; // trapped
    if (cycleOf(steps)) break; // going round a few controls without ever reaching the rest of the page
  }
  const real = steps.filter((s) => !s.lost);
  if (!real.length) return { 'h7.tab-order': null, 'h1.focus-visible': null };
  const unique = real.filter((s, i) => real.findIndex((t) => t.key === s.key) === i);
  // Focus visibility: each control's style while focused against its style once focus has moved on.
  const unfocused = await page.evaluate((keys: string[]) => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    const x = (window as unknown as { __lbx: Lbx }).__lbx;
    const find = (k: string): Element | null => { const walk = (root: Document | ShadowRoot): Element | null => { const hit = root.querySelector(`[data-lbx="${k}"]`); if (hit) return hit; for (const h of Array.from(root.querySelectorAll('*'))) if (h.shadowRoot) { const f = walk(h.shadowRoot); if (f) return f; } return null; }; return walk(document); };
    return keys.map((k) => { const el = find(k); return el ? x.look(el) : ''; });
  }, unique.map((s) => s.key));
  const invisible = unique.filter((s, i) => unfocused[i] && unfocused[i] === s.focused);
  // Fixed and sticky controls (cookie bars, headers) have no place in the page flow: steps to or from them are not compared.
  // Moving up into the next column (a card grid, a sidebar to the right) is reading order; only a step up that does not move right is a jump back.
  const back: string[] = [];
  let compared = 0;
  for (let i = 1; i < real.length; i++) if (!real[i].pinned && !real[i - 1].pinned && ++compared && real[i].top < real[i - 1].top - 40 && !((real[i].left ?? 0) > (real[i - 1].left ?? 0) + 40)) back.push(`${real[i - 1].say} → ${real[i].say} jumps up ${real[i - 1].top - real[i].top}px`);
  const cycle = cycleOf(steps);
  const trapped = !!cycle || (steps.length >= 3 && steps.slice(-3).every((x) => x.key && x.key === steps[steps.length - 1].key));
  const total = await page.evaluate(() => Array.from(document.querySelectorAll('a[href], button:not([disabled]), input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((e) => (window as unknown as { __lbx: Lbx }).__lbx.shown(e)).length);
  return {
    'h7.tab-order': compared || trapped ? { value: (compared ? back.length / compared : 0) + (trapped ? 1 : 0), n: compared, evidence: [...(trapped ? [cycle ? `keyboard focus goes round ${cycle.length} control${cycle.length === 1 ? '' : 's'} (${cycle.map((x) => x.say.slice(0, 30)).join(' → ')}) and never reaches the other ${Math.max(0, total - cycle.length)}` : `keyboard focus is trapped on ${steps[steps.length - 1].say}`] : []), ...back.slice(0, 6), `order: ${real.slice(0, 12).map((s) => s.say.slice(0, 30)).join(' → ')}${real.length > 12 ? ' …' : ''}`] } : null,
    'h1.focus-visible': { value: 1 - invisible.length / unique.length, n: unique.length, evidence: [...invisible.slice(0, 6).map((s) => `${s.say} shows no change when reached with Tab`), 'measured by pressing Tab through the page'] },
  };
}

/** The controls the response probe clicks, chosen the same way on every fresh copy of the page. */
const pickToggles = () => {
  const x = (window as unknown as { __lbx: Lbx }).__lbx;
  const all = Array.from(document.querySelectorAll('button:not([type=submit]):not([disabled]), [role=button], [role=tab], [aria-expanded], summary'))
    .filter((el) => x.shown(el) && !el.closest('form') && !(el as HTMLButtonElement).form && !(el instanceof HTMLAnchorElement && el.getAttribute('href') && !el.getAttribute('href')!.startsWith('#')) && x.name(el) && !x.risky(el) && el.getBoundingClientRect().top < innerHeight * 2);
  all.sort((a, b) => Number(b.hasAttribute('aria-expanded') || b.matches('[role=tab], summary')) - Number(a.hasAttribute('aria-expanded') || a.matches('[role=tab], summary')));
  return all.slice(0, 5);
};

// ── clicks: how fast does the page react to a control
async function responses(browser: Browser, url: string, settle: number, sink: string[]): Promise<Record<string, Raw | null>> {
  const g0 = await guarded(browser, url, settle, sink);
  let count = 0;
  try { await g0.page.evaluate(HELPERS); count = (await g0.page.evaluate(`(${pickToggles.toString()})().length`)) as number; } finally { await g0.close(); }
  if (!count) return { 'h1.response-time': null, 'h1.no-response': null };
  const results: { say: string; n: number; ms: number | null; away: boolean; dead?: boolean; fetched?: boolean; covered?: boolean; unsure?: boolean }[] = [];
  await pool(count, 1, async (n) => {
    const g = await guarded(browser, url, Math.min(settle, 800), sink);
    try { await unlessReplaced(g, async () => {
      await g.page.evaluate(HELPERS);
      const found = (await g.page.evaluate(`((n) => {
        const el = (${pickToggles.toString()})()[n];
        const x = window.__lbx;
        if (!el || !x.hits(el)) return '';
        el.setAttribute('data-lbx-click', '1');
        window.__lbxT0 = 0; window.__lbxT1 = 0;
        addEventListener('pointerdown', () => { window.__lbxT0 = performance.now(); }, { capture: true, once: true });
        // Only changes that belong to this control count: itself, what it controls, its neighbours, new top-level layers.
        const ctl = el.getAttribute('aria-controls') ? document.getElementById(el.getAttribute('aria-controls').split(' ')[0]) : null;
        const mark = () => { if (window.__lbxT0 && !window.__lbxT1) window.__lbxT1 = performance.now(); };
        const opts = { attributes: true, childList: true, subtree: true, characterData: true };
        const obs = new MutationObserver(mark);
        obs.observe(el.parentElement || el, opts);
        if (ctl) obs.observe(ctl, opts);
        new MutationObserver(mark).observe(document.body, { childList: true });
        // Anything at all, anywhere: a control after which nothing changes is where visitors click again and again.
        window.__lbxAny = '';
        const any = (why) => { if (window.__lbxT0 && !window.__lbxAny) window.__lbxAny = why; };
        new MutationObserver(() => any('dom')).observe(document.documentElement, { attributes: true, childList: true, subtree: true, characterData: true });
        addEventListener('scroll', () => any('scroll'), { capture: true });
        addEventListener('hashchange', () => any('hash'));
        addEventListener('popstate', () => any('history'));
        for (const m of Array.from(document.querySelectorAll('audio, video'))) { m.addEventListener('play', () => any('media')); m.addEventListener('pause', () => any('media')); }
        window.__lbxState = () => Array.from(document.querySelectorAll('input, select, textarea')).map((f) => f.type === 'checkbox' || f.type === 'radio' ? String(f.checked) : f.value).join('|') + '|' + location.href;
        window.__lbxBefore = '';
        return x.say(el);
      })(${n})`)) as string;
      if (!found) return;
      const el = await g.page.$('[data-lbx-click]');
      // Code the page asked for at any point after the cut (a script loaded on demand) is missing, so the page may not be
      // fully set up; data asked for from here on cannot arrive either. Either way the control is not judged.
      const asked = () => g.tried.some((t) => /^script$/i.test(t.type)) || g.tried.slice(triedBefore).some((t) => /^(fetch|xhr|document|other)$/i.test(t.type));
      const triedBefore = g.tried.length;
      // The screen before, with the pointer already over the control, so a hover style is not taken for a response.
      await el?.hover().catch(() => {});
      await sleep(350);
      // After scrolling it into view, is the control what a click at its centre reaches? A sticky bar or a dialog over
      // it takes the click instead: the control is not judged.
      const reach = await g.page.evaluate(() => { const c = document.querySelector('[data-lbx-click]'); if (!c) return false; const r = c.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!hit && (hit === c || c.contains(hit)); }).catch(() => false);
      if (!reach) { results.push({ say: found, n, ms: null, away: false, covered: true }); return; }
      const shotBefore = await g.page.screenshot({ type: 'png' }).catch(() => null);
      await g.page.evaluate(() => { const w = window as unknown as { __lbxBefore: string; __lbxState: () => string }; w.__lbxBefore = w.__lbxState(); });
      await el?.click().catch(() => {});
      // Wait until the change is seen (and a little after), at most 1.5 s.
      for (let w = 0; w < 30; w++) { await sleep(50); if (g.left() || (await g.page.evaluate(() => (window as unknown as { __lbxT1: number }).__lbxT1 > 0).catch(() => true))) break; }
      if (g.left()) { results.push({ say: found, n, ms: null, away: true }); return; }
      const t = await g.page.evaluate(() => { const w = window as unknown as { __lbxT0: number; __lbxT1: number }; return w.__lbxT0 && w.__lbxT1 ? w.__lbxT1 - w.__lbxT0 : null; });
      let dead = false, fetched = false;
      if (t === null) {
        // Nothing changed around the control: did anything change at all? The network is cut off while probing, so a
        // control that asked for something is not judged; the screen is compared as a last check (canvas, CSS-only state).
        const w = (await g.page.evaluate(() => { const v = window as unknown as { __lbxAny: string; __lbxBefore: string; __lbxState: () => string }; return { any: v.__lbxAny, same: v.__lbxBefore === v.__lbxState() }; }).catch(() => ({ any: 'gone', same: false })));
        fetched = asked();
        // The click focused the control; take the focus away again so a focus style is not taken for a response.
        if (!w.any && w.same && !fetched) { await g.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.()).catch(() => {}); await sleep(150); }
        const shotAfter = !w.any && w.same && !fetched ? await g.page.screenshot({ type: 'png' }).catch(() => null) : null;
        dead = !!shotBefore && !!shotAfter && Buffer.compare(Buffer.from(shotBefore), Buffer.from(shotAfter)) === 0;
        if (dead) {
          // As a visitor would: wait a moment and click again. A page whose scripts were still setting up answers now;
          // only a control that still changes nothing is dead. The browser is shown as online again first: pages that
          // see it offline often switch their controls off. Every request is still caught and blocked by the guard.
          await g.page.setOfflineMode(false).catch(() => {});
          await sleep(2000);
          await el?.hover().catch(() => {});
          await sleep(350);
          const before2 = await g.page.screenshot({ type: 'png' }).catch(() => null);
          await g.page.evaluate(() => { const v = window as unknown as { __lbxT0: number; __lbxAny: string; __lbxBefore: string; __lbxState: () => string }; v.__lbxAny = ''; v.__lbxBefore = v.__lbxState(); v.__lbxT0 = performance.now(); }).catch(() => {});
          await el?.click().catch(() => {});
          await sleep(1500);
          const w2 = (await g.page.evaluate(() => { const v = window as unknown as { __lbxAny: string; __lbxBefore: string; __lbxState: () => string }; return { any: v.__lbxAny, same: v.__lbxBefore === v.__lbxState() }; }).catch(() => ({ any: 'gone', same: false })));
          if (g.left() || w2.any || !w2.same || asked()) dead = false;
          else {
            await g.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.()).catch(() => {}); await sleep(150);
            const after2 = await g.page.screenshot({ type: 'png' }).catch(() => null);
            dead = !!before2 && !!after2 && Buffer.compare(Buffer.from(before2), Buffer.from(after2)) === 0;
          }
          fetched = fetched || asked();
          await g.page.setOfflineMode(true).catch(() => {});
        }
      }
      results.push({ say: found, n, ms: t === null ? null : Math.round(t), away: false, dead, fetched });
    }); } finally { await g.close(); }
  });
  // A control found dead in a copy served from the run's cache is tried once more in a copy loaded from the network:
  // replayed responses can leave a page's scripts half set up. Only a control dead in both counts.
  for (const r of results.filter((x) => x.dead)) {
    const g = await guarded(browser, url, Math.max(settle, 1500), sink, 0, true);
    try {
      await g.page.evaluate(HELPERS);
      const ok = (await g.page.evaluate(`((n) => { const el = (${pickToggles.toString()})()[n]; if (!el || window.__lbx.say(el) !== ${JSON.stringify(r.say)}) return false; el.setAttribute('data-lbx-click', '1');
        window.__lbxAny = ''; new MutationObserver(() => { window.__lbxAny = window.__lbxAny || 'dom'; }).observe(document.documentElement, { attributes: true, childList: true, subtree: true, characterData: true });
        addEventListener('scroll', () => { window.__lbxAny = window.__lbxAny || 'scroll'; }, { capture: true }); return true; })(${r.n})`)) as boolean;
      if (!ok) { r.dead = false; r.unsure = true; continue; }
      const el = await g.page.$('[data-lbx-click]');
      await el?.hover().catch(() => {}); await sleep(350);
      await g.page.evaluate(() => { (window as unknown as { __lbxAny: string }).__lbxAny = ''; }).catch(() => {});
      const shot = await g.page.screenshot({ type: 'png' }).catch(() => null);
      await el?.click().catch(() => {}); await sleep(1500);
      const any = await g.page.evaluate(() => (window as unknown as { __lbxAny: string }).__lbxAny).catch(() => 'gone');
      if (g.left() || any || g.tried.length) r.dead = false;
      else { await g.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.()).catch(() => {}); await sleep(150); const after = await g.page.screenshot({ type: 'png' }).catch(() => null); r.dead = !!shot && !!after && Buffer.compare(Buffer.from(shot), Buffer.from(after)) === 0; }
    } catch { r.dead = false; r.unsure = true; } finally { await g.close(); }
  }
  const judged = results.filter((r) => !r.away && !r.covered);
  if (!judged.length) return { 'h1.response-time': null, 'h1.no-response': null };
  const fast = judged.filter((r) => r.ms !== null && r.ms <= 100);
  const said = (r: (typeof results)[number]) => `${r.say}: ${r.covered ? 'covered by another element where it would be clicked (not judged)' : r.away ? 'tries to open another page (not timed)' : r.ms !== null ? `the page changed after ${r.ms} ms` : r.dead ? 'nothing on the page changed within 1.5 s, nor after a second click 2 s later' : r.fetched ? 'no change within 1.5 s; the page asked the network for code or data, which is cut off while probing (not judged)' : 'no change around it within 1.5 s; something else on the page changed'}`;
  const deadOnes = judged.filter((r) => r.dead);
  const askable = judged.filter((r) => !r.fetched || r.ms !== null);
  return {
    'h1.response-time': { value: fast.length / judged.length, n: judged.length, evidence: results.map(said), at: judged.filter((r) => !fast.includes(r) && (r.ms !== null || r.dead)).map((r) => r.say) },
    'h1.no-response': askable.length ? { value: deadOnes.length / askable.length, n: askable.length, at: deadOnes.map((r) => r.say), evidence: deadOnes.length ? deadOnes.map(said) : [`all ${askable.length} clicked controls changed something on the page`] } : null,
  };
}

/** Controls likely to fetch more content when clicked: "load more" first, then tabs, toggles and other buttons. */
const pickBusy = () => {
  const x = (window as unknown as { __lbx: Lbx }).__lbx;
  const more = /load more|show more|see more|view more|more results|daha fazla|devamını|tümünü göster|mehr laden|mehr anzeigen|voir plus|ver más|cargar más/i;
  const all = Array.from(document.querySelectorAll('button:not([type=submit]):not([disabled]), [role=button], [role=tab], [aria-expanded], summary, a[href="#"], a:not([href])'))
    .filter((el) => x.shown(el) && !el.closest('form') && !(el as HTMLButtonElement).form && x.name(el) && !x.risky(el) && el.getBoundingClientRect().top < innerHeight * 3);
  const rank = (el: Element) => (more.test(x.name(el)) ? 2 : el.matches('[role=tab], [aria-expanded]') ? 1 : 0);
  return all.sort((a, b) => rank(b) - rank(a)).slice(0, 6);
};

/** In the page: progress signs visible now, as a list of descriptions. Signs already there before the click are passed in and left out. */
const busySigns = (clicked: Element | null, before: { text: string; seen: Element[] }) => {
  const x = (window as unknown as { __lbx: Lbx }).__lbx;
  const out: string[] = [];
  const old = new Set(before.seen);
  if (clicked) {
    if ((clicked as HTMLButtonElement).disabled || clicked.getAttribute('aria-disabled') === 'true' || clicked.getAttribute('aria-busy') === 'true') out.push(`${x.say(clicked)} is disabled or marked busy`);
    const t = x.name(clicked);
    if (t !== before.text && /load|yükl|wait|bekle|please|lütfen|…|\.\.\.|lade|charg|carg/i.test(t)) out.push(`the control now reads "${t.slice(0, 40)}"`);
  }
  const token = /(^|[\s_-])(spinner|spin|loader|loading|skeleton|shimmer|progress|busy|placeholder-glow)($|[\s_-])/i;
  for (const el of Array.from(document.querySelectorAll('[aria-busy=true], [role=progressbar], progress, [class]')).slice(0, 6000)) {
    if (old.has(el) || !x.shown(el)) continue;
    const cls = typeof el.className === 'string' ? el.className : '';
    if (el.matches('[aria-busy=true], [role=progressbar], progress') || token.test(cls)) { out.push(x.say(el)); if (out.length > 4) break; }
  }
  for (const a of document.getAnimations()) {
    const tg = (a.effect as KeyframeEffect | null)?.target;
    if (tg && !old.has(tg) && a.playState === 'running' && a.effect?.getComputedTiming().iterations === Infinity && x.shown(tg)) { out.push(`${x.say(tg)} animates`); break; }
  }
  if (/^(wait|progress)$/.test(getComputedStyle(document.body).cursor)) out.push('the pointer shows a busy cursor');
  for (const el of Array.from(document.querySelectorAll('[role=status], [aria-live]'))) if (/loading|yükleniyor|bekleyin|please wait|wird geladen|chargement|cargando/i.test(el.textContent ?? '')) { out.push(`${x.say(el)} announces loading`); break; }
  return out;
};
/** In the page: what already looks busy before anything is clicked, so it is not credited to the click. */
const busyBaseline = (clicked: Element | null) => {
  const x = (window as unknown as { __lbx: Lbx }).__lbx;
  const token = /(^|[\s_-])(spinner|spin|loader|loading|skeleton|shimmer|progress|busy|placeholder-glow)($|[\s_-])/i;
  const seen = Array.from(document.querySelectorAll('[aria-busy=true], [role=progressbar], progress, [class]')).slice(0, 6000).filter((el) => x.shown(el) && (el.matches('[aria-busy=true], [role=progressbar], progress') || token.test(typeof el.className === 'string' ? el.className : '')));
  for (const a of document.getAnimations()) { const tg = (a.effect as KeyframeEffect | null)?.target; if (tg && a.effect?.getComputedTiming().iterations === Infinity) seen.push(tg); }
  return { text: clicked ? x.name(clicked) : '', seen };
};

// ── busy: click what fetches, keep the request waiting, and look for a sign of progress within a second
async function busy(browser: Browser, url: string, settle: number, sink: string[]): Promise<Raw | null> {
  const HOLD = 4000, WITHIN = 1000;
  const g0 = await guarded(browser, url, settle, sink);
  let count = 0;
  try { await g0.page.evaluate(HELPERS); count = (await g0.page.evaluate(`(${pickBusy.toString()})().length`)) as number; } finally { await g0.close(); }
  if (!count) return null;
  const results: { say: string; fetched: boolean; away: boolean; sign: string; ms: number | null }[] = [];
  await pool(count, 3, async (n) => {
    const g = await guarded(browser, url, Math.min(settle, 800), sink, HOLD);
    try { await unlessReplaced(g, async () => {
      await g.page.evaluate(HELPERS);
      const found = (await g.page.evaluate(`((n) => {
        const el = (${pickBusy.toString()})()[n];
        if (!el || !window.__lbx.hits(el)) return '';
        el.setAttribute('data-lbx-click', '1');
        window.__lbxBefore = (${busyBaseline.toString()})(el);
        return window.__lbx.say(el);
      })(${n})`)) as string;
      if (!found) return;
      const before = g.tried.length;
      const el = await g.page.$('[data-lbx-click]');
      await el?.click().catch(() => {});
      // Wait up to 600 ms for the click to start a request.
      let first = 0;
      // Only data requests count: a script chunk or a tracking call is not something the visitor waits for.
      const TRACKING = /google-analytics|googletagmanager|doubleclick|facebook\.(com|net)\/tr|hotjar|segment\.(io|com)|mixpanel|amplitude|clarity\.ms|plausible|matomo|piwik|yandex|criteo|tiktok|snapchat|bat\.bing|\/collect\b|\/analytics|\/track|\/beacon|\/pixel|\/log(ging)?\b|\/events?\b|sentry|datadog|newrelic|rum\b/i;
      for (let t = 0; t < 6 && !first; t++) { await sleep(100); const r = g.tried.slice(before).find((q) => /^(fetch|xhr|eventsource)$/.test(q.type) && !TRACKING.test(q.url)); if (r) first = r.at; }
      if (g.left() || g.tried.slice(before).some((q) => q.type === 'document')) { results.push({ say: found, fetched: false, away: true, sign: '', ms: null }); return; }
      if (!first) { results.push({ say: found, fetched: false, away: false, sign: '', ms: null }); return; }
      let sign = '', ms: number | null = null;
      while (Date.now() - first <= WITHIN) {
        const signs = (await g.page.evaluate(`(${busySigns.toString()})(document.querySelector('[data-lbx-click]'), window.__lbxBefore)`).catch(() => [])) as string[];
        if (signs.length) { sign = signs.slice(0, 2).join('; '); ms = Date.now() - first; break; }
        await sleep(100);
      }
      results.push({ say: found, fetched: true, away: false, sign, ms });
    }); } finally { await g.close(); }
  });
  const judged = results.filter((r) => r.fetched);
  if (!judged.length) return null;
  const shown = judged.filter((r) => r.sign);
  return {
    value: shown.length / judged.length, n: judged.length, at: judged.filter((r) => !r.sign).map((r) => r.say),
    evidence: [...judged.map((r) => `${r.say}: ${r.sign ? `showed progress after ${r.ms} ms (${r.sign})` : `no sign of progress within ${WITHIN / 1000} s while its request waited`}`),
      ...results.filter((r) => !r.fetched).map((r) => `${r.say}: ${r.away ? 'opens another page (the browser shows its own progress)' : 'did not wait on the network'}`)].slice(0, 8),
  };
}

/** Controls that open popups: menus, dialogs, listboxes and layers. A disclosure (accordion, "Details") need not close on Escape. */
const pickTriggers = () => {
  const x = (window as unknown as { __lbx: Lbx }).__lbx;
  const popupTarget = (el: Element) => {
    const id = el.getAttribute('aria-controls')?.split(' ')[0];
    const t = id ? document.getElementById(id) : null;
    if (!t) return false;
    return t.matches('dialog, [role=dialog], [role=alertdialog], [role=menu], [role=listbox], [aria-modal=true]') || /^(fixed|absolute)$/.test(getComputedStyle(t).position);
  };
  return Array.from(document.querySelectorAll('[aria-haspopup]:not([aria-haspopup=false]), [aria-expanded=false][aria-controls], button, [role=button]'))
    .filter((el) => x.shown(el) && !el.closest('form') && !(el as HTMLButtonElement).form && !x.risky(el) && (el.matches('[aria-haspopup]:not([aria-haspopup=false])') || popupTarget(el) || /menu|menü|search|\bara\b|arama|filter|filtre|sign in|log in|giriş|cart|sepet|language|\bdil\b|share|paylaş/i.test(x.name(el))))
    .slice(0, 4);
};

// ── Escape: open what opens, move focus into it, press Escape, see whether it closes and where focus lands
async function escape(browser: Browser, url: string, settle: number, sink: string[]): Promise<Record<string, Raw | null>> {
  const g0 = await guarded(browser, url, settle, sink);
  let count = 0;
  try { await g0.page.evaluate(HELPERS); count = (await g0.page.evaluate(`(${pickTriggers.toString()})().length`)) as number; } finally { await g0.close(); }
  const opened: { say: string; closed: boolean; returned: boolean }[] = [];
  await pool(count, 3, async (i) => {
    const g = await guarded(browser, url, Math.min(settle, 800), sink);
    try { await unlessReplaced(g, async () => {
      await g.page.evaluate(HELPERS);
      const say = (await g.page.evaluate(`((n) => {
        const el = (${pickTriggers.toString()})()[n];
        const x = window.__lbx;
        if (!el || !x.hits(el)) return '';
        el.setAttribute('data-lbx-trigger', '1');
        window.__lbxPath = (() => { const p = []; for (let e = el; e && e !== document.body; e = e.parentElement) p.unshift(Array.from(e.parentElement ? e.parentElement.children : []).indexOf(e)); return p; })();
        window.__lbxBefore = new Set(Array.from(document.querySelectorAll('dialog, [role=dialog], [role=alertdialog], [aria-modal=true], [role=menu], [role=listbox]')).filter(x.shown));
        return x.say(el);
      })(${i})`)) as string;
      if (!say) return;
      await (await g.page.$('[data-lbx-trigger]'))?.click().catch(() => {});
      await sleep(700);
      if (g.left()) return;
      const state = () => g.page.evaluate(() => {
        const x = (window as unknown as { __lbx: Lbx }).__lbx;
        const w = window as unknown as { __lbxBefore: Set<Element>; __lbxPath: number[] };
        // The trigger, found again by its place in the tree if a framework replaced the node.
        let t: Element | null = document.querySelector('[data-lbx-trigger]');
        if (!t) { let e: Element | null = document.body; for (const k of w.__lbxPath) e = e?.children[k] ?? null; t = e; }
        const layers = Array.from(document.querySelectorAll('dialog, [role=dialog], [role=alertdialog], [aria-modal=true], [role=menu], [role=listbox]')).filter((e) => x.shown(e) && !w.__lbxBefore.has(e));
        const controlled = t?.getAttribute('aria-controls') ? document.getElementById(t.getAttribute('aria-controls')!.split(' ')[0]) : null;
        const open = layers[0] ?? (controlled && x.shown(controlled) ? controlled : null);
        const a = x.deepActive();
        return { expanded: t?.getAttribute('aria-expanded') === 'true', layers: layers.length, controlledShown: !!controlled && x.shown(controlled), focusOnTrigger: !!t && !!a && (a === t || t.contains(a)), focusInside: !!open && !!a && open.contains(a) };
      });
      const open = await state();
      if (!open.expanded && !open.layers && !open.controlledShown) return; // nothing opened: nothing to test
      // A keyboard user who opened it would be inside it: move focus to its first control if the page did not.
      if (!open.focusInside) await g.page.evaluate(() => {
        const w = window as unknown as { __lbxBefore: Set<Element>; __lbx: Lbx };
        const layer = Array.from(document.querySelectorAll('dialog, [role=dialog], [role=alertdialog], [aria-modal=true], [role=menu], [role=listbox]')).find((e) => w.__lbx.shown(e) && !w.__lbxBefore.has(e));
        const t = document.querySelector('[data-lbx-trigger]');
        const target = layer ?? (t?.getAttribute('aria-controls') ? document.getElementById(t.getAttribute('aria-controls')!.split(' ')[0]) : null);
        (target?.querySelector('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])') as HTMLElement | null)?.focus();
      });
      await g.page.keyboard.press('Escape');
      await sleep(500);
      const after = await state();
      const closed = !(after.expanded || after.layers || (open.controlledShown && after.controlledShown));
      opened.push({ say, closed, returned: closed && after.focusOnTrigger });
    }); } finally { await g.close(); }
  });
  if (!opened.length) return { 'h3.escape': null, 'h3.focus-return': null };
  const closed = opened.filter((o) => o.closed);
  return {
    'h3.escape': { value: closed.length / opened.length, n: opened.length, evidence: opened.map((o) => `${o.say}: ${o.closed ? 'closed with Escape' : 'stayed open after Escape'}`) },
    'h3.focus-return': closed.length ? { value: closed.filter((o) => o.returned).length / closed.length, n: closed.length, evidence: closed.map((o) => `${o.say}: focus ${o.returned ? 'returned to it' : 'did not return to it'}`) } : null,
  };
}

/** Forms worth probing: they have something to validate, are not search boxes, and their submit control is not risky. */
const pickForms = () => {
  const x = (window as unknown as { __lbx: Lbx }).__lbx;
  return Array.from(document.forms).filter((f) => {
    const fields = Array.from(f.elements).filter((e) => e.matches('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=image]), select, textarea') && x.shown(e)) as HTMLInputElement[];
    if (!fields.length || f.closest('[role=search]') || f.getAttribute('role') === 'search') return false;
    if (fields.length === 1 && /search|^q$|^s$|query|arama/i.test(`${fields[0].type} ${fields[0].name} ${fields[0].placeholder}`)) return false;
    const submit = f.querySelector('button:not([type=button]):not([type=reset]), input[type=submit]');
    if (submit && x.risky(submit, true)) return false;
    return fields.some((e) => e.required || e.getAttribute('aria-required') === 'true' || /^(email|tel|url)$/.test(e.type) || e.pattern || e.minLength > 0);
  }).slice(0, 3);
};

// ── forms: submit with invalid input and see what the visitor is told
async function forms(browser: Browser, url: string, settle: number, sink: string[]): Promise<{ values: Record<string, Raw | null>; texts: string[] }> {
  const g0 = await guarded(browser, url, settle, sink);
  let count = 0;
  try { await g0.page.evaluate(HELPERS); count = (await g0.page.evaluate(`(${pickForms.toString()})().length`)) as number; } finally { await g0.close(); }
  const none = { values: { 'h9.error-shown': null, 'h9.error-placed': null, 'h9.error-kept': null }, texts: [] };
  if (!count) return none;
  const out: { say: string; shown: boolean | null; placed: boolean; kept: boolean | null; how: string; texts: string[] }[] = [];
  await pool(count, 3, async (i) => {
    const g = await guarded(browser, url, Math.min(settle, 800), sink);
    try { await unlessReplaced(g, async () => {
      await g.page.evaluate(HELPERS);
      const say = (await g.page.evaluate(`((n) => {
        const form = (${pickForms.toString()})()[n];
        const x = window.__lbx;
        if (!form) return '';
        form.setAttribute('data-lbx-form', '1');
        form.scrollIntoView({ block: 'center', behavior: 'instant' });
        window.__lbxInvalid = 0;
        form.addEventListener('invalid', () => { window.__lbxInvalid++; }, true);
        window.__lbxText = new Set(Array.from(document.querySelectorAll('body *')).filter((e) => e.childElementCount === 0 && x.shown(e)).map((e) => x.clean(e.innerText)).filter(Boolean));
        return x.say(form);
      })(${i})`)) as string;
      if (!say) return;
      // Fill what can be filled wrongly; leave required text fields empty. Passwords and files are never touched.
      const typed: { sel: string; value: string; name: string }[] = [];
      const fields = await g.page.$$('[data-lbx-form] input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=image]):not([type=checkbox]):not([type=radio]):not([type=password]):not([type=file])');
      let k = 0;
      for (const f of fields) {
        const info = await f.evaluate((e) => ({ type: (e as HTMLInputElement).type, name: (e as HTMLInputElement).name, required: (e as HTMLInputElement).required || e.getAttribute('aria-required') === 'true', shown: (window as unknown as { __lbx: Lbx }).__lbx.shown(e) }));
        if (!info.shown) continue;
        const value = info.type === 'email' ? 'not-an-email' : info.type === 'tel' ? 'abc' : info.type === 'url' ? 'not a url' : info.required ? '' : info.type === 'text' || info.type === 'search' ? 'Test' : '';
        if (!value) continue;
        await f.evaluate((e, n) => e.setAttribute('data-lbx-field', String(n)), k);
        await (f as ElementHandle<HTMLInputElement>).type(value, { delay: 5 }).catch(() => {});
        // A prefilled field now holds its old value plus what was typed: compare against what it holds, not the typed text.
        const now = await f.evaluate((e) => (e as HTMLInputElement).value);
        typed.push({ sel: `[data-lbx-field="${k}"]`, value: now, name: info.name });
        k++;
      }
      const before = g.blocked.length;
      const submit = await g.page.$('[data-lbx-form] button:not([type=button]):not([type=reset]), [data-lbx-form] input[type=submit]');
      const safe = submit ? await submit.evaluate((e) => (window as unknown as { __lbx: Lbx }).__lbx.hits(e, true)) : true;
      if (!safe) return;
      if (submit) await submit.click().catch(() => {}); else await g.page.keyboard.press('Enter');
      await sleep(1500);
      const tried = g.blocked.length > before || g.left();
      if (g.left()) { out.push({ say, shown: null, placed: false, kept: null, how: 'the form went to the server without checking first (the request was blocked), so the server may check it', texts: [] }); return; }
      const res = await g.page.evaluate((sels: { sel: string; value: string; name: string }[]) => {
        const x = (window as unknown as { __lbx: Lbx }).__lbx;
        const w = window as unknown as { __lbxInvalid: number; __lbxText: Set<string> };
        const form = document.querySelector('[data-lbx-form]');
        const fields = form ? Array.from(form.querySelectorAll('input:not([type=hidden]), select, textarea')).filter(x.shown) : [];
        const fr = form?.getBoundingClientRect();
        // New text counts as an error message only where an error would be: in or right around the form, or in an alert.
        const near = (e: Element) => { if (!fr) return false; const r = e.getBoundingClientRect(); return r.bottom > fr.top - 120 && r.top < fr.bottom + 120 && r.right > fr.left - 60 && r.left < fr.right + 60; };
        const fresh = Array.from(document.querySelectorAll('body *')).filter((e) => e.childElementCount === 0 && x.shown(e)).filter((e) => {
          const t = x.clean((e as HTMLElement).innerText);
          // Elsewhere on the page, only text that reads as an error: a ticking clock or a carousel is not one.
          return t && !w.__lbxText.has(t) && t.length < 200 && ((form && form.contains(e)) || e.closest('[role=alert], [aria-live]') || near(e) || /error|invalid|required|wrong|failed|could not|try again|hata|geçersiz|zorunlu|gerekli|başarısız|yanlış|tekrar deneyin/i.test(t));
        });
        const invalid = Array.from(document.querySelectorAll('[aria-invalid=true]')).filter(x.shown);
        const byField = (msg: Element) => fields.some((f) => { const a = f.getBoundingClientRect(), b = msg.getBoundingClientRect(); return (Math.abs(b.top - a.bottom) < 80 || Math.abs(a.top - b.bottom) < 40) && b.right > a.left - 40 && b.left < a.right + 40; });
        const linked = invalid.some((f) => (f.getAttribute('aria-describedby') || f.getAttribute('aria-errormessage') || '').split(/\s+/).some((id) => { const m = id && document.getElementById(id); return !!m && x.shown(m) && x.clean(m.textContent || '').length > 0; }));
        // What was typed is still there: same field, or a field of the same name if a framework replaced the node.
        const kept = sels.length ? sels.every((s) => { const f = (document.querySelector(s.sel) ?? (s.name ? form?.querySelector(`[name="${CSS.escape(s.name)}"]`) : null)) as HTMLInputElement | null; return !!f && f.value === s.value; }) : null;
        return { native: w.__lbxInvalid, fresh: fresh.slice(0, 4).map((e) => x.clean((e as HTMLElement).innerText).slice(0, 80)), invalid: invalid.length, placed: linked || fresh.some(byField), kept };
      }, typed);
      const shown = res.native > 0 || res.invalid > 0 || res.fresh.length > 0;
      const how = res.native > 0 ? 'the browser\'s own validation message' : res.fresh.length ? `new text: "${res.fresh.join('" · "')}"` : res.invalid ? 'fields marked aria-invalid' : tried ? 'nothing on the page; the form tried to send (the request was blocked), so it may check on the server' : 'nothing';
      out.push({ say, shown: !shown && tried ? null : shown, placed: res.native > 0 || res.placed, kept: res.kept, how, texts: res.fresh });
    }); } finally { await g.close(); }
  });
  const judged = out.filter((o) => o.shown !== null);
  const withErr = judged.filter((o) => o.shown);
  const keptKnown = out.filter((o) => o.kept !== null);
  return {
    values: {
      'h9.error-shown': judged.length ? { value: withErr.length / judged.length, n: judged.length, evidence: out.map((o) => `${o.say}: ${o.how}`) } : null,
      'h9.error-placed': withErr.length ? { value: withErr.filter((o) => o.placed).length / withErr.length, n: withErr.length, evidence: withErr.map((o) => `${o.say}: the message is ${o.placed ? 'next to or linked to its field' : 'away from the field and not linked to it'}`) } : null,
      'h9.error-kept': keptKnown.length ? { value: keptKnown.filter((o) => o.kept).length / keptKnown.length, n: keptKnown.length, evidence: keptKnown.map((o) => `${o.say}: ${o.kept ? 'what was typed is still there' : 'what was typed was lost'}`) } : null,
    },
    texts: out.flatMap((o) => o.texts),
  };
}

/** Run every probe against a URL. Each failure is recorded per rule, never thrown. */
export async function runProbes(browser: Browser, url: string, settle: number): Promise<ProbeOutput> {
  const blocked: string[] = [];
  const values: Measured = {}, errors: Record<string, string> = {};
  let errorTexts: string[] = [];
  const LIMIT = 120_000;
  const take = async (ids: string[], fn: () => Promise<Record<string, Raw | null>>) => {
    try { Object.assign(values, await within(LIMIT, fn())); } catch (e) { for (const id of ids) errors[id] = `probe failed: ${e instanceof Error ? e.message : String(e)}`; }
  };
  // The keyboard copy loads first and fills the run's cache; every other copy then loads from memory.
  const first = guarded(browser, url, settle, blocked);
  await first.catch(() => {});
  await Promise.all([
    take(['h7.tab-order', 'h1.focus-visible'], async () => { const g = await first; try { return await keyboard(g.page); } finally { await g.close(); } }),
    take(['h1.response-time', 'h1.no-response'], () => responses(browser, url, settle, blocked)),
    take(['h1.busy-state'], async () => ({ 'h1.busy-state': await busy(browser, url, settle, blocked) })),
    take(['h3.escape', 'h3.focus-return'], () => escape(browser, url, settle, blocked)),
    take(['h9.error-shown', 'h9.error-placed', 'h9.error-kept'], async () => { const f = await forms(browser, url, settle, blocked); errorTexts = f.texts; return f.values; }),
  ]);
  return { values, errors, blocked, errorTexts };
}
