// A self-contained HTML report: the page as a picture with the elements behind each failing or warning rule marked on
// it, and an attention estimate (spectral residual saliency) to put first what sits where the eye goes.
import { FIXES } from './fixes';
import { fmt, target, type Report, type RuleResult, type Visual } from './report';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Where a box sits in the attention estimate: its mean saliency as a percentile of all cells of the picture. */
export function attentionOf(v: Visual, box: number[]): number {
  const a = v.attention, cw = v.width / a.w, ch = v.height / a.h;
  const [x, y, w, h] = box;
  const x0 = Math.max(0, Math.floor(x / cw)), x1 = Math.min(a.w - 1, Math.floor((x + w) / cw));
  const y0 = Math.max(0, Math.floor(y / ch)), y1 = Math.min(a.h - 1, Math.floor((y + h) / ch));
  if (x0 > x1 || y0 > y1) return 0;
  let s = 0, n = 0;
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { s += a.v[yy * a.w + xx]; n++; }
  const mean = s / n;
  return a.v.filter((c) => c < mean).length / a.v.length;
}

export interface Finding { r: RuleResult; boxes: number[][]; attention: number | null; firstScreen: boolean }

/** Failing and warning rules, failing first, then those whose elements sit where attention is highest. */
export function findings(rep: Report): Finding[] {
  const v = rep.visual;
  const screen = rep.viewports.find((x) => x.at === 'desktop')?.height ?? 900;
  const list = rep.heuristics.flatMap((h) => h.rules).filter((r) => r.status === 'fail' || r.status === 'warn').map((r): Finding => {
    const boxes = (v?.marks[r.rule.id] ?? []).filter((b) => b[1] < (v?.height ?? 0));
    const attention = v && boxes.length ? Math.max(...boxes.map((b) => attentionOf(v, b))) : null;
    return { r, boxes, attention, firstScreen: boxes.some((b) => b[1] < screen) };
  });
  return list.sort((a, b) => (a.r.status === b.r.status ? 0 : a.r.status === 'fail' ? -1 : 1) || (b.attention ?? -1) - (a.attention ?? -1));
}

const attentionWord = (p: number) => (p >= 0.9 ? 'in the top 10% of the attention estimate' : p >= 0.7 ? 'in the top 30% of the attention estimate' : p >= 0.4 ? 'in the middle of the attention estimate' : 'where the attention estimate is low');

