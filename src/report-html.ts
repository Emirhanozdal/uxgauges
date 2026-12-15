// A self-contained HTML report: the page as a picture, at desktop and at phone width, with the elements behind each
// failing or warning rule marked on the picture of the viewport the rule is measured at, and at desktop an attention
// estimate (src/attention.ts) to put first what sits where people look.
import { FIXES } from './fixes';
import { fmt, target, type Report, type RuleResult, type Visual } from './report';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Where a box sits in the attention estimate: its mean as a percentile of all cells of the picture; null without one. */
export function attentionOf(v: Visual, box: number[]): number | null {
  const a = v.attention;
  if (!a) return null;
  const cw = v.width / a.w, ch = v.height / a.h;
  const [x, y, w, h] = box;
  const x0 = Math.max(0, Math.floor(x / cw)), x1 = Math.min(a.w - 1, Math.floor((x + w) / cw));
  const y0 = Math.max(0, Math.floor(y / ch)), y1 = Math.min(a.h - 1, Math.floor((y + h) / ch));
  if (x0 > x1 || y0 > y1) return 0;
  let s = 0, n = 0;
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { s += a.v[yy * a.w + xx]; n++; }
  const mean = s / n;
  return a.v.filter((c) => c < mean).length / a.v.length;
}

export interface Finding { r: RuleResult; at: 'desktop' | 'mobile'; boxes: number[][]; attention: number | null; firstScreen: boolean }

/** The picture a rule's elements are marked on: the phone picture for rules measured at phone width. */
export const pictureFor = (rep: Report, at: 'desktop' | 'mobile') => (at === 'mobile' ? rep.visual?.phone : rep.visual);

/** Failing and warning rules, failing first, then those whose elements sit where attention is highest. */
export function findings(rep: Report): Finding[] {
  const list = rep.heuristics.flatMap((h) => h.rules).filter((r) => r.status === 'fail' || r.status === 'warn').map((r): Finding => {
    const at = r.rule.at, v = pictureFor(rep, at);
    const screen = rep.viewports.find((x) => x.at === at)?.height ?? (at === 'mobile' ? 844 : 900);
    const boxes = v ? (v.marks[r.rule.id] ?? []).filter((b) => b[1] < v.height) : [];
    const scores = v ? boxes.map((b) => attentionOf(v, b)).filter((x): x is number => x !== null) : [];
    return { r, at, boxes, attention: scores.length ? Math.max(...scores) : null, firstScreen: boxes.some((b) => b[1] < screen) };
  });
  return list.sort((a, b) => (a.r.status === b.r.status ? 0 : a.r.status === 'fail' ? -1 : 1) || (b.attention ?? -1) - (a.attention ?? -1));
}

const attentionWord = (p: number) => (p >= 0.9 ? 'in the top 10% of the attention estimate' : p >= 0.7 ? 'in the top 30% of the attention estimate' : p >= 0.4 ? 'in the middle of the attention estimate' : 'where the attention estimate is low');

const picture = (v: Visual, id: string, label: string) => `<div class="view" id="view-${id}" data-w="${v.width}" data-h="${v.height}">
<div class="pic" style="width:min(100%,${v.width}px);aspect-ratio:${v.width}/${v.height}"><img src="${v.image}" alt="The measured page, ${label}">${v.attention ? '<canvas></canvas>' : ''}<svg viewBox="0 0 ${v.width} ${v.height}" preserveAspectRatio="none"></svg></div>
${v.pageHeight > v.height ? `<p class="dim">The picture shows the first ${v.height}px of a ${v.pageHeight}px page.</p>` : ''}</div>`;

