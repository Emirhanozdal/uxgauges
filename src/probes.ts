// Interaction probes: press Tab, click controls, press Escape, submit forms with invalid input, and watch what the page
// does. Node side only (puppeteer); the safety rules are in docs/probe-safety.md and enforced here:
//   - after the page has loaded, every request that is not GET, HEAD or OPTIONS is aborted, so nothing is ever sent;
//   - navigation of the main frame away from the page is aborted;
//   - controls whose name suggests deleting, paying, ordering, signing out or similar are never clicked;
//   - every probe runs in a fresh browser context that is thrown away afterwards; alerts and prompts are dismissed.
import type { Browser, ElementHandle, Page } from 'puppeteer-core';
import type { Measured, Raw } from './measure';

export const DANGER = /delete|remove|\bsil\b|silin|kaldır|\bpay\b|payment|öde|ödeme|\bbuy\b|satın|\border\b|sipariş|checkout|purchase|transfer|donate|bağış|unsubscribe|abonelik(i)? iptal|log ?out|sign ?out|çıkış|oturumu kapat|deactivate|close account|hesabı kapat|reset|sıfırla|publish|yayınla/i;

export interface ProbeOutput { values: Measured; errors: Record<string, string>; blocked: string[] }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Open the page in a throwaway context with the network guard armed once loading is done. */
async function guarded(browser: Browser, url: string, settle: number, blocked: string[]): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  page.on('dialog', (d) => void d.dismiss().catch(() => {}));
  let armed = false;
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    if (req.isInterceptResolutionHandled()) return;
    const sends = !/^(GET|HEAD|OPTIONS)$/.test(req.method());
    const leaves = armed && req.isNavigationRequest() && req.frame() === page.mainFrame() && req.url().split('#')[0] !== page.url().split('#')[0];
    if (armed && (sends || leaves)) { blocked.push(`${req.method()} ${req.url().slice(0, 120)}`); void req.abort('blockedbyclient').catch(() => {}); return; }
    void req.continue().catch(() => {});
  });
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 }).catch((e) => { if (!/timeout/i.test(String(e))) throw e; });
  await sleep(settle);
  armed = true;
  // Transitions would be caught half-way when styles are read straight after an event.
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' }).catch(() => {});
  return { page, close: () => context.close().catch(() => {}) };
}

/** In-page helpers, evaluated once per page. */
const HELPERS = `(() => {
  const clean = (s) => (s || '').replace(/\\s+/g, ' ').trim();
  const say = (el) => { if (!el || !el.tagName) return 'nothing'; const cls = typeof el.className === 'string' ? el.className.trim().split(/\\s+/).filter(Boolean).slice(0, 2).join('.') : ''; const t = clean(el.innerText || el.value || el.getAttribute('aria-label') || '').slice(0, 40); return el.tagName.toLowerCase() + (el.id ? '#' + el.id : cls ? '.' + cls : '') + (t ? ' "' + t + '"' : ''); };
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width >= 2 && r.height >= 2 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  const look = (el) => { const s = getComputedStyle(el), a = getComputedStyle(el, '::after'), b = getComputedStyle(el, '::before'), p = el.parentElement ? getComputedStyle(el.parentElement) : null; return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.borderColor, s.backgroundColor, s.color, s.textDecorationLine, a.content, a.boxShadow, a.borderColor, a.opacity, b.boxShadow, b.opacity, p && p.boxShadow, p && p.outlineStyle].join('|'); };
  const name = (el) => clean(el.getAttribute('aria-label') || el.innerText || el.value || el.title || '');
  window.__lbx = { clean, say, shown, look, name };
})()`;

