const orders = [
  { id: "#10428", customer: "Maya Johnson", date: "Dec 14, 2026", status: "paid", total: 129.0 },
  { id: "#10427", customer: "Liam Carter", date: "Dec 14, 2026", status: "pending", total: 54.5 },
  { id: "#10426", customer: "Sofia Rossi", date: "Dec 13, 2026", status: "paid", total: 312.75 },
  { id: "#10425", customer: "Noah Kim", date: "Dec 13, 2026", status: "refunded", total: 89.99 },
  { id: "#10424", customer: "Amelia Brown", date: "Dec 12, 2026", status: "paid", total: 46.0 },
  { id: "#10423", customer: "Ethan Müller", date: "Dec 12, 2026", status: "pending", total: 205.3 },
];

const fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const label = { paid: "Paid", pending: "Pending", refunded: "Refunded" };

const tbody = document.getElementById("orders");
for (const o of orders) {
  const tr = document.createElement("tr");
  const cells = [
    ["id", o.id],
    [null, o.customer],
    [null, o.date],
  ];
  for (const [cls, text] of cells) {
    const td = document.createElement("td");
    if (cls) td.className = cls;
    td.textContent = text;
    tr.appendChild(td);
  }
  const statusTd = document.createElement("td");
  const badge = document.createElement("span");
  badge.className = "badge " + o.status;
  badge.textContent = label[o.status];
  statusTd.appendChild(badge);
  tr.appendChild(statusTd);
  const totalTd = document.createElement("td");
  totalTd.className = "num";
  totalTd.textContent = fmt.format(o.total);
  tr.appendChild(totalTd);
  tbody.appendChild(tr);
}

// Mobile sidebar toggle
const menuBtn = document.getElementById("menuBtn");
const sidebar = document.getElementById("sidebar");
menuBtn.addEventListener("click", () => {
  const open = sidebar.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", open);
});
