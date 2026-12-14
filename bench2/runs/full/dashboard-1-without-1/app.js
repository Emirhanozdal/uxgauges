// Recent orders (sample data)
const orders = [
  ["#10482", "Ava Thompson", "Dec 14, 2026", "paid", 128.5],
  ["#10481", "Liam Carter", "Dec 14, 2026", "shipped", 74.0],
  ["#10480", "Noah Kim", "Dec 13, 2026", "pending", 219.99],
  ["#10479", "Emma Rossi", "Dec 13, 2026", "paid", 42.25],
  ["#10478", "Olivia Nguyen", "Dec 12, 2026", "refunded", 95.0],
  ["#10477", "Lucas Meyer", "Dec 12, 2026", "shipped", 310.4],
];
const money = n => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

document.getElementById("orders").innerHTML = orders.map(([id, who, date, status, total]) =>
  `<tr><td>${esc(id)}</td><td>${esc(who)}</td><td>${esc(date)}</td>` +
  `<td><span class="badge ${status}">${status[0].toUpperCase() + status.slice(1)}</span></td>` +
  `<td class="num">${money(total)}</td></tr>`).join("");

// Sales chart placeholder: a single line with placeholder values
const data = [18,22,20,26,24,30,28,34,31,29,36,40,38,35,42,46,43,41,48,52,49,47,54,58,55,53,60,63,59,66].map(v => v * 100);

function drawChart() {
  const el = document.getElementById("chart");
  const W = el.clientWidth, H = el.clientHeight;
  const m = { t: 10, r: 12, b: 24, l: 44 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const max = 8000;
  const x = i => m.l + (i / (data.length - 1)) * iw;
  const y = v => m.t + ih - (v / max) * ih;
  let g = "";
  for (let v = 0; v <= max; v += 2000) {
    g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/>` +
         `<text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">$${v / 1000}k</text>`;
  }
  [0, 7, 14, 21, 29].forEach(i => {
    g += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">Day ${i + 1}</text>`;
  });
  const pts = data.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const area = `M${x(0)},${y(0)} L${pts.replace(/ /g, " L")} L${x(data.length - 1)},${y(0)}Z`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${g}
    <path d="${area}" fill="var(--accent)" opacity=".1"/>
    <polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
drawChart();
addEventListener("resize", drawChart);

// Mobile nav toggle
const menuBtn = document.getElementById("menuBtn");
menuBtn.addEventListener("click", () => {
  const open = document.getElementById("sidebar").classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", open);
});