// ── keyboard: Tab through the page, read the order and whether focus can be seen
async function keyboard(page: Page): Promise<Record<string, Raw | null>> {
  await page.evaluate(HELPERS);
  await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur?.(); scrollTo(0, 0); });
  type Step = { key: string; say: string; top: number; left: number; focused: string; lost: boolean; frame: boolean; pinned: boolean };
  const steps: Step[] = [];
  const seen = new Map<string, number>();
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    await sleep(60);
    const s = await page.evaluate(() => {
      const x = (window as unknown as { __lbx: { say: (e: Element) => string; look: (e: Element) => string } }).__lbx;
      const el = document.activeElement;
      if (!el || el === document.body) return { key: '', say: 'nothing', top: 0, left: 0, focused: '', lost: true, frame: false, pinned: false };
      let pinned = false;
      for (let p: Element | null = el; p; p = p.parentElement) if (/^(fixed|sticky)$/.test(getComputedStyle(p).position)) { pinned = true; break; }
      if (!el.hasAttribute('data-lbx')) el.setAttribute('data-lbx', String(Math.random()).slice(2));
      const r = el.getBoundingClientRect();
      return { key: el.getAttribute('data-lbx')!, say: x.say(el), top: Math.round(r.top + scrollY), left: Math.round(r.left + scrollX), focused: x.look(el), lost: false, frame: el.tagName === 'IFRAME', pinned };
    }) as Step;
    if (s.frame) break; // focus went into an embedded frame: its order is its own
    if (s.key && seen.has(s.key) && seen.get(s.key) === 0) break; // wrapped back to the first control
    if (s.key) seen.set(s.key, steps.length);
    steps.push(s);
    if (steps.length >= 3 && steps.slice(-3).every((x) => x.key && x.key === s.key)) break; // trapped
  }
  const real = steps.filter((s) => !s.lost);
  if (real.length < 3) return { 'h7.tab-order': null, 'h1.focus-visible': null };
  // Focus visibility: compare each control's style while focused with its style once focus has moved on.
  const unfocused = await page.evaluate((keys: string[]) => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    const x = (window as unknown as { __lbx: { look: (e: Element) => string } }).__lbx;
    return keys.map((k) => { const el = document.querySelector(`[data-lbx="${k}"]`); return el ? x.look(el) : ''; });
  }, real.map((s) => s.key));
  const invisible = real.filter((s, i) => unfocused[i] && unfocused[i] === s.focused);
  // Fixed and sticky controls (cookie bars, headers) have no place in the page flow: steps to or from them are not compared.
  const back: string[] = [];
  let compared = 0;
  for (let i = 1; i < real.length; i++) if (!real[i].pinned && !real[i - 1].pinned && ++compared && real[i].top < real[i - 1].top - 40) back.push(`${real[i - 1].say} → ${real[i].say} jumps up ${real[i - 1].top - real[i].top}px`);
  const trapped = steps.length >= 3 && steps.slice(-3).every((x) => x.key && x.key === steps[steps.length - 1].key);
  return {
    'h7.tab-order': { value: (compared ? back.length / compared : 0) + (trapped ? 1 : 0), n: compared, evidence: [...(trapped ? [`keyboard focus is trapped on ${steps[steps.length - 1].say}`] : []), ...back.slice(0, 6), `order: ${real.slice(0, 12).map((s) => s.say.slice(0, 30)).join(' → ')}${real.length > 12 ? ' …' : ''}`] },
    'h1.focus-visible': { value: 1 - invisible.length / real.length, n: real.length, evidence: [...invisible.slice(0, 6).map((s) => `${s.say} shows no change when reached with Tab`), 'measured by pressing Tab through the page'] },
  };
}