export function toHtml(rep: Report): string {
  const v = rep.visual;
  const list = findings(rep);
  const fails = list.filter((f) => f.r.status === 'fail').length, warns = list.length - fails;
  const items = list.map((f, i) => {
    const r = f.r;
    const noun = v?.areas?.includes(r.rule.id) ? 'area' : 'element';
    const where = f.boxes.length ? `${f.boxes.length} ${noun}${f.boxes.length === 1 ? '' : 's'} marked${f.firstScreen ? ', on the first screen' : ''}${f.attention !== null ? `, ${attentionWord(f.attention)}` : ''}` : v ? 'not placed on the picture' : '';
    return `<li class="f ${r.status}" data-i="${i}" tabindex="0">
  <div class="h"><span class="st">${r.status === 'fail' ? 'Fail' : 'Warn'}</span><span class="t">${esc(r.rule.title)}</span>${r.value !== undefined ? `<span class="v">${esc(fmt(r.rule, r.value))}</span>` : ''}</div>
  ${where ? `<div class="w">${esc(where)}</div>` : ''}
  <div class="more">
    <p>${esc(r.rule.measures)} <span class="dim">${esc(target(r.rule))}. ${esc(r.rule.source)} <code>${esc(r.rule.id)}</code></span></p>
    ${r.evidence.length ? `<ul>${r.evidence.slice(0, 6).map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
    ${FIXES[r.rule.id] ? `<p><b>Fix:</b> ${esc(FIXES[r.rule.id])}</p>` : ''}
  </div>
</li>`;
  }).join('\n');
  const data = v ? JSON.stringify({ w: v.width, h: v.height, att: v.attention, marks: list.map((f) => ({ s: f.r.status, b: f.boxes })) }) : 'null';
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
.tools{position:sticky;top:0;background:#fff;border-bottom:1px solid var(--line);padding:10px 16px;display:flex;gap:16px;z-index:1}
.tools label{display:flex;gap:6px;align-items:center;cursor:pointer}
ol{list-style:none;margin:0;padding:0}
.f{padding:12px 16px;border-bottom:1px solid var(--line);cursor:pointer;outline:none}
.f:hover,.f:focus-visible{background:#f2f4f7}.f.on{background:#eef1f6}
.h{display:flex;gap:8px;align-items:baseline}.t{flex:1;font-weight:600}
.st{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}.fail .st{color:var(--fail)}.warn .st{color:var(--warn)}
.v{color:var(--dim);font-variant-numeric:tabular-nums}.w{color:var(--dim);font-size:13px;margin-top:2px}
.more{display:none;margin-top:8px;font-size:13px}.f.on .more{display:block}.more p{margin:6px 0}.more ul{margin:6px 0;padding-left:18px}
.dim{color:var(--dim)}code{font:12px ui-monospace,Menlo,monospace}
section{overflow:auto;padding:24px}
.pic{position:relative;margin:0 auto;box-shadow:0 1px 3px rgba(0,0,0,.15);background:#fff}
.pic img,.pic canvas,.pic svg{position:absolute;inset:0;width:100%;height:100%}
.pic canvas{opacity:0;transition:opacity .2s;mix-blend-mode:multiply}.att .pic canvas{opacity:.75}
rect{fill:none;stroke-width:3;vector-effect:non-scaling-stroke}rect.fail{stroke:var(--fail)}rect.warn{stroke:var(--warn)}
svg.focus rect{opacity:.12}svg.focus rect.on{opacity:1;stroke-width:4}
.none{color:var(--dim);padding:24px}
footer{padding:12px 16px;color:var(--dim);font-size:12px}
@media (max-width:800px){main{grid-template-columns:1fr;height:auto}aside{border-right:0}}
</style></head><body>
<header><h1>${esc(rep.title || rep.url)}</h1>
<p><a href="${esc(rep.url)}">${esc(rep.url)}</a> · measured ${esc(rep.at.slice(0, 16).replace('T', ' '))} UTC · catalogue ${esc(rep.catalog)} · <span class="counts"><b>${fails}</b> failing, <b>${warns}</b> warning</span></p></header>
<main><aside>
${v ? `<div class="tools"><label><input type="checkbox" id="marks" checked> Marked elements</label><label><input type="checkbox" id="att"> Attention estimate</label></div>` : ''}
${list.length ? `<ol>${items}</ol>` : '<p class="none">No rule fails or warns.</p>'}
<footer>${v ? 'The attention estimate is spectral residual saliency (Hou and Zhang, 2007), where contrast and shape stand out, weighted toward the top left, where the eye starts on a web page. Checked against eye tracking on 148 pages (FiWI), it predicts where people look better than chance but far from perfectly. It is a prediction from pixels, not a record of visitors, and it is not part of any score. ' : ''}Scores and rule results are in the Markdown and JSON reports.</footer>
</aside>
<section>${v ? `<div class="pic" id="pic" style="width:min(100%,${v.width}px);aspect-ratio:${v.width}/${v.height}"><img src="${v.image}" alt="The measured page"><canvas id="heat"></canvas><svg id="ov" viewBox="0 0 ${v.width} ${v.height}" preserveAspectRatio="none"></svg></div>${v.pageHeight > v.height ? `<p class="dim">The picture shows the first ${v.height}px of a ${v.pageHeight}px page.</p>` : ''}` : '<p class="none">Measured without a picture: run with --html to keep one.</p>'}</section></main>
<script>
const D=${data.replace(/</g, '\\u003c')};
if(D){
  const ov=document.getElementById('ov'),ns='http://www.w3.org/2000/svg';
  D.marks.forEach((m,i)=>m.b.forEach(b=>{const r=document.createElementNS(ns,'rect');r.setAttribute('x',b[0]-3);r.setAttribute('y',b[1]-3);r.setAttribute('width',b[2]+6);r.setAttribute('height',b[3]+6);r.setAttribute('rx',4);r.setAttribute('class',m.s+' m'+i);ov.appendChild(r);}));
  const c=document.getElementById('heat'),a=D.att;c.width=a.w;c.height=a.h;const x=c.getContext('2d'),img=x.createImageData(a.w,a.h);
  a.v.forEach((s,i)=>{const t=Math.pow(s,0.7);img.data[i*4]=255;img.data[i*4+1]=Math.round(255-170*t);img.data[i*4+2]=Math.round(255-255*t);img.data[i*4+3]=255;});
  x.putImageData(img,0,0);c.style.imageRendering='auto';
  document.getElementById('att').onchange=e=>document.body.classList.toggle('att',e.target.checked);
  document.getElementById('marks').onchange=e=>{ov.style.display=e.target.checked?'':'none';};
}
let cur=null;
function pick(li){
  document.querySelectorAll('.f.on').forEach(n=>n.classList.remove('on'));
  const ov=document.getElementById('ov');if(ov){ov.querySelectorAll('rect.on').forEach(n=>n.classList.remove('on'));}
  if(cur===li){cur=null;if(ov)ov.classList.remove('focus');return;}
  cur=li;li.classList.add('on');
  if(!ov)return;const rs=ov.querySelectorAll('.m'+li.dataset.i);
  ov.classList.toggle('focus',rs.length>0);rs.forEach(n=>n.classList.add('on'));
  if(rs.length){const pic=document.getElementById('pic'),y=+rs[0].getAttribute('y')*pic.clientHeight/D.h;pic.parentElement.scrollTo({top:Math.max(0,y-120),behavior:'smooth'});}
}
document.querySelectorAll('.f').forEach(li=>{li.onclick=()=>pick(li);li.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(li);}};});
</script></body></html>
`;
}
