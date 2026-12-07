// Node side: visit a few other pages of the same site, linked from the main navigation, and check that the navigation
// repeats in the same relative order and the logo stays in place (WCAG 2.2 SC 3.2.3 Consistent Navigation). These are
// ordinary visits, like the measurement itself: GET requests, nothing clicked or typed.
import type { Browser } from 'puppeteer-core';
import { newContext } from './session';
import type { Raw } from './measure';
import { dangerous } from './probes';

export interface NavSignature { url: string; links: { name: string; href: string }[]; logo: { x: number; y: number } | null }

/** In the page: the main navigation's links in document order, and where the logo sits. */
export const NAV_SIGNATURE = `(() => {
  const clean = (s) => (s || '').replace(/\\s+/g, ' ').trim();
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width >= 2 && r.height >= 2 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  const key = (u) => { try { const x = new URL(u, location.href); return x.hostname.replace(/^www\\./, '') + (x.pathname.replace(/\\/(index\\.html?)?$/, '') || '/'); } catch { return ''; } };
  const regions = Array.from(document.querySelectorAll('header, nav, [role=navigation], [role=banner]')).filter((r) => !r.closest('footer, [role=contentinfo]') && r.getBoundingClientRect().top < 260);
  const seen = new Set(), links = [];
  for (const a of document.querySelectorAll('a[href]')) {
    if (!regions.some((r) => r.contains(a)) || !shown(a)) continue;
    const name = clean(a.innerText || a.getAttribute('aria-label') || '').toLowerCase().slice(0, 60);
    if (!name || name.length < 2 || seen.has(name)) continue;
    seen.add(name); links.push({ name, href: a.href });
  }
  const logo = Array.from(document.querySelectorAll('a[href]')).find((a) => { const r = a.getBoundingClientRect(); return r.top < 160 && r.left < innerWidth * 0.4 && r.width > 0 && a.querySelector('img, svg') && shown(a); });
  const lr = logo ? logo.getBoundingClientRect() : null;
  return { url: location.href, links: links.slice(0, 40), logo: lr ? { x: Math.round(lr.left), y: Math.round(lr.top) } : null, key: key(location.href) };
})()`;

const pathKey = (u: string) => { try { const x = new URL(u); return x.hostname.replace(/^www\./, '') + (x.pathname.replace(/\/(index\.html?)?$/, '') || '/'); } catch { return ''; } };
const site = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

/** Compare the home page's navigation with up to `max` pages it links to from that navigation. */
export async function crossPages(browser: Browser, home: NavSignature, settle: number, blockedCheck: string, max = 3): Promise<Raw | null> {
  if (home.links.length < 3) return null;
  const here = pathKey(home.url);
  const targets: string[] = [];
  for (const l of home.links) {
    const k = pathKey(l.href);
    if (!k || k === here || site(l.href) !== site(home.url) || !/^https?:/.test(l.href) || /\.(pdf|zip|docx?|xlsx?|pptx?|png|jpe?g|gif|svg|mp4|mp3)$/i.test(new URL(l.href).pathname) || dangerous(`${l.name} ${l.href}`)) continue;
    if (targets.some((t) => pathKey(t) === k)) continue;
    targets.push(l.href.split('#')[0]);
    if (targets.length >= max) break;
  }
  if (!targets.length) return null;
  const visit = async (u: string): Promise<NavSignature | string> => {
    const context = await newContext(browser);
    try {
      const page = await context.newPage();
      await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
      // Only the header is read: no fonts, media or video are needed, and the page need not finish loading.
      await page.setRequestInterception(true);
      page.on('request', (req) => { if (req.isInterceptResolutionHandled()) return; void (/^(media|font)$/.test(req.resourceType()) ? req.abort() : req.continue()).catch(() => {}); });
      const res = await page.goto(u, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch((e) => { if (!/timeout/i.test(String(e))) throw e; return null; });
      await page.waitForSelector('header a, nav a, [role=navigation] a', { timeout: 5000 }).catch(() => {});
      await new Promise((r) => setTimeout(r, Math.min(settle, 1000)));
      if (/^(chrome-error:|about:blank)/.test(page.url())) return 'did not load';
      if ((res && res.status() >= 400) || (await page.evaluate(blockedCheck))) return 'served an error or a bot check';
      return (await page.evaluate(NAV_SIGNATURE)) as NavSignature;
    } catch (e) { return `did not load (${e instanceof Error ? e.message.slice(0, 60) : String(e)})`; }
    finally { await context.close().catch(() => {}); }
  };
  const seen = await Promise.all(targets.map(visit));
  const homeNames = home.links.map((l) => l.name);
  const lines: string[] = [], skipped: string[] = [];
  let consistent = 0, compared = 0;
  seen.forEach((s, i) => {
    const where = targets[i].replace(/^https?:\/\/(www\.)?/, '').slice(0, 70);
    if (typeof s === 'string') { skipped.push(`${where}: ${s}, left out`); return; }
    compared++;
    const names = new Set(s.links.map((l) => l.name));
    const common = homeNames.filter((n) => names.has(n));
    const theirOrder = s.links.map((l) => l.name).filter((n) => common.includes(n));
    const present = common.length / homeNames.length;
    const sameOrder = common.every((n, j) => theirOrder[j] === n);
    const moved = home.logo && s.logo ? Math.hypot(home.logo.x - s.logo.x, home.logo.y - s.logo.y) : 0;
    const problems: string[] = [];
    if (present < 0.6) problems.push(`only ${common.length} of the ${homeNames.length} navigation links are there`);
    if (!sameOrder) problems.push(`the navigation order changes (${theirOrder.slice(0, 5).join(', ')})`);
    if (home.logo && !s.logo) problems.push('the logo is missing');
    if (moved > 40) problems.push(`the logo moves ${Math.round(moved)} px`);
    if (!problems.length) consistent++;
    lines.push(`${where}: ${problems.length ? problems.join('; ') : `same navigation (${common.length} of ${homeNames.length} links, same order) and logo`}`);
  });
  if (!compared) return null;
  return { value: consistent / compared, n: compared, evidence: [...lines.sort((a, b) => Number(/same navigation/.test(a)) - Number(/same navigation/.test(b))), ...skipped] };
}