// ── clicks: how fast does the page react to a control
async function responses(browser: Browser, url: string, settle: number, blocked: string[]): Promise<Raw | null> {
  const { page, close } = await guarded(browser, url, settle, blocked);
  let picks: string[] = [];
  try {
    await page.evaluate(HELPERS);
    picks = await page.evaluate((danger: string) => {
      const x = (window as unknown as { __lbx: { shown: (e: Element) => boolean; name: (e: Element) => string } }).__lbx;
      const re = new RegExp(danger, 'i');
      const all = Array.from(document.querySelectorAll('button:not([type=submit]):not([disabled]), [role=button], [role=tab], [aria-expanded], summary'))
        .filter((el) => x.shown(el) && !el.closest('form') && !(el instanceof HTMLAnchorElement && el.getAttribute('href') && !el.getAttribute('href')!.startsWith('#')) && x.name(el) && !re.test(x.name(el)) && el.getBoundingClientRect().top < innerHeight * 2);
      all.sort((a, b) => Number(b.hasAttribute('aria-expanded') || b.matches('[role=tab], summary')) - Number(a.hasAttribute('aria-expanded') || a.matches('[role=tab], summary')));
      return all.slice(0, 5).map((el, i) => { el.setAttribute('data-lbx-pick', String(i)); return String(i); });
    }, DANGER.source);
  } finally { await close(); }
  if (!picks.length) return null;
  const results: { say: string; ms: number | null }[] = [];
  for (const pick of picks) {
    const { page, close } = await guarded(browser, url, Math.min(settle, 1200), blocked);
    try {
      await page.evaluate(HELPERS);
      // Same selection on a fresh copy of the page, so earlier clicks leave no trace.
      const found = await page.evaluate((danger: string, n: number) => {
        const x = (window as unknown as { __lbx: { shown: (e: Element) => boolean; name: (e: Element) => string } }).__lbx;
        const re = new RegExp(danger, 'i');
        const all = Array.from(document.querySelectorAll('button:not([type=submit]):not([disabled]), [role=button], [role=tab], [aria-expanded], summary'))
          .filter((el) => x.shown(el) && !el.closest('form') && !(el instanceof HTMLAnchorElement && el.getAttribute('href') && !el.getAttribute('href')!.startsWith('#')) && x.name(el) && !re.test(x.name(el)) && el.getBoundingClientRect().top < innerHeight * 2);
        all.sort((a, b) => Number(b.hasAttribute('aria-expanded') || b.matches('[role=tab], summary')) - Number(a.hasAttribute('aria-expanded') || a.matches('[role=tab], summary')));
        const el = all[n];
        if (!el) return '';
        el.setAttribute('data-lbx-click', '1');
        el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
        const w = window as unknown as { __lbxT0: number; __lbxT1: number };
        w.__lbxT0 = 0; w.__lbxT1 = 0;
        addEventListener('pointerdown', () => { w.__lbxT0 = performance.now(); }, { capture: true, once: true });
        new MutationObserver((_m, obs) => { if (w.__lbxT0 && !w.__lbxT1) { w.__lbxT1 = performance.now(); obs.disconnect(); } }).observe(document.documentElement, { attributes: true, childList: true, subtree: true, characterData: true });
        return (window as unknown as { __lbx: { say: (e: Element) => string } }).__lbx.say(el);
      }, DANGER.source, Number(pick));
      if (!found) continue;
      const el = await page.$('[data-lbx-click]');
      await el?.click().catch(() => {});
      await sleep(1500);
      const t = await page.evaluate(() => { const w = window as unknown as { __lbxT0: number; __lbxT1: number }; return w.__lbxT0 && w.__lbxT1 ? w.__lbxT1 - w.__lbxT0 : null; });
      results.push({ say: found, ms: t === null ? null : Math.round(t) });
    } finally { await close(); }
  }
  if (!results.length) return null;
  const fast = results.filter((r) => r.ms !== null && r.ms <= 100);
  return { value: fast.length / results.length, n: results.length, evidence: results.map((r) => `${r.say}: ${r.ms === null ? 'no change to the page within 1.5 s' : `the page changed after ${r.ms} ms`}`) };
}

