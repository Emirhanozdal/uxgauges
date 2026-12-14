// Sample data — replace with real API calls.
const fmtMoney = n => "$" + Math.round(n).toLocaleString("en-US");
const fmtDay = d => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

// Deterministic pseudo-random so the placeholder is stable.
function series(days) {
  let s = 7;
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const today = new Date();
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(today); d.setDate(today.getDate() - (days - 1 - i));
    return { date: d, value: 1200 + i * (days > 30 ? 6 : 14) + Math.sin(i / 2) * 250 + rnd() * 300 };
  });
}

const metrics = {
  7:  { revenue: 11840, orders: 312,  visitors: 8870,  deltas: [6.2, 4.0, -1.1, 0.2] },
  30: { revenue: 48290, orders: 1284, visitors: 36420, deltas: [12.4, 8.1, -2.3, 0.4] },
  90: { revenue: 141600, orders: 3790, visitors: 109300, deltas: [18.9, 14.5, 3.2, 0.6] },
};

function renderCards(range) {
  const m = metrics[range];
  document.getElementById("m-revenue").textContent = fmtMoney(m.revenue);
  document.getElementById("m-orders").textContent = m.orders.toLocaleString("en-US");
  document.getElementById("m-visitors").textContent = m.visitors.toLocaleString("en-US");
  document.getElementById("m-conv").textContent = (m.orders / m.visitors * 100).toFixed(2) + "%";
  document.querySelectorAll(".delta").forEach((el, i) => {
    const v = m.deltas[i], up = v >= 0;
    const label = i === 3 ? Math.abs(v) + " pts" : Math.abs(v) + "%";
    el.className = "delta " + (up ? "up" : "down");
    el.innerHTML = `<b aria-hidden="true">${up ? "▲" : "▼"}</b> ${up ? "Up" : "Down"} ${label}`;
  });
}

function renderChart(range) {
  const data = series(+range);
  const W = 800, H = 280, m = { t: 12, r: 12, b: 28, l: 48 };
  const max = Math.ceil(Math.max(...data.map(d => d.value)) / 500) * 500;
  const x = i => m.l + (i / (data.length - 1)) * (W - m.l - m.r);
  const y = v => H - m.b - (v / max) * (H - m.t - m.b);
  const pts = data.map((d, i) => `${x(i).toFixed(1)},${y(d.value).toFixed(1)}`);
  let g = "";
  for (let v = 0; v <= max; v += max / 4) {
    g += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/>` +
         `<text class="tick" x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${fmtMoney(v)}</text>`;
  }
  const ticks = [0, Math.floor(data.length / 2), data.length - 1].map((i, k) =>
    `<text class="tick" x="${x(i)}" y="${H - 8}" text-anchor="${k === 0 ? "start" : k === 2 ? "end" : "middle"}">${fmtDay(data[i].date)}</text>`).join("");
  const host = document.getElementById("chart");
  host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${g}${ticks}
    <polygon class="area" points="${x(0)},${y(0)} ${pts.join(" ")} ${x(data.length - 1)},${y(0)}"/>
    <polyline class="line" points="${pts.join(" ")}"/>
    <line class="cursor" y1="${m.t}" y2="${H - m.b}" visibility="hidden"/>
    <circle class="dot" r="5" visibility="hidden"/></svg><div class="tip" hidden></div>`;
  const svg = host.querySelector("svg"), cur = svg.querySelector(".cursor"),
        dot = svg.querySelector(".dot"), tip = host.querySelector(".tip");
  const hide = () => { cur.setAttribute("visibility", "hidden"); dot.setAttribute("visibility", "hidden"); tip.hidden = true; };
  svg.addEventListener("pointermove", e => {
    const r = svg.getBoundingClientRect(), scale = W / r.width;
    const px = (e.clientX - r.left) * scale;
    const i = Math.max(0, Math.min(data.length - 1, Math.round((px - m.l) / (W - m.l - m.r) * (data.length - 1))));
    const cx = x(i), cy = y(data[i].value);
    cur.setAttribute("x1", cx); cur.setAttribute("x2", cx);
    dot.setAttribute("cx", cx); dot.setAttribute("cy", cy);
    cur.setAttribute("visibility", "visible"); dot.setAttribute("visibility", "visible");
    tip.hidden = false;
    tip.textContent = `${fmtDay(data[i].date)} · ${fmtMoney(data[i].value)}`;
    tip.style.left = cx / scale + "px"; tip.style.top = cy / scale + "px";
  });
  svg.addEventListener("pointerleave", hide);

  document.getElementById("chart-table").innerHTML =
    `<table><thead><tr><th>Date</th><th class="num">Sales</th></tr></thead><tbody>` +
    data.map(d => `<tr><td>${fmtDay(d.date)}</td><td class="num">${fmtMoney(d.value)}</td></tr>`).join("") +
    `</tbody></table>`;
}

const STATUS = {
  Paid:       ["good", "✓"],
  Pending:    ["warn", "…"],
  Refunded:   ["bad", "↩"],
  Shipped:    ["good", "➜"],
};
const orders = [
  ["#10482", "Ava Thompson", "Dec 13", 129.0, "Paid"],
  ["#10481", "Liam Carter", "Dec 13", 54.5, "Pending"],
  ["#10480", "Noah Kim", "Dec 12", 312.9, "Shipped"],
  ["#10479", "Mia Rossi", "Dec 12", 89.0, "Paid"],
  ["#10478", "Ethan Park", "Dec 11", 47.25, "Refunded"],
];
document.getElementById("orders").innerHTML = orders.map(([id, who, date, total, st]) =>
  `<tr><td>${id}</td><td>${who}</td><td>${date}</td><td class="num">$${total.toFixed(2)}</td>` +
  `<td><span class="status ${STATUS[st][0]}"><i aria-hidden="true">${STATUS[st][1]}</i> ${st}</span></td></tr>`).join("");

const rangeSel = document.getElementById("range");
const update = () => { renderCards(rangeSel.value); renderChart(rangeSel.value); };
rangeSel.addEventListener("change", update);
update();

const toggle = document.getElementById("toggle");
toggle.addEventListener("click", () => {
  const on = toggle.getAttribute("aria-pressed") !== "true";
  toggle.setAttribute("aria-pressed", on);
  toggle.textContent = on ? "View as chart" : "View as table";
  document.getElementById("chart").hidden = on;
  document.getElementById("chart-table").hidden = !on;
});
