const orders = [
  { id: "#10482", customer: "Ava Thompson", date: "Dec 14, 2026", total: 129.0, status: "Paid" },
  { id: "#10481", customer: "Liam Carter", date: "Dec 14, 2026", total: 54.5, status: "Pending" },
  { id: "#10480", customer: "Noah Kim", date: "Dec 13, 2026", total: 312.9, status: "Delivered" },
  { id: "#10479", customer: "Mia Rossi", date: "Dec 13, 2026", total: 89.99, status: "Paid" },
  { id: "#10478", customer: "Ethan Walker", date: "Dec 12, 2026", total: 47.0, status: "Refunded" },
  { id: "#10477", customer: "Sofia Garcia", date: "Dec 12, 2026", total: 205.4, status: "Delivered" },
];

const fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

const tbody = document.getElementById("ordersBody");
orders.forEach((o) => {
  const tr = document.createElement("tr");
  const cells = [o.id, o.customer, o.date, fmt.format(o.total)];
  cells.forEach((text, i) => {
    const td = document.createElement("td");
    td.textContent = text;
    if (i === 3) td.className = "num";
    tr.appendChild(td);
  });
  const td = document.createElement("td");
  const badge = document.createElement("span");
  badge.className = "badge " + o.status.toLowerCase();
  badge.textContent = o.status;
  td.appendChild(badge);
  tr.appendChild(td);
  tbody.appendChild(tr);
});

// Mobile sidebar toggle
const menuBtn = document.getElementById("menuBtn");
const sidebar = document.getElementById("sidebar");
menuBtn.addEventListener("click", () => {
  const open = sidebar.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", String(open));
});

// Period selector: sample figures per range (replace with real data)
const data = {
  7:  { revenue: "$11,480", orders: "302",   visitors: "8,740",  conversion: "3.45%" },
  30: { revenue: "$48,230", orders: "1,284", visitors: "36,920", conversion: "3.48%" },
  90: { revenue: "$141,900", orders: "3,790", visitors: "109,300", conversion: "3.47%" },
};
document.getElementById("range").addEventListener("change", (e) => {
  const d = data[e.target.value];
  Object.keys(d).forEach((k) => {
    document.querySelector(`[data-metric="${k}"]`).textContent = d[k];
  });
});