// ── Escape: open what opens, press Escape, see whether it closes and where focus lands
async function escape(browser: Browser, url: string, settle: number, blocked: string[]): Promise<Record<string, Raw | null>> {
  // A disclosure (accordion, "Details") need not close on Escape; only popups count: menus, dialogs, listboxes and layers.
  const pickTriggers = (danger: string) => {
    const popupTarget = (el: Element) => {
      const id = el.getAttribute('aria-controls')?.split(' ')[0];
      const t = id ? document.getElementById(id) : null;
      if (!t) return false;
      return t.matches('dialog, [role=dialog], [role=alertdialog], [role=menu], [role=listbox], [aria-modal=true]') || /^(fixed|absolute)$/.test(getComputedStyle(t).position);
    };
    const x = (window as unknown as { __lbx: { shown: (e: Element) => boolean; name: (e: Element) => string } }).__lbx;
    const re = new RegExp(danger, 'i');
    return Array.from(document.querySelectorAll('[aria-haspopup]:not([aria-haspopup=false]), [aria-expanded=false][aria-controls], button, [role=button]'))
      .filter((el) => x.shown(el) && !el.closest('form') && !re.test(x.name(el)) && (el.matches('[aria-haspopup]:not([aria-haspopup=false])') || popupTarget(el) || /menu|menü|search|\bara\b|arama|filter|filtre|sign in|log in|giriş|cart|sepet|language|\bdil\b|share|paylaş/i.test(x.name(el))))
      .slice(0, 4);
  };
  const { page, close } = await guarded(browser, url, settle, blocked);
  let count = 0;
  try { await page.evaluate(HELPERS); count = await page.evaluate((d: string, f: string) => (new Function('danger', `return (${f})(danger)`) as (d: string) => Element[])(d).length, DANGER.source, pickTriggers.toString()); } finally { await close(); }
  const opened: { say: string; closed: boolean; returned: boolean }[] = [];
  for (let i = 0; i < count; i++) {
    const { page, close } = await guarded(browser, url, Math.min(settle, 1200), blocked);
    try {
      await page.evaluate(HELPERS);
      const say = await page.evaluate((d: string, f: string, n: number) => {
        const el = (new Function('danger', `return (${f})(danger)`) as (d: string) => Element[])(d)[n];
        if (!el) return '';
        el.setAttribute('data-lbx-trigger', '1');
        el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
        const x = (window as unknown as { __lbx: { shown: (e: Element) => boolean; say: (e: Element) => string } }).__lbx;
        (window as unknown as { __lbxBefore: Set<Element> }).__lbxBefore = new Set(Array.from(document.querySelectorAll('dialog, [role=dialog], [role=alertdialog], [aria-modal=true], [role=menu], [role=listbox]')).filter(x.shown));
        return x.say(el);
      }, DANGER.source, pickTriggers.toString(), i);
      if (!say) continue;
      const handle = await page.$('[data-lbx-trigger]');
      await handle?.click().catch(() => {});
      await sleep(700);
      const state = () => page.evaluate(() => {
        const x = (window as unknown as { __lbx: { shown: (e: Element) => boolean } }).__lbx;
        const t = document.querySelector('[data-lbx-trigger]');
        const before = (window as unknown as { __lbxBefore: Set<Element> }).__lbxBefore;
        const layers = Array.from(document.querySelectorAll('dialog, [role=dialog], [role=alertdialog], [aria-modal=true], [role=menu], [role=listbox]')).filter((e) => x.shown(e) && !before.has(e)).length;
        const controlled = t?.getAttribute('aria-controls') ? document.getElementById(t.getAttribute('aria-controls')!.split(' ')[0]) : null;
        return { expanded: t?.getAttribute('aria-expanded') === 'true', layers, controlledShown: !!controlled && x.shown(controlled), focusOnTrigger: !!t && (document.activeElement === t || t.contains(document.activeElement)) };
      });
      const open = await state();
      if (!open.expanded && !open.layers && !open.controlledShown) continue; // nothing opened: nothing to test
      // Focus starts inside what opened, as it would for a keyboard user who just opened it.
      await page.keyboard.press('Escape');
      await sleep(500);
      const after = await state();
      const closed = !(after.expanded || after.layers || (open.controlledShown && after.controlledShown));
      opened.push({ say, closed, returned: closed && after.focusOnTrigger });
    } finally { await close(); }
  }
  if (!opened.length) return { 'h3.escape': null, 'h3.focus-return': null };
  const closed = opened.filter((o) => o.closed);
  return {
    'h3.escape': { value: closed.length / opened.length, n: opened.length, evidence: opened.map((o) => `${o.say}: ${o.closed ? 'closed with Escape' : 'stayed open after Escape'}`) },
    'h3.focus-return': closed.length ? { value: closed.filter((o) => o.returned).length / closed.length, n: closed.length, evidence: closed.map((o) => `${o.say}: focus ${o.returned ? 'returned to it' : 'did not return to it'}`) } : null,
  };
}

