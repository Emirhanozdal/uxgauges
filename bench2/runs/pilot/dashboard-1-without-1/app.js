const orders = [
  { id: "#10428", customer: "Ava Thompson", date: "Dec 14, 2026", status: "Paid", total: 128.5 },
  { id: "#10427", customer: "Liam Carter", date: "Dec 14, 2026", status: "Pending", total: 64.0 },
  { id: "#10426", customer: "Mia Rodriguez", date: "Dec 13, 2026", status: "Delivered", total: 212.9 },
  { id: "#10425", customer: "Noah Kim", date: "Dec 13, 2026", status: "Paid", total: 39.99 },
  { id: "#10424", customer: "Sofia Rossi", date: "Dec 12, 2026", status: "Refunded", total: 87.25 },
  { id: "#10423", customer: "Ethan Walker", date: "Dec 12, 2026", status: "Delivered", total: 154.0 },
];

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

document.getElementById("ordersBody").innerHTML = orders
  .map((o) => `<tr>
    <td>${esc(o.id)}</td><td>${esc(o.customer)}</td><td>${esc(o.date)}</td>
    <td><span class="badge ${o.status.toLowerCase()}">${o.status}</span></td>
    <td class="num">${money.format(o.total)}</td></tr>`)
  .join("");

// Date range toggle (visual only for now)
document.querySelectorAll(".range button").forEach((btn) =>
  btn.addEventListener("click", () => {
    document.querySelectorAll(".range button").forEach((b) => {
      b.classList.remove("active");
      b.removeAttribute("aria-pressed");
    });
    btn.classList.add("active");
    btn.setAttribute("aria-pressed", "true");
  })
);

// Mobile sidebar
const menuBtn = document.getElementById("menuBtn");
const sidebar = document.getElementById("sidebar");
menuBtn.addEventListener("click", () => {
  const open = sidebar.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", String(open));
});
