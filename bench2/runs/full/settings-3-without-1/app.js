(() => {
  const $ = (id) => document.getElementById(id);

  // Demo data – replace with API calls.
  const state = {
    renewal: "January 14, 2027",
    canceled: false,
    invoices: [
      { id: "INV-1042", date: "2026-12-14", amount: 29, status: "paid" },
      { id: "INV-1031", date: "2026-11-14", amount: 29, status: "paid" },
      { id: "INV-1019", date: "2026-10-14", amount: 29, status: "paid" },
      { id: "INV-1004", date: "2026-09-14", amount: 29, status: "failed" },
      { id: "INV-0991", date: "2026-08-14", amount: 29, status: "paid" },
    ],
  };

  const money = (n) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
  const fmtDate = (iso) =>
    new Date(iso + "T00:00:00").toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

  function renderInvoices() {
    const body = $("invoice-body");
    body.innerHTML = "";
    if (!state.invoices.length) {
      body.innerHTML = '<tr><td colspan="5" class="muted">No invoices yet.</td></tr>';
      return;
    }
    for (const inv of state.invoices) {
      const tr = document.createElement("tr");
      const cells = [inv.id, fmtDate(inv.date), money(inv.amount)];
      for (const c of cells) {
        const td = document.createElement("td");
        td.textContent = c;
        tr.appendChild(td);
      }
      const st = document.createElement("td");
      const pill = document.createElement("span");
      pill.className = "status " + inv.status;
      pill.textContent = inv.status[0].toUpperCase() + inv.status.slice(1);
      st.appendChild(pill);
      tr.appendChild(st);

      const dl = document.createElement("td");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "link";
      btn.textContent = "Download";
      btn.setAttribute("aria-label", "Download invoice " + inv.id);
      btn.addEventListener("click", () => download(inv));
      dl.appendChild(btn);
      tr.appendChild(dl);
      body.appendChild(tr);
    }
  }

  function download(inv) {
    const text = `Invoice ${inv.id}\nDate: ${inv.date}\nAmount: ${money(inv.amount)}\nStatus: ${inv.status}\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: inv.id + ".txt" });
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function notify(msg) {
    const el = $("status");
    el.textContent = msg;
    el.hidden = false;
    el.scrollIntoView({ block: "nearest" });
  }

  // ---- Payment method ----
  const pmDialog = $("pm-dialog");
  const pmError = $("pm-error");
  const fields = ["f-name", "f-number", "f-exp", "f-cvc"].map($);

  $("update-pm").addEventListener("click", () => {
    $("pm-form").reset();
    pmError.hidden = true;
    fields.forEach((f) => f.removeAttribute("aria-invalid"));
    pmDialog.showModal();
  });
  $("pm-cancel").addEventListener("click", () => pmDialog.close());

  $("f-number").addEventListener("input", (e) => {
    const d = e.target.value.replace(/\D/g, "").slice(0, 19);
    e.target.value = d.replace(/(.{4})/g, "$1 ").trim();
  });
  $("f-exp").addEventListener("input", (e) => {
    const d = e.target.value.replace(/\D/g, "").slice(0, 4);
    e.target.value = d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d;
  });

  const luhn = (num) => {
    let sum = 0, alt = false;
    for (let i = num.length - 1; i >= 0; i--) {
      let n = +num[i];
      if (alt && (n *= 2) > 9) n -= 9;
      sum += n;
      alt = !alt;
    }
    return sum % 10 === 0;
  };

  function brandOf(num) {
    if (/^4/.test(num)) return "Visa";
    if (/^(5[1-5]|2[2-7])/.test(num)) return "Mastercard";
    if (/^3[47]/.test(num)) return "Amex";
    return "Card";
  }

  $("pm-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const [name, number, exp, cvc] = fields;
    const digits = number.value.replace(/\D/g, "");
    const m = /^(\d{2})\/(\d{2})$/.exec(exp.value);
    let err = null, bad = null;

    if (!name.value.trim()) { err = "Enter the name on the card."; bad = name; }
    else if (digits.length < 13 || !luhn(digits)) { err = "Enter a valid card number."; bad = number; }
    else if (!m || +m[1] < 1 || +m[1] > 12 ||
      new Date(2000 + +m[2], +m[1], 1) <= new Date()) { err = "Enter a valid, unexpired expiry date (MM/YY)."; bad = exp; }
    else if (!/^\d{3,4}$/.test(cvc.value)) { err = "Enter a 3 or 4 digit CVC."; bad = cvc; }

    fields.forEach((f) => f.removeAttribute("aria-invalid"));
    if (err) {
      bad.setAttribute("aria-invalid", "true");
      pmError.textContent = err;
      pmError.hidden = false;
      bad.focus();
      return;
    }
    // Only brand/last4/expiry are kept; never store full card data client-side.
    $("pm-brand").textContent = brandOf(digits);
    $("pm-last4").textContent = digits.slice(-4);
    $("pm-exp").textContent = `${m[1]}/20${m[2]}`;
    pmDialog.close();
    notify("Payment method updated.");
    $("update-pm").focus();
  });

  // ---- Cancel subscription ----
  const cancelDialog = $("cancel-dialog");
  const cancelBtn = $("cancel-btn");

  cancelBtn.addEventListener("click", () => {
    $("cancel-dlg-text").textContent =
      `You'll keep access to the Pro plan until ${state.renewal}. After that your workspace becomes read-only and you won't be charged again.`;
    cancelDialog.showModal();
  });
  $("keep-btn").addEventListener("click", () => cancelDialog.close());
  $("confirm-cancel").addEventListener("click", () => {
    state.canceled = true;
    cancelDialog.close();
    const badge = $("plan-status");
    badge.textContent = "Cancels " + state.renewal;
    badge.classList.add("canceling");
    $("plan-renewal").textContent = `Your subscription is canceled. Access ends on ${state.renewal}.`;
    $("cancel-text").textContent = "Your subscription is set to cancel at the end of the billing period.";
    cancelBtn.disabled = true;
    cancelBtn.textContent = "Subscription canceled";
    notify("Subscription canceled. You'll keep access until " + state.renewal + ".");
  });

  renderInvoices();
})();
