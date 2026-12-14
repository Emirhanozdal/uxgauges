// Placeholder data — replace with real API responses.
const orders = [
  { id: "#10482", customer: "Ava Martin", date: "Dec 13, 2026", status: "paid", total: 129.0 },
  { id: "#10481", customer: "Liam Chen", date: "Dec 13, 2026", status: "pending", total: 58.5 },
  { id: "#10480", customer: "Sofia Rossi", date: "Dec 12, 2026", status: "paid", total: 214.9 },
  { id: "#10479", customer: "Noah Kim", date: "Dec 12, 2026", status: "refunded", total: 39.0 },
  { id: "#10478", customer: "Emma Davis", date: "Dec 11, 2026", status: "paid", total: 86.25 },
  { id: "#10477", customer: "Lucas Silva", date: "Dec 11, 2026", status: "pending", total: 172.0 },
];
const labels = { paid: "Paid", pending: "Pending", refunded: "Refunded" };
const money = (n) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

document.getElementById("orders").innerHTML = orders
  .map((o) => `<tr><td>${o.id}</td><td>${o.customer}</td><td>${o.date}</td>
    <td><span class="badge ${o.status}">${labels[o.status]}</span></td>
    <td class="num">${money(o.total)}</td></tr>`)
  .join("");

// Sales chart (placeholder series, 30 days)
const sales = Array.from({ length: 30 }, (_, i) =>
  Math.round(1200 + i * 18 + Math.sin(i / 2.2) * 260 + ((i * 37) % 11) * 22));
const W = 800, H = 280, m = { t: 12, r: 12, b: 28, l: 48 };
const max = 2400, iw = W - m.l - m.r, ih = H - m.t - m.b;
const x = (i) => m.l + (i / (sales.length - 1)) * iw;
const y = (v) => m.t + ih - (v / max) * ih;
const dayLabel = (i) => { const d = new Date(2026, 10, 14 + i); return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); };

const line = sales.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
const grid = [0, 600, 1200, 1800, 2400].map((v) =>
  `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/>
   <text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">$${v / 1000 ? (v / 1000).toFixed(1) + "k" : 0}</text>`).join("");
const ticks = [0, 7, 14, 21, 29].map((i) =>
  `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${dayLabel(i)}</text>`).join("");

const chart = document.getElementById("chart");
chart.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${grid}${ticks}
  <path d="${line}L${x(29)},${y(0)}L${x(0)},${y(0)}Z" fill="var(--accent)" opacity=".1"/>
  <path d="${line}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/>
  <circle id="dot" r="4" fill="var(--accent)" stroke="var(--surface)" stroke-width="2" visibility="hidden"/>
  <rect id="hit" x="${m.l}" y="${m.t}" width="${iw}" height="${ih}" fill="transparent"/></svg>`;

const tip = document.getElementById("tip"), dot = chart.querySelector("#dot"), svg = chart.querySelector("svg");
chart.querySelector("#hit").addEventListener("pointermove", (e) => {
  const r = svg.getBoundingClientRect(), s = W / r.width;
  const i = Math.max(0, Math.min(29, Math.round((((e.clientX - r.left) * s - m.l) / iw) * 29)));
  dot.setAttribute("cx", x(i)); dot.setAttribute("cy", y(sales[i])); dot.setAttribute("visibility", "visible");
  const p = chart.parentElement.getBoundingClientRect();
  tip.hidden = false;
  tip.textContent = `${dayLabel(i)}: ${money(sales[i])}`;
  tip.style.left = r.left - p.left + (x(i) / s) + "px";
  tip.style.top = r.top - p.top + (y(sales[i]) / s) + "px";
});
chart.querySelector("#hit").addEventListener("pointerleave", () => { tip.hidden = true; dot.setAttribute("visibility", "hidden"); });