// ── forms: submit with invalid input and see what the visitor is told
async function forms(browser: Browser, url: string, settle: number, blocked: string[]): Promise<Record<string, Raw | null>> {
  const pickForms = (danger: string) => {
    const x = (window as unknown as { __lbx: { shown: (e: Element) => boolean; name: (e: Element) => string } }).__lbx;
    const re = new RegExp(danger, 'i');
    return Array.from(document.forms).filter((f) => {
      const fields = Array.from(f.elements).filter((e) => e.matches('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=image]), select, textarea') && x.shown(e)) as HTMLInputElement[];
      if (!fields.length || f.closest('[role=search]') || f.getAttribute('role') === 'search') return false;
      if (fields.length === 1 && /search|^q$|^s$|query|arama/i.test(`${fields[0].type} ${fields[0].name} ${fields[0].placeholder}`)) return false;
      const submit = f.querySelector('button:not([type=button]):not([type=reset]), input[type=submit]');
      if (submit && re.test(x.name(submit))) return false;
      return fields.some((e) => e.required || e.getAttribute('aria-required') === 'true' || /^(email|tel|url)$/.test(e.type) || e.pattern || e.minLength > 0);
    }).slice(0, 3);
  };
  const { page, close } = await guarded(browser, url, settle, blocked);
  let count = 0;
  try { await page.evaluate(HELPERS); count = await page.evaluate((d: string, f: string) => (new Function('danger', `return (${f})(danger)`) as (d: string) => Element[])(d).length, DANGER.source, pickForms.toString()); } finally { await close(); }
  if (!count) return { 'h9.error-shown': null, 'h9.error-placed': null, 'h9.error-kept': null };
  const out: { say: string; shown: boolean | null; placed: boolean; kept: boolean; how: string }[] = [];
  for (let i = 0; i < count; i++) {
    const { page, close } = await guarded(browser, url, Math.min(settle, 1200), blocked);
    const sentBefore = blocked.length;
    try {
      await page.evaluate(HELPERS);
      const say = await page.evaluate((d: string, f: string, n: number) => {
        const form = (new Function('danger', `return (${f})(danger)`) as (d: string) => HTMLFormElement[])(d)[n];
        if (!form) return '';
        form.setAttribute('data-lbx-form', '1');
        form.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
        const w = window as unknown as { __lbxInvalid: number; __lbxText: Set<string> };
        w.__lbxInvalid = 0;
        form.addEventListener('invalid', () => { w.__lbxInvalid++; }, true);
        const x = (window as unknown as { __lbx: { shown: (e: Element) => boolean; clean: (s: string) => string; say: (e: Element) => string } }).__lbx;
        w.__lbxText = new Set(Array.from(document.querySelectorAll('body *')).filter((e) => e.childElementCount === 0 && x.shown(e)).map((e) => x.clean((e as HTMLElement).innerText)).filter(Boolean));
        return x.say(form);
      }, DANGER.source, pickForms.toString(), i);
      if (!say) continue;
      // Fill what can be filled wrongly; leave required text fields empty.
      const typed: { sel: string; value: string }[] = [];
      const fields = await page.$$('[data-lbx-form] input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=image]):not([type=checkbox]):not([type=radio]):not([type=password]):not([type=file])');
      let k = 0;
      for (const f of fields) {
        const info = await f.evaluate((e) => ({ type: (e as HTMLInputElement).type, required: (e as HTMLInputElement).required || e.getAttribute('aria-required') === 'true', shown: (window as unknown as { __lbx: { shown: (e: Element) => boolean } }).__lbx.shown(e) }));
        if (!info.shown) continue;
        const value = info.type === 'email' ? 'not-an-email' : info.type === 'tel' ? 'abc' : info.type === 'url' ? 'not a url' : info.required ? '' : info.type === 'text' || info.type === 'search' ? 'Test' : '';
        if (!value) continue;
        await f.evaluate((e, n) => e.setAttribute('data-lbx-field', String(n)), k);
        await (f as ElementHandle<HTMLInputElement>).type(value, { delay: 5 }).catch(() => {});
        typed.push({ sel: `[data-lbx-field="${k}"]`, value });
        k++;
      }
      const submit = await page.$('[data-lbx-form] button:not([type=button]):not([type=reset]), [data-lbx-form] input[type=submit]');
      if (submit) await submit.click().catch(() => {}); else await page.keyboard.press('Enter');
      await sleep(1500);
      const res = await page.evaluate((sels: { sel: string; value: string }[]) => {
        const x = (window as unknown as { __lbx: { shown: (e: Element) => boolean; clean: (s: string) => string } }).__lbx;
        const w = window as unknown as { __lbxInvalid: number; __lbxText: Set<string> };
        const form = document.querySelector('[data-lbx-form]');
        const fresh = Array.from(document.querySelectorAll('body *')).filter((e) => e.childElementCount === 0 && x.shown(e)).filter((e) => { const t = x.clean((e as HTMLElement).innerText); return t && !w.__lbxText.has(t) && t.length < 200; });
        const invalid = Array.from(document.querySelectorAll('[aria-invalid=true]')).filter(x.shown);
        const fields = form ? Array.from(form.querySelectorAll('input:not([type=hidden]), select, textarea')).filter(x.shown) : [];
        // An error is placed when it is linked to its field or sits right by it.
        const near = (msg: Element) => fields.some((f) => { const a = f.getBoundingClientRect(), b = msg.getBoundingClientRect(); return Math.abs(b.top - a.bottom) < 80 || Math.abs(a.top - b.bottom) < 40 ? b.right > a.left - 40 && b.left < a.right + 40 : false; });
        const linked = invalid.some((f) => (f.getAttribute('aria-describedby') || f.getAttribute('aria-errormessage') || '').split(/\s+/).some((id) => { const m = id && document.getElementById(id); return !!m && x.shown(m) && x.clean(m.textContent || '').length > 0; }));
        const kept = sels.every((s) => { const f = document.querySelector(s.sel) as HTMLInputElement | null; return !!f && f.value === s.value; });
        return { native: w.__lbxInvalid, fresh: fresh.slice(0, 4).map((e) => x.clean((e as HTMLElement).innerText).slice(0, 60)), invalid: invalid.length, placed: linked || fresh.some(near), kept, gone: !form };
      }, typed);
      const sent = blocked.length > sentBefore;
      const shown = res.native > 0 || res.invalid > 0 || res.fresh.length > 0;
      const how = res.native > 0 ? 'the browser\'s own validation message' : res.fresh.length ? `new text: "${res.fresh.join('" · "')}"` : res.invalid ? 'fields marked aria-invalid' : sent ? 'nothing on the page; the form tried to send (the request was blocked), so it may check on the server' : 'nothing';
      out.push({ say, shown: !shown && sent ? null : shown, placed: res.native > 0 || res.placed, kept: res.kept, how });
    } finally { await close(); }
  }
  const judged = out.filter((o) => o.shown !== null);
  const withErr = judged.filter((o) => o.shown);
  const ev = (f: (o: typeof out[number]) => string) => out.map(f);
  return {
    'h9.error-shown': judged.length ? { value: withErr.length / judged.length, n: judged.length, evidence: ev((o) => `${o.say}: ${o.how}`) } : null,
    'h9.error-placed': withErr.length ? { value: withErr.filter((o) => o.placed).length / withErr.length, n: withErr.length, evidence: withErr.map((o) => `${o.say}: the message is ${o.placed ? 'next to or linked to its field' : 'away from the field and not linked to it'}`) } : null,
    'h9.error-kept': out.length ? { value: out.filter((o) => o.kept).length / out.length, n: out.length, evidence: out.map((o) => `${o.say}: ${o.kept ? 'what was typed is still there' : 'what was typed was lost'}`) } : null,
  };
}

/** Run every probe against a URL. Each failure is recorded per rule, never thrown. */
export async function runProbes(browser: Browser, url: string, settle: number): Promise<ProbeOutput> {
  const blocked: string[] = [];
  const values: Measured = {}, errors: Record<string, string> = {};
  const take = async (ids: string[], fn: () => Promise<Record<string, Raw | null>>) => {
    try { Object.assign(values, await fn()); } catch (e) { for (const id of ids) errors[id] = `probe failed: ${e instanceof Error ? e.message : String(e)}`; }
  };
  await Promise.all([
    take(['h7.tab-order', 'h1.focus-visible'], async () => { const { page, close } = await guarded(browser, url, settle, blocked); try { return await keyboard(page); } finally { await close(); } }),
    take(['h1.response-time'], async () => ({ 'h1.response-time': await responses(browser, url, settle, blocked) })),
    take(['h3.escape', 'h3.focus-return'], () => escape(browser, url, settle, blocked)),
    take(['h9.error-shown', 'h9.error-placed', 'h9.error-kept'], () => forms(browser, url, settle, blocked)),
  ]);
  return { values, errors, blocked };
}
