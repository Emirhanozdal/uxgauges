// Node side: load a page in Chrome at desktop and phone width, inject axe-core and the measuring script, build the report.
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser, Page } from 'puppeteer-core';
import { hasSession, login, newContext, SIGN_IN_SHOWN, useColorScheme, useSession, type ColorScheme, type Session } from './session';
import type { Measurement, Raw } from './measure';
import { siteFiles } from './robots';
export { robotsDisallows } from './robots';
import { buildReport, type Report, type Visual } from './report';
import { runProbes } from './probes';
import { analyzePng, attentionPng, backgroundLuminance } from './pixels-node';
import { PIXEL_RULES, pixelValues } from './pixel-values';
import { judge, type JudgeOptions } from './judge';
import { crossPages, NAV_SIGNATURE, type NavSignature } from './pages';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
/** The measuring script as source, for any host that can evaluate it in a page. Defines window.__uxgauges. */
export const pageScript = () => readFileSync(join(here, 'page.js'), 'utf8');
const axeScript = () => readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const CHROME = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'];

/** A bot check, an access wall or an error page stands where the page should be. Measuring it would describe the wall. */
export class BlockedError extends Error {
  constructor(url: string, why: string) {
    super(`${url} served a bot check or access wall instead of the page (${why}), so it was not measured. Measure it from a browser where it loads normally, for example with the Layerbench extension, or run against your own deployment.`);
    this.name = 'BlockedError';
  }
}

/** Share of a 10x10 grid (cell centres) over the viewport whose topmost element sits in a fixed-position layer. */
const COVERED = `(() => {
  let hit = 0;
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
    let e = document.elementFromPoint((i + 0.5) * innerWidth / 10, (j + 0.5) * innerHeight / 10);
    for (; e && e !== document.body && e !== document.documentElement; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') { hit++; break; }
  }
  return hit / 100;
})()`;
const BLOCKED = `(() => {
  const body = document.body ? document.body.innerText : '';
  // Walls are short pages; a long page that mentions "captcha" or "access denied" is content, not a wall.
  if (body.length < 1500) {
    const m = /just a moment|bir dakika lütfen|attention required|access denied|access to this page has been denied|403 forbidden|prove your humanity|verify you are human|checking your browser|are you a robot|güvenlik doğrulaması|pardon our interruption|request unsuccessful/i.exec(document.title + ' ' + body);
    if (m) return 'the page says "' + m[0] + '"';
  }
  if (document.querySelector('#challenge-form, #challenge-running, #px-captcha, iframe[src*="challenges.cloudflare.com"]')) return 'the page shows a bot challenge';
  for (const f of document.querySelectorAll('iframe[src*="captcha"]')) {
    const r = f.getBoundingClientRect();
    if (r.width * r.height > innerWidth * innerHeight * 0.1 && body.length < 1500) return 'the page shows a captcha';
  }
  return '';
})()`;

