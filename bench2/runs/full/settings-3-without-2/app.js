(() => {
  const $ = (id) => document.getElementById(id);

  // Sample data — replace with API calls.
  const invoices = [
    { id: "INV-1042", date: "2026-12-03", amount: 29, status: "Paid" },
    { id: "INV-1031", date: "2026-11-03", amount: 29, status: "Paid" },
    { id: "INV-1019", date: "2026-10-03", amount: 29, status: "Paid" },
    { id: "INV-1007", date: "2026-09-03", amount: 29, status: "Paid" },
    { id: "INV-0994", date: "2026-08-03", amount: 29, status: "Failed" },
    { id: "INV-0981", date: "2026-07-03", amount: 29, status: "Paid" },
  ];

  const fmtDate = (iso) =>
    new Date(iso + "T00:00:00").toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  const fmtMoney = (n) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

  function renderInvoices() {
    const body = $("invoice-body");
    body.textContent = "";
    for (const inv of invoices) {
      const tr = document.createElement("tr");
      const cells = [
        inv.id,
        fmtDate(inv.date),
        fmtMoney(inv.amount),
        inv.status,
      ];
      cells.forEach((text, i) => {
        const td = document.createElement("td");
        td.textContent = text;
        if (i === 2) td.className = "num";
        if (i === 3) td.className = "status-" + text.toLowerCase();
        tr.appendChild(td);
      });
      const td = document.createElement("td");
      const a = document.createElement("a");
      a.href = "#";
      a.textContent = "Download";
      a.setAttribute("aria-label", "Download invoice " + inv.id);
      a.addEventListener("click", (e) => {
        e.preventDefault();
        showStatus("Downloading " + inv.id + "… (connect to your billing API)");
      });
      td.appendChild(a);
      tr.appendChild(td);
      body.appendChild(tr);
    }
  }

  let statusTimer;
  function showStatus(msg, warn) {
    const el = $("status");
    el.textContent = msg;
    el.className = "banner" + (warn ? " warn" : "");
    el.hidden = false;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => (el.hidden = true), 6000);
  }

  // Dialogs
  document.querySelectorAll("[data-close]").forEach((b) =>
    b.addEventListener("click", () => b.closest("dialog").close())
  );

  // Update payment method
  const pmDialog = $("pm-dialog");
  const pmForm = $("pm-form");
  $("update-pm").addEventListener("click", () => {
    pmForm.reset();
    $("pm-error").hidden = true;
    pmDialog.showModal();
  });

  const luhn = (num) => {
    let sum = 0, alt = false;
    for (let i = num.length - 1; i >= 0; i--) {
      let d = +num[i];
      if (alt && (d *= 2) > 9) d -= 9;
      sum += d;
      alt = !alt;
    }
    return sum % 10 === 0;
  };

  pmForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(pmForm);
    const num = String(f.get("number")).replace(/\s+/g, "");
    const m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(String(f.get("exp")).trim());
    let err = "";
    if (!String(f.get("name")).trim()) err = "Enter the name on the card.";
    else if (!/^\d{13,19}$/.test(num) || !luhn(num)) err = "Enter a valid card number.";
    else if (!m || +m[1] < 1 || +m[1] > 12) err = "Enter expiry as MM/YY.";
    else if (new Date(2000 + +m[2], +m[1], 1) <= new Date()) err = "This card has expired.";
    else if (!/^\d{3,4}$/.test(String(f.get("cvc")))) err = "Enter a valid CVC.";

    const errEl = $("pm-error");
    if (err) { errEl.textContent = err; errEl.hidden = false; return; }

    // Only the last 4 digits are kept; never store full card data client-side.
    const brand = num[0] === "4" ? "Visa" : /^5[1-5]/.test(num) ? "Mastercard" : "Card";
    $("pm-label").textContent = brand + " ending in " + num.slice(-4);
    $("pm-exp").textContent = "Expires " + m[1] + "/20" + m[2];
    pmDialog.close();
    showStatus("Payment method updated.");
  });

  // Cancel subscription
  const cancelDialog = $("cancel-dialog");
  $("cancel-btn").addEventListener("click", () => cancelDialog.showModal());
  $("confirm-cancel").addEventListener("click", () => {
    cancelDialog.close();
    const badge = $("plan-badge");
    badge.textContent = "Canceling";
    badge.className = "badge badge-canceling";
    $("plan-note").textContent = "Your plan ends on Jan 3, 2027. You won't be charged again.";
    $("cancel-text").textContent = "Your subscription is set to cancel on Jan 3, 2027.";
    $("cancel-btn").disabled = true;
    showStatus("Subscription canceled. You keep access until Jan 3, 2027.", true);
  });

  renderInvoices();
})();
