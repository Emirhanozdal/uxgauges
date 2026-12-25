// Signed-in measurement: every browser context the audit opens (the measurement, the probes, the other pages) starts
// with the same cookies, local storage and request headers, so pages behind a sign-in are measured as a signed-in
// visitor sees them. The session comes from a Playwright storage-state file, from a login script run once, or from
// headers. Credentials stay in the user's own files and environment; uxgauges never stores or prints them.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Browser, BrowserContext, CookieData, Page } from 'puppeteer-core';

export interface Session {
  cookies?: CookieData[];
  /** Local storage per origin, as Playwright's storageState writes it. */
  origins?: { origin: string; localStorage: { name: string; value: string }[] }[];
  /** Sent with every request, for example Authorization. */
  headers?: Record<string, string>;
}

/** A login script's default export: sign in on `page` (already open at `url`), using credentials from the environment. */
export type LoginScript = (page: Page, url: string) => Promise<void>;

const sessions = new WeakMap<Browser, Session>();

/** Use `session` for every context opened on `browser` through newContext. */
export function useSession(browser: Browser, session: Session | undefined): void {
  if (session) sessions.set(browser, session);
}
export const hasSession = (browser: Browser) => sessions.has(browser);

export type ColorScheme = 'light' | 'dark';
const schemes = new WeakMap<Browser, ColorScheme>();
/**
 * The colour scheme every page opened through newContext reports. Chrome otherwise takes it from the operating system,
 * so a page with a dark theme would measure differently when the machine switches to dark mode in the evening.
 */
export function useColorScheme(browser: Browser, scheme: ColorScheme = 'light'): void {
  schemes.set(browser, scheme);
}

/** A fresh browser context carrying the browser's session, if any, and its colour scheme (light unless set). */
export async function newContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.createBrowserContext();
  const s = sessions.get(browser);
  const scheme = schemes.get(browser) ?? 'light';
  if (s?.cookies?.length) await context.setCookie(...s.cookies);
  const plain = context.newPage.bind(context);
  context.newPage = async (...a: Parameters<BrowserContext['newPage']>) => {
    const page = await plain(...a);
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
    if (!s) return page;
    if (s.headers && Object.keys(s.headers).length) await page.setExtraHTTPHeaders(s.headers);
    if (s.origins?.length) await page.evaluateOnNewDocument((origins: NonNullable<Session['origins']>) => {
      const o = origins.find((x) => x.origin === location.origin);
      if (o) try { for (const { name, value } of o.localStorage) if (localStorage.getItem(name) === null) localStorage.setItem(name, value); } catch { /* storage blocked */ }
    }, s.origins);
    return page;
  };
  return context;
}

/**
 * A steps script's default export: on a page already loaded at `url`, act as a visitor would to reach the view to measure
 * (open a menu item, pick a tab). For applications that keep the view in memory and not in the address, where loading
 * the address alone shows something else.
 */
export type StepsScript = (page: Page, url: string) => Promise<void>;

const stepsOf = new WeakMap<Browser, StepsScript>();

/** Load a steps script; every page opened on `browser` that the audit measures runs it after loading. */
export async function useSteps(browser: Browser, script: string | undefined): Promise<void> {
  if (!script) return;
  const mod = (await import(pathToFileURL(resolve(script)).href)) as { default?: StepsScript };
  if (typeof mod.default !== 'function') throw new Error(`${script} must export a default async function (page, url) that reaches the view to measure.`);
  stepsOf.set(browser, mod.default);
}

/** Run the browser's steps script, if any, on a loaded page, then wait for what it asked for to arrive. Whether one ran. */
export async function runSteps(page: Page, url: string): Promise<boolean> {
  const steps = stepsOf.get(page.browser());
  if (!steps) return false;
  try { await steps(page, url); }
  catch (e) { throw new Error(`The steps script failed on ${url}: ${e instanceof Error ? e.message : String(e)}`); }
  await page.waitForNetworkIdle({ idleTime: 500, timeout: 15000 }).catch(() => {});
  return true;
}

/** Playwright's storageState format (also what `uxgauges --login ... --save-session` writes). Expiry -1 means a session cookie. */
export function readSession(file: string): Session {
  const raw = JSON.parse(readFileSync(file, 'utf8')) as { cookies?: (CookieData & { expires?: number })[]; origins?: Session['origins'] } | CookieData[];
  const list = Array.isArray(raw) ? raw : raw.cookies ?? [];
  const cookies = list.map((c) => {
    const x: CookieData & { expires?: number } = { ...c };
    if (x.expires === -1 || x.expires === undefined) delete x.expires;
    return x;
  });
  return { cookies, origins: Array.isArray(raw) ? [] : raw.origins ?? [] };
}

/** `Name: value` pairs from the command line. */
export function parseHeaders(lines: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of lines) {
    const i = l.indexOf(':');
    if (i < 1) throw new Error(`--header expects "Name: value", got "${l}"`);
    out[l.slice(0, i).trim()] = l.slice(i + 1).trim();
  }
  return out;
}

/** Run a login script once in a clean context and keep the cookies and local storage it leaves behind. */
export async function login(browser: Browser, script: string, url: string, base: Session = {}): Promise<Session> {
  const mod = (await import(pathToFileURL(resolve(script)).href)) as { default?: LoginScript };
  if (typeof mod.default !== 'function') throw new Error(`${script} must export a default async function (page, url) that signs in.`);
  const context = await browser.createBrowserContext();
  try {
    if (base.cookies?.length) await context.setCookie(...base.cookies);
    const page = await context.newPage();
    if (base.headers) await page.setExtraHTTPHeaders(base.headers);
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 }).catch((e) => { if (!/timeout/i.test(String(e))) throw e; });
    await mod.default(page, url);
    await page.waitForNetworkIdle({ idleTime: 500, timeout: 15000 }).catch(() => {});
    const cookies = (await context.cookies()) as CookieData[];
    // Local storage of every origin the script ended on or passed through is only readable where the page is now.
    const here = await page.evaluate(() => ({ origin: location.origin, localStorage: Object.keys(localStorage).map((name) => ({ name, value: localStorage.getItem(name) ?? '' })) })).catch(() => null);
    return { ...base, cookies, origins: here && here.localStorage.length ? [here] : base.origins ?? [] };
  } finally {
    await context.close().catch(() => {});
  }
}

/** In the page: a sign-in form is showing (a visible password field), the sign that a session did not hold. */
export const SIGN_IN_SHOWN = `(() => Array.from(document.querySelectorAll('input[type=password]')).some((i) => { const r = i.getBoundingClientRect(); return r.width > 0 && r.height > 0; }))()`;
