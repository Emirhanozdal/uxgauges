// Sample data — replace with real API calls.
const metrics = {
  7:  { revenue: 18420,  orders: 312,  visitors: 9840,   conversion: 3.17, d: [8.2, 4.1, 6.5, 0.4] },
  30: { revenue: 76850,  orders: 1284, visitors: 41230,  conversion: 3.11, d: [12.4, 8.7, 10.2, -0.3] },
  90: { revenue: 221300, orders: 3790, visitors: 118400, conversion: 3.20, d: [5.9, 3.2, 7.8, -1.1] },
};

const orders = [
  { id: "#10482", customer: "Ava Thompson",  date: "Dec 13, 2026", status: "paid",     total: 128.40 },
  { id: "#10481", customer: "Liam Carter",   date: "Dec 13, 2026", status: "shipped",  total: 54.99 },
  { id: "#10480", customer: "Sofia Alvarez", date: "Dec 12, 2026", status: "pending",  total: 312.00 },
  { id: "#10479", customer: "Noah Kim",      date: "Dec 12, 2026", status: "paid",     total: 87.25 },
  { id: "#10478", customer: "Mia Dubois",    date: "Dec 11, 2026", status: "refunded", total: 41.50 },
];
const statusLabel = { paid: "Paid", shipped: "Shipped", pending: "Pending", refunded: "Refunded" };

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const int = new Intl.NumberFormat("en-US");

const cardsEl = document.getElementById("cards");
const rangeEl = document.getElementById("range");

function renderCards() {
  const m = metrics[rangeEl.value];
  const items = [
    ["Revenue", usd.format(m.revenue), m.d[0]],
    ["Orders", int.format(m.orders), m.d[1]],
    ["Visitors", int.format(m.visitors), m.d[2]],
    ["Conversion rate", m.conversion.toFixed(2) + "%", m.d[3]],
  ];
  cardsEl.innerHTML = items.map(([label, value, d]) => {
    const up = d >= 0;
    return `<article class="card">
      <p class="label">${label}</p>
      <p class="value">${value}</p>
      <p class="delta ${up ? "up" : "down"}"><span aria-hidden="true">${up ? "▲" : "▼"}</span>
        ${up ? "+" : "−"}${Math.abs(d).toFixed(1)}%<span class="sr"> ${up ? "increase" : "decrease"} vs previous period</span></p>
    </article>`;
  }).join("");
  document.getElementById("rangeLabel").textContent =
    rangeEl.options[rangeEl.selectedIndex].text.toLowerCase();
}

document.getElementById("orders").innerHTML = orders.map(o => `
  <tr>
    <td>${o.id}</td><td>${o.customer}</td><td>${o.date}</td>
    <td><span class="badge ${o.status}">${statusLabel[o.status]}</span></td>
    <td class="num">${usd2.format(o.total)}</td>
  </tr>`).join("");

rangeEl.addEventListener("change", renderCards);
renderCards();

// Mobile nav toggle
const menuBtn = document.getElementById("menuBtn");
const sidebar = document.getElementById("sidebar");
menuBtn.addEventListener("click", () => {
  const open = sidebar.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", open);
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && sidebar.classList.contains("open")) {
    sidebar.classList.remove("open");
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.focus();
  }
});
