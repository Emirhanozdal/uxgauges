const orders = [
  { id: "#10428", customer: "Ava Thompson", date: "Dec 13, 2026", status: "Paid", total: 128.5 },
  { id: "#10427", customer: "Liam Carter", date: "Dec 13, 2026", status: "Pending", total: 64.0 },
  { id: "#10426", customer: "Sofia Martins", date: "Dec 12, 2026", status: "Paid", total: 342.9 },
  { id: "#10425", customer: "Noah Bennett", date: "Dec 12, 2026", status: "Refunded", total: 89.99 },
  { id: "#10424", customer: "Mia Kowalski", date: "Dec 11, 2026", status: "Paid", total: 215.0 },
  { id: "#10423", customer: "Ethan Park", date: "Dec 11, 2026", status: "Pending", total: 47.25 },
];

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const tbody = document.getElementById("orders-body");

for (const o of orders) {
  const tr = document.createElement("tr");
  const cells = [o.id, o.customer, o.date].map((t) => {
    const td = document.createElement("td");
    td.textContent = t;
    return td;
  });
  const status = document.createElement("td");
  const badge = document.createElement("span");
  badge.className = "badge " + o.status.toLowerCase();
  badge.textContent = o.status;
  status.append(badge);
  const total = document.createElement("td");
  total.className = "num";
  total.textContent = money.format(o.total);
  tr.append(...cells, status, total);
  tbody.append(tr);
}

// Mobile sidebar toggle
const sidebar = document.getElementById("sidebar");
const menuBtn = document.getElementById("menuBtn");
menuBtn.addEventListener("click", () => {
  const open = sidebar.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", String(open));
});

// Date range: updates the chart subtitle (hook your data fetch in here)
const sub = document.getElementById("sales-sub");
document.getElementById("range").addEventListener("change", (e) => {
  sub.textContent = `Daily revenue, last ${e.target.value} days`;
});
