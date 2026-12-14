// Demo data — replace with API calls to your billing backend.
const state = {
  invoices: [
    { id: "INV-1042", date: "2026-12-12", amount: 29, status: "paid" },
    { id: "INV-1031", date: "2026-11-12", amount: 29, status: "paid" },
    { id: "INV-1019", date: "2026-10-12", amount: 29, status: "paid" },
    { id: "INV-1004", date: "2026-09-12", amount: 29, status: "failed" },
    { id: "INV-0988", date: "2026-08-12", amount: 29, status: "paid" },
    { id: "INV-0971", date: "2026-07-12", amount: 29, status: "paid" },
  ],
  canceled: false,
};

const $ = (id) => document.getElementById(id);
const money = (n) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
const fmtDate = (iso) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

function showBanner(msg, warn = false) {
  const b = $("status");
  b.textContent = msg;
  b.classList.toggle("warn", warn);
  b.hidden = false;
}

function renderInvoices() {
  const body = $("invoice-body");
  body.replaceChildren();
  if (!state.invoices.length) {
    const tr = body.insertRow();
    const td = tr.insertCell();
    td.colSpan = 5;
    td.textContent = "No invoices yet.";
    return;
  }
  for (const inv of state.invoices) {
    const tr = body.insertRow();
    tr.insertCell().textContent = inv.id;
    tr.insertCell().textContent = fmtDate(inv.date);
    tr.insertCell().textContent = money(inv.amount);
    const s = tr.insertCell();
    const chip = document.createElement("span");
    chip.className = "status " + inv.status;
    chip.textContent = inv.status[0].toUpperCase() + inv.status.slice(1);
    s.append(chip);
    const d = tr.insertCell();
    const a = document.createElement("a");
    a.className = "link";
    a.href = "#";
    a.textContent = "Download";
    a.setAttribute("aria-label", `Download invoice ${inv.id}`);
    a.addEventListener("click", (e) => {
      e.preventDefault();
      showBanner(`Downloading ${inv.id}… (connect this to your invoice PDF endpoint)`);
    });
    d.append(a);
  }
}

// --- Update payment method ---
const pmDialog = $("pm-dialog");
const pmForm = $("pm-form");

function luhn(num) {
  let sum = 0, alt = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let d = +num[i];
    if (alt && (d *= 2) > 9) d -= 9;
    sum += d;
    alt = !alt;
  }
  return sum % 10 === 0;
}

function detectBrand(n) {
  if (/^4/.test(n)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(n)) return "Mastercard";
  if (/^3[47]/.test(n)) return "Amex";
  return "Card";
}

$("update-pm-btn").addEventListener("click", () => {
  pmForm.reset();
  $("pm-error").hidden = true;
  pmDialog.showModal();
});
$("pm-cancel").addEventListener("click", () => pmDialog.close());

pmForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(pmForm);
  const num = String(f.get("number")).replace(/\s+/g, "");
  const m = String(f.get("exp")).match(/^(\d{2})\s*\/\s*(\d{2})$/);
  const cvc = String(f.get("cvc"));
  let err = "";
  if (!String(f.get("name")).trim()) err = "Enter the name on the card.";
  else if (!/^\d{13,19}$/.test(num) || !luhn(num)) err = "Enter a valid card number.";
  else if (!m || +m[1] < 1 || +m[1] > 12) err = "Enter expiry as MM/YY.";
  else if (new Date(2000 + +m[2], +m[1], 1) <= new Date()) err = "This card has expired.";
  else if (!/^\d{3,4}$/.test(cvc)) err = "Enter a valid CVC.";
  if (err) {
    $("pm-error").textContent = err;
    $("pm-error").hidden = false;
    return;
  }
  // Only the brand and last 4 are kept; never store full card data client-side.
  // In production, tokenize via your payment provider (e.g. Stripe Elements) instead.
  $("pm-brand").textContent = detectBrand(num);
  $("pm-last4").textContent = num.slice(-4);
  $("pm-exp").textContent = `${m[1]}/20${m[2]}`;
  pmDialog.close();
  showBanner("Payment method updated.");
});

// --- Cancel subscription ---
const cancelDialog = $("cancel-dialog");
$("cancel-btn").addEventListener("click", () => {
  if (state.canceled) {
    state.canceled = false;
    $("plan-status").textContent = "Active";
    $("plan-status").classList.remove("canceling");
    $("plan-renewal").textContent = "Renews on January 12, 2027.";
    $("cancel-btn").textContent = "Cancel subscription";
    $("cancel-btn").classList.add("btn-danger");
    $("cancel-text").textContent =
      "You'll keep access to Pro until the end of the current billing period. You can resubscribe at any time.";
    showBanner("Subscription resumed. You'll be billed on January 12, 2027.");
    return;
  }
  cancelDialog.showModal();
});
$("cancel-keep").addEventListener("click", () => cancelDialog.close());
$("cancel-form").addEventListener("submit", (e) => {
  e.preventDefault();
  state.canceled = true;
  cancelDialog.close();
  $("plan-status").textContent = "Cancels Jan 12";
  $("plan-status").classList.add("canceling");
  $("plan-renewal").textContent = "Your subscription is canceled. Access ends on January 12, 2027.";
  $("cancel-text").textContent = "Your subscription is set to end. Changed your mind? You can resume it before then.";
  $("cancel-btn").textContent = "Resume subscription";
  $("cancel-btn").classList.remove("btn-danger");
  showBanner("Subscription canceled. You'll keep Pro access until January 12, 2027.", true);
});

renderInvoices();