export function toHtml(rep: Report): string {
  const v = rep.visual, phone = v?.phone;
  const list = findings(rep);
  const fails = list.filter((f) => f.r.status === 'fail').length, warns = list.length - fails;
  const items = list.map((f, i) => {
    const r = f.r, pv = pictureFor(rep, f.at);
    const noun = pv?.areas?.includes(r.rule.id) ? 'area' : 'element';
    const width = f.at === 'mobile' ? 'at phone width' : '';
    const where = f.boxes.length ? `${f.boxes.length} ${noun}${f.boxes.length === 1 ? '' : 's'} marked${width ? ` ${width}` : ''}${f.firstScreen ? ', on the first screen' : ''}${f.attention !== null ? `, ${attentionWord(f.attention)}` : ''}` : pv ? `not placed on the picture${width ? ` (measured ${width})` : ''}` : width ? `measured ${width}` : '';
    return `<li class="f ${r.status}" data-i="${i}" data-at="${f.at === 'mobile' ? 'phone' : 'desktop'}" tabindex="0">
  <div class="h"><span class="st">${r.status === 'fail' ? 'Fail' : 'Warn'}</span><span class="t">${esc(r.rule.title)}</span>${r.value !== undefined ? `<span class="v">${esc(fmt(r.rule, r.value))}</span>` : ''}</div>
  ${where ? `<div class="w">${esc(where)}</div>` : ''}
  <div class="more">
    <p>${esc(r.rule.measures)} <span class="dim">${esc(target(r.rule))}. ${esc(r.rule.source)} <code>${esc(r.rule.id)}</code></span></p>
    ${r.evidence.length ? `<ul>${r.evidence.slice(0, 6).map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
    ${FIXES[r.rule.id] ? `<p><b>Fix:</b> ${esc(FIXES[r.rule.id])}</p>` : ''}
  </div>
</li>`;
  }).join('\n');
  const views = (x: Visual | undefined) => x && { w: x.width, h: x.height, att: x.attention ?? null };
  const data = v ? JSON.stringify({ desktop: views(v), phone: views(phone), marks: list.map((f) => ({ s: f.r.status, at: f.at === 'mobile' ? 'phone' : 'desktop', b: f.boxes })) }) : 'null';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(`uxgauges: ${rep.title || rep.url}`)}</title>
<style>
:root{--fail:#c8102e;--warn:#b25e00;--ink:#16181d;--dim:#5b616e;--line:#e3e5e9;--bg:#f7f8fa}
*{box-sizing:border-box}body{margin:0;font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);background:var(--bg)}
header{padding:16px 24px;border-bottom:1px solid var(--line);background:#fff}
h1{font-size:17px;margin:0 0 4px}header p{margin:0;color:var(--dim)}header a{color:inherit}
.counts b{color:var(--ink)}
main{display:grid;grid-template-columns:minmax(320px,420px) 1fr;height:calc(100vh - 74px)}
aside{overflow:auto;border-right:1px solid var(--line);background:#fff}
.tools{position:sticky;top:0;background:#fff;border-bottom:1px solid var(--line);padding:10px 16px;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;z-index:1}
.tools label{display:flex;gap:6px;align-items:center;cursor:pointer}.tools label.off{color:var(--dim);cursor:default}
.tabs{display:flex;border:1px solid var(--line);border-radius:6px;overflow:hidden}
.tabs button{font:inherit;border:0;background:#fff;padding:4px 12px;cursor:pointer;color:var(--dim)}.tabs button[aria-pressed=true]{background:var(--ink);color:#fff}
ol{list-style:none;margin:0;padding:0}
.f{padding:12px 16px;border-bottom:1px solid var(--line);cursor:pointer;outline:none}
.f:hover,.f:focus-visible{background:#f2f4f7}.f.on{background:#eef1f6}
.h{display:flex;gap:8px;align-items:baseline}.t{flex:1;font-weight:600}
.st{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}.fail .st{color:var(--fail)}.warn .st{color:var(--warn)}
.v{color:var(--dim);font-variant-numeric:tabular-nums}.w{color:var(--dim);font-size:13px;margin-top:2px}
.more{display:none;margin-top:8px;font-size:13px}.f.on .more{display:block}.more p{margin:6px 0}.more ul{margin:6px 0;padding-left:18px}
.dim{color:var(--dim)}code{font:12px ui-monospace,Menlo,monospace}
section{overflow:auto;padding:24px}
.view[hidden]{display:none}
.pic{position:relative;margin:0 auto;box-shadow:0 1px 3px rgba(0,0,0,.15);background:#fff}
.pic img,.pic canvas,.pic svg{position:absolute;inset:0;width:100%;height:100%}
.pic canvas{opacity:0;transition:opacity .2s;mix-blend-mode:multiply}.att .pic canvas{opacity:.75}
.nomarks .pic svg{display:none}
rect{fill:none;stroke-width:3;vector-effect:non-scaling-stroke}rect.fail{stroke:var(--fail)}rect.warn{stroke:var(--warn)}
svg.focus rect{opacity:.12}svg.focus rect.on{opacity:1;stroke-width:4}
.none{color:var(--dim);padding:24px}
footer{padding:12px 16px;color:var(--dim);font-size:12px}
@media (max-width:800px){main{grid-template-columns:1fr;height:auto}aside{border-right:0}}
</style></head><body>
<header><h1>${esc(rep.title || rep.url)}</h1>
<p><a href="${esc(rep.url)}">${esc(rep.url)}</a> · measured ${esc(rep.at.slice(0, 16).replace('T', ' '))} UTC · catalogue ${esc(rep.catalog)} · <span class="counts"><b>${fails}</b> failing, <b>${warns}</b> warning</span></p></header>
<main><aside>
${v ? `<div class="tools">${phone ? '<div class="tabs" role="group" aria-label="Viewport"><button type="button" data-view="desktop" aria-pressed="true">Desktop</button><button type="button" data-view="phone" aria-pressed="false">Phone</button></div>' : ''}<label><input type="checkbox" id="marks" checked> Marked elements</label><label id="attl"><input type="checkbox" id="att"> Attention estimate</label></div>` : ''}
${list.length ? `<ol>${items}</ol>` : '<p class="none">No rule fails or warns.</p>'}
<footer>${v ? `The attention estimate comes from a model fitted to eye tracking on 643 web pages from two studies (FiWI, 2014; UEyes, 2023): saliency, contrast, colour, edges and position on the screen. On pages it was not fitted to, it ranks a spot people looked at above a random one 76 to 81% of the time. It is a prediction from pixels, not a record of visitors, and it is not part of any score.${phone ? ' It is shown at desktop width only: the pages it was fitted to were desktop pages.' : ''} ` : ''}Scores and rule results are in the Markdown and JSON reports.</footer>
</aside>
<section>${v ? picture(v, 'desktop', 'at desktop width') + (phone ? picture(phone, 'phone', 'at phone width').replace('<div class="view"', '<div class="view" hidden') : '') : '<p class="none">Measured without a picture: run with --html to keep one.</p>'}</section></main>
<script>
const D=${data.replace(/</g, '\\u003c')};
const ns='http://www.w3.org/2000/svg';
let view='desktop';
const svgOf=(name)=>document.querySelector('#view-'+name+' svg');
function show(name){
  if(!document.getElementById('view-'+name))return;view=name;
  document.querySelectorAll('.view').forEach(n=>n.hidden=n.id!=='view-'+name);
  document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===name)));
  const has=!!(D[name]&&D[name].att),att=document.getElementById('att');
  if(att){att.disabled=!has;document.getElementById('attl').classList.toggle('off',!has);if(!has){att.checked=false;document.body.classList.remove('att');}}
}
if(D){
  D.marks.forEach((m,i)=>{const ov=svgOf(m.at);if(!ov)return;m.b.forEach(b=>{const r=document.createElementNS(ns,'rect');r.setAttribute('x',b[0]-3);r.setAttribute('y',b[1]-3);r.setAttribute('width',b[2]+6);r.setAttribute('height',b[3]+6);r.setAttribute('rx',4);r.setAttribute('class',m.s+' m'+i);ov.appendChild(r);});});
  for(const name of ['desktop','phone']){const a=D[name]&&D[name].att,c=document.querySelector('#view-'+name+' canvas');if(!a||!c)continue;
    c.width=a.w;c.height=a.h;const x=c.getContext('2d'),img=x.createImageData(a.w,a.h);
    a.v.forEach((s,i)=>{const t=Math.pow(s,0.7);img.data[i*4]=255;img.data[i*4+1]=Math.round(255-170*t);img.data[i*4+2]=Math.round(255-255*t);img.data[i*4+3]=255;});
    x.putImageData(img,0,0);}
  document.getElementById('att').onchange=e=>document.body.classList.toggle('att',e.target.checked);
  document.getElementById('marks').onchange=e=>document.body.classList.toggle('nomarks',!e.target.checked);
  document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>show(b.dataset.view));
  show('desktop');
}
let cur=null;
function pick(li){
  document.querySelectorAll('.f.on').forEach(n=>n.classList.remove('on'));
  document.querySelectorAll('rect.on').forEach(n=>n.classList.remove('on'));
  document.querySelectorAll('svg.focus').forEach(n=>n.classList.remove('focus'));
  if(cur===li){cur=null;return;}
  cur=li;li.classList.add('on');
  if(!D)return;
  if(li.dataset.at!==view&&document.getElementById('view-'+li.dataset.at))show(li.dataset.at);
  const ov=svgOf(view);if(!ov)return;const rs=ov.querySelectorAll('.m'+li.dataset.i);
  ov.classList.toggle('focus',rs.length>0);rs.forEach(n=>n.classList.add('on'));
  if(rs.length){const pic=ov.parentElement,y=+rs[0].getAttribute('y')*pic.clientHeight/D[view].h;const sec=document.querySelector('section'),top=pic.getBoundingClientRect().top-sec.getBoundingClientRect().top+sec.scrollTop;sec.scrollTo({top:Math.max(0,top+y-120),behavior:'smooth'});}
}
document.querySelectorAll('.f').forEach(li=>{li.onclick=()=>pick(li);li.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(li);}};});
</script></body></html>
`;
}