/** Chrome flags for measuring: let pages start media with sound, as a browser does for an engaged visitor (WCAG 1.4.2 is about what the page does). */
export const LAUNCH_ARGS = ['--no-first-run', '--disable-extensions', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required'];

export interface AuditOptions {
  /** Measure at phone width as well. Default true. */
  mobile?: boolean;
  browser?: Browser;
  /** Milliseconds to wait after the network settles, for late scripts and entrance animations. Default 2000. */
  settle?: number;
  /** Run the interaction probes (Tab, clicks, Escape, invalid form submissions; nothing is ever sent). Default true. */
  probes?: boolean;
  /** Answer the judged rules with Claude (needs Anthropic credentials; costs API usage). Default false. */
  judge?: boolean | JudgeOptions;
  /** Visit up to three pages linked from the main navigation to check that it stays consistent (ordinary visits). Default true. */
  pages?: boolean;
  /** Measure the screenshot clutter metrics (contour density, colourfulness, feature congestion, subband entropy). About 2.5 s at desktop size. Default true. */
  pixels?: boolean;
  /** Measure signed in: cookies, local storage and headers given to every page the audit opens. */
  session?: Session;
  /** A script whose default export signs in (page, url); run once before measuring, its cookies then used throughout. */
  login?: string;
  /** Called with the session a login script made, for example to save it. */
  onSession?: (session: Session) => void;
  /** The colour scheme pages are told the visitor prefers. Default light, whatever the operating system is set to. */
  colorScheme?: ColorScheme;
  /** Keep a screenshot of the whole page (up to five screens), where each rule's elements are on it, and an attention estimate, for the HTML report. Default false. */
  visual?: boolean;
}

const VIEWPORTS = {
  desktop: { width: 1440, height: 900, deviceScaleFactor: 1 },
  mobile: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
};
const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

/**
 * Spectral residual saliency times a position prior: on web pages the eye starts at the top left (Buscher, Cutrell and
 * Morris 2009). On the 148 pages of FiWI (Shen and Zhao 2014) the product, with these values fixed beforehand, predicts
 * fixations better than either part (docs/attention.md). Below the first screen, where FiWI has no data, the prior
 * keeps its value at the fold and halves with each further screen.
 */
export function withPrior(a: { w: number; h: number; v: number[] }, width: number, screen: number): { w: number; h: number; v: number[] } {
  const cell = width / a.w;
  const prior = (x: number, y: number) => {
    const px = (x - 0.25) / 0.35, fy = Math.min(y, 1), py = (fy - 0.2) / 0.35;
    return Math.exp(-(px * px + py * py) / 2) * (y > 1 ? 0.5 ** (y - 1) : 1);
  };
  const v = a.v.map((s, i) => s * prior(((i % a.w) + 0.5) / a.w, ((Math.floor(i / a.w) + 0.5) * cell) / screen));
  const max = Math.max(...v);
  return { ...a, v: v.map((x) => Math.round((max > 0 ? x / max : 0) * 1000) / 1000) };
}

const SHOT_SCREENS = 5;
/** The whole page as a picture (up to five screens), the boxes behind each rule's evidence and the controls, and an attention estimate. */
async function capture(page: Page): Promise<Visual> {
  const b = (await page.evaluate(() => (window as unknown as { __uxgauges: { boxes: () => { marks: Record<string, number[][]>; controls: { say: string; box: number[] }[]; width: number; height: number } } }).__uxgauges.boxes())) as { marks: Record<string, number[][]>; controls: { say: string; box: number[] }[]; width: number; height: number };
  const vp = page.viewport() ?? VIEWPORTS.desktop;
  const height = Math.min(b.height, vp.height * SHOT_SCREENS);
  // Scroll through once so images that load as they come into view are in the picture.
  for (let y = vp.height; y < height; y += vp.height) { await page.evaluate((v) => scrollTo(0, v), y); await new Promise((r) => setTimeout(r, 150)); }
  await page.evaluate(() => scrollTo(0, 0));
  await new Promise((r) => setTimeout(r, 400));
  const clip = { x: 0, y: 0, width: vp.width, height };
  const png = await page.screenshot({ type: 'png', clip, captureBeyondViewport: true });
  const jpeg = await page.screenshot({ type: 'jpeg', quality: 70, clip, captureBeyondViewport: true, encoding: 'base64' });
  return { image: `data:image/jpeg;base64,${jpeg}`, width: vp.width, height, pageHeight: b.height, marks: b.marks, controls: b.controls, attention: withPrior(attentionPng(png, vp.width), vp.width, vp.height) };
}

async function measureAt(browser: Browser, url: string, at: 'desktop' | 'mobile', settle: number, pixels = true, visual = false): Promise<{ m: Measurement; shot: Uint8Array | null; nav: NavSignature | null; zoom: Measurement | null; visual: Visual | null }> {
  const context = await newContext(browser);
  try {
    const page: Page = await context.newPage();
    await page.setViewport(VIEWPORTS[at]);
    // Long tasks are not kept in the performance buffer: record them from the first script on.
    await page.evaluateOnNewDocument(() => { try { const w = window as unknown as { __lbxLong: { startTime: number; duration: number }[] }; w.__lbxLong = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) w.__lbxLong.push({ startTime: e.startTime, duration: e.duration }); }).observe({ type: 'longtask', buffered: true }); } catch { /* not supported */ } });
    let cdp: Awaited<ReturnType<Page['createCDPSession']>> | null = null;
    if (at === 'mobile') {
      await page.setUserAgent(MOBILE_UA);
      // The phone load runs on Lighthouse's mobile settings (slow 4G, a CPU four times slower), so load timings are
      // comparable with the thresholds; throttling is lifted before the page is measured.
      cdp = await page.createCDPSession();
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    }
    let navFailure = '';
    page.on('requestfailed', (r) => { if (r.isNavigationRequest() && r.frame() === page.mainFrame()) navFailure = r.failure()?.errorText ?? ''; });
    // Uncaught script errors while the page loads and settles: each one stopped a script part way.
    const scriptErrors: string[] = [];
    page.on('pageerror', (e) => { const err = e as Error; const where = /(https?:\/\/[^\s)]+?):\d+:\d+/.exec(String(err.stack ?? ''))?.[1]; scriptErrors.push(`${String(err.message ?? err).split('\n')[0].slice(0, 140)}${where ? ` (${where.replace(/[?#].*$/, '').slice(0, 100)})` : ''}`); });
    const res = await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 }).catch((e) => { if (!/timeout/i.test(String(e)) || page.url() === 'about:blank') throw new Error(`Could not load ${url}: ${String(e instanceof Error ? e.message : e).replace(/ at \S+$/, '')}`); return null; });
    await new Promise((r) => setTimeout(r, settle));
    if (cdp) { await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); }
    // A wall that answers 403 with an empty body leaves Chrome on its own error page: report the status, not a failed load.
    if (res && [401, 403, 429, 503].includes(res.status()) && /^chrome-error:/.test(page.url())) throw new BlockedError(url, `the site answered ${res.status()}`);
    if (/^(chrome-error:|about:blank)/.test(page.url())) throw new Error(`Could not load ${url}${navFailure ? `: ${navFailure}` : ''}`);
    if (hasSession(browser) && page.url().split('#')[0] !== url.split('#')[0] && (await page.evaluate(SIGN_IN_SHOWN))) throw new Error(`The session did not hold: ${url} went to ${page.url()}, which asks to sign in. Renew the session file or check the login script.`);
    const why = (await page.evaluate(BLOCKED)) as string;
    if (why || (res && [401, 403, 429, 503].includes(res.status()))) throw new BlockedError(url, why || `the site answered ${res!.status()}`);
    const loadErrors = scriptErrors.slice(); // before anything of ours runs in the page
    await page.evaluate(axeScript());
    await page.evaluate(pageScript());
    await page.evaluate(() => scrollTo(0, 0));
    // A fixed layer over most of the first screen (an interstitial ad, a full-screen consent wall) means the screenshot
    // shows the layer, not the page: sample a 10x10 grid and look for a fixed-position element on top.
    const covered = at === 'desktop' ? ((await page.evaluate(COVERED).catch(() => 0)) as number) : 0;
    const shot = at === 'desktop' ? await page.screenshot({ type: 'png' }) : null;
    const nav = at === 'desktop' ? ((await page.evaluate(NAV_SIGNATURE).catch(() => null)) as NavSignature | null) : null;
    const m = (await page.evaluate((a) => (window as unknown as { __uxgauges: { measure: (a: string) => Promise<Measurement> } }).__uxgauges.measure(a), at)) as Measurement;
    if (at === 'desktop') { const f = await siteFiles(page.url()); Object.assign(m.values, f.values); Object.assign(m.errors, f.errors); }
    // Before anything else measures again: the marks are those of this measurement.
    let vis: Visual | null = null;
    if (visual && at === 'desktop') vis = await capture(page).catch(() => null);
    if (at === 'desktop') { const uniq = [...new Set(loadErrors)]; m.values['p.script-errors'] = { value: loadErrors.length, evidence: uniq.length ? uniq.slice(0, 6) : ['no uncaught script errors while the page loaded'] }; }
    if (shot && m.contrastUnsure?.length && !m.errors['l.contrast']) {
      // Text over images and gradients: screenshot with that text made transparent, then the text colour against the
      // 10th, 50th and 90th percentile of what is behind it; the worst of the three decides.
      try {
        // Inline styles set from script: a site's Content-Security-Policy can block an added <style>, not this.
        await page.evaluate(() => { for (const el of document.querySelectorAll<HTMLElement>('[data-lbx-cu], [data-lbx-cu] *')) { el.style.setProperty('color', 'transparent', 'important'); el.style.setProperty('-webkit-text-fill-color', 'transparent', 'important'); el.style.setProperty('text-shadow', 'none', 'important'); el.style.setProperty('caret-color', 'transparent', 'important'); } });
        await new Promise((r) => setTimeout(r, 100));
        const bare = await page.screenshot({ type: 'png' });
        const lum = backgroundLuminance(bare, m.contrastUnsure.map((u) => u.box));
        const lin = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
        const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const raw = m.values['l.contrast'] ?? { value: 0, n: 0, evidence: [] };
        let bad = Math.round(raw.value * (raw.n ?? 0)), n = raw.n ?? 0;
        const found: string[] = [];
        m.contrastUnsure.forEach((u, i) => {
          const t = 0.2126 * lin(u.color[0]) + 0.7152 * lin(u.color[1]) + 0.0722 * lin(u.color[2]);
          const worst = Math.min(...lum[i].map((b) => ratio(t, b)));
          // Text drawn in the colour of what is behind it is hidden on purpose, not low contrast.
          if (Math.max(...lum[i].map((b) => ratio(t, b))) < 1.1) return;
          n++;
          // A small margin for anti-aliased edges in the screenshot.
          if (worst < u.need - 0.05) { bad++; found.push(`${u.say}: ${worst.toFixed(1)}:1 against part of the image or gradient behind it (need ${u.need}:1)`); }
        });
        m.values['l.contrast'] = { value: n ? bad / n : 0, n, evidence: [...found.slice(0, 4), ...raw.evidence.filter((e) => !/could not decide/.test(e)), `${m.contrastUnsure.length} element${m.contrastUnsure.length === 1 ? '' : 's'} axe-core could not decide were read from a screenshot`] };
      } catch (e) { m.values['l.contrast']?.evidence.push(`text over images could not be checked: ${e instanceof Error ? e.message : String(e)}`); }
    }
    // WCAG 1.4.4 and 1.4.10: the page at 200% zoom on a 1280px-wide window, as W3C ACT tests it: a viewport of 640x400
    // drawn at twice the density.
    // After the contrast screenshot: going back from the zoomed viewport can leave the layout settling.
    let zoom: Measurement | null = null;
    if (at === 'desktop') {
      await page.setViewport({ width: 640, height: 400, deviceScaleFactor: 2 });
      await new Promise((r) => setTimeout(r, 400));
      zoom = (await page.evaluate(() => (window as unknown as { __uxgauges: { measure: (a: string) => Promise<Measurement> } }).__uxgauges.measure('zoom')).catch(() => null)) as Measurement | null;
      await page.setViewport(VIEWPORTS.desktop);
    }
    if (shot && pixels && covered >= 0.8) {
      // Measured twice on bbc.com/news, the clutter metrics read 0.59% and 4.14% contour density: once an empty
      // backdrop, once a full-screen video ad. Neither is the page.
      for (const id of PIXEL_RULES) m.errors[id] = `not measured: a fixed layer covered ${Math.round(covered * 100)}% of the first screen when it was captured`;
    } else if (shot && pixels) {
      try { Object.assign(m.values, pixelValues(analyzePng(shot, VIEWPORTS[at].width))); }
      catch (e) { for (const id of PIXEL_RULES) m.errors[id] = `pixel metrics failed: ${e instanceof Error ? e.message : String(e)}`; }
    }
    return { m, shot, nav, zoom, visual: vis };
  } finally {
    await context.close().catch(() => {});
  }
}

export async function audit(url: string, opts: AuditOptions = {}): Promise<Report> {
  const puppeteer = (await import('puppeteer-core')).default;
  const executablePath = CHROME.find((p) => p && existsSync(p));
  if (!opts.browser && !executablePath) throw new Error('Chrome not found. Set CHROME_PATH to a Chrome or Chromium binary.');
  const browser = opts.browser ?? (await puppeteer.launch({ executablePath, headless: true, args: LAUNCH_ARGS }));
  try {
    useColorScheme(browser, opts.colorScheme ?? 'light');
    const session = opts.login ? await login(browser, opts.login, url, opts.session) : opts.session;
    if (opts.login && session) opts.onSession?.(session);
    useSession(browser, session);
    const settle = opts.settle ?? 2000;
    const runs = [measureAt(browser, url, 'desktop', settle, opts.pixels !== false, opts.visual === true)];
    if (opts.mobile !== false) runs.push(measureAt(browser, url, 'mobile', settle));
    // Other pages are visited once the home page's navigation is known, alongside the probes.
    const pagesRun = opts.pages === false ? Promise.resolve(null) : runs[0].then((d) => (d.nav ? crossPages(browser, d.nav, settle, BLOCKED) : null)).then((v) => ({ v }), (e: unknown) => ({ e: e instanceof Error ? e.message : String(e) }));
    const [shots, probes, pages] = await Promise.all([Promise.all(runs), opts.probes === false ? null : runProbes(browser, url, settle), pagesRun]);
    const measured = shots.map((x) => x.m);
    const desk = measured[0];
    // Reflow rules report the worse of the phone screen and 200% zoom.
    const phone = measured.find((x) => x.at === 'mobile'), zoomed = shots[0].zoom;
    if (phone && zoomed) for (const id of ['l.text-clipped', 'l.text-overlap']) {
      const z = zoomed.values[id], p = phone.values[id];
      if (z && (!p || z.value > p.value)) phone.values[id] = { ...z, evidence: [`at 200% zoom (${zoomed.width}×${zoomed.height})`, ...z.evidence] };
      else if (p && z) p.evidence = [...p.evidence, `at 200% zoom: ${Math.round(z.value * 1000) / 10}%`];
      if (id in phone.errors && z) delete phone.errors[id];
    }
    if (pages) {
      if ('e' in pages) desk.errors['h4.across-pages'] = `cross-page check failed: ${pages.e}`;
      else {
        desk.values['h4.across-pages'] = pages.v;
        if (pages.v) desk.notes = [...(desk.notes ?? []), `To check that navigation stays consistent, ${pages.v.evidence.length === 1 ? 'one other page' : `${pages.v.evidence.length} other pages`} linked from the main navigation ${pages.v.evidence.length === 1 ? 'was' : 'were'} visited, as ordinary visits.`];
      }
    }
    if (probes) {
      Object.assign(desk.values, probes.values);
      for (const [id, e] of Object.entries(probes.errors)) { desk.errors[id] = e; delete desk.values[id]; }
      desk.notes = [...(desk.notes ?? []), `Interaction probes pressed Tab, clicked controls, pressed Escape and submitted forms with invalid input, each on a fresh copy of the page. While those copies loaded, only GET requests were let through; once loaded, they were cut off from the network, so nothing the probes did was sent${probes.blocked.length ? ` (${probes.blocked.length} request${probes.blocked.length === 1 ? '' : 's'} blocked)` : ''}.`];
    }
    if (opts.judge && desk.digest && shots[0].shot) {
      // The texts the form probe saw appear after an invalid submission, for the question whether they say how to fix it.
      const seen = probes?.errorTexts ?? [];
      const j = await judge(desk.digest, shots[0].shot, seen, opts.judge === true ? {} : opts.judge);
      Object.assign(desk.values, j.values);
      Object.assign(desk.errors, j.errors);
      desk.ratings = j.ratings;
      desk.notes = [...(desk.notes ?? []), ...j.notes];
    }
    if (session) desk.notes = [...(desk.notes ?? []), 'Measured signed in: every page the audit opened carried the given session.'];
    const report = buildReport(measured);
    const vis = shots[0].visual;
    if (vis) {
      // Probe and cross-page results name controls in their evidence; place them by that name.
      for (const h of report.heuristics) for (const r of h.rules) {
        if (!['fail', 'warn'].includes(r.status)) continue;
        const raw = measured.find((m) => m.at === r.rule.at)?.values[r.rule.id];
        if (raw?.regions?.length) { vis.marks[r.rule.id] = raw.regions; (vis.areas ??= []).push(r.rule.id); continue; }
        if (vis.marks[r.rule.id]) continue;
        const found = vis.controls.filter((c) => (raw?.at ? raw.at.includes(c.say) : r.evidence.some((e) => e.startsWith(`${c.say}:`) || e.startsWith(`${c.say} `)))).map((c) => c.box);
        if (found.length) vis.marks[r.rule.id] = found.slice(0, 40);
      }
      report.visual = { ...vis, controls: [] };
    }
    return report;
  } finally {
    if (!opts.browser) await browser.close();
  }
}
