// Mock data – replace with your billing API.
const state = {
  periodEnd: 'January 3, 2027',
  canceled: false,
  invoices: [
    { date: '2026-12-03', id: 'INV-1042', amount: 145, status: 'Paid' },
    { date: '2026-11-03', id: 'INV-1031', amount: 145, status: 'Paid' },
    { date: '2026-10-03', id: 'INV-1019', amount: 116, status: 'Paid' },
    { date: '2026-09-03', id: 'INV-1006', amount: 116, status: 'Refunded' },
    { date: '2026-08-03', id: 'INV-0994', amount: 116, status: 'Paid' },
  ],
};

const $ = (id) => document.getElementById(id);
const money = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
const fmtDate = (iso) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

let toastTimer;
function toast(msg, isError = false) {
  const el = $('status');
  el.textContent = msg;
  el.classList.toggle('error', isError);
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 6000);
}

/* Invoices */
const VISIBLE_INVOICES = 3;
let showAll = false;
$('toggle-invoices').addEventListener('click', () => {
  showAll = !showAll;
  renderInvoices();
});

function renderInvoices() {
  const body = $('invoice-body');
  body.replaceChildren();
  if (!state.invoices.length) {
    const tr = body.insertRow();
    const td = tr.insertCell();
    td.colSpan = 5;
    td.textContent = 'No invoices yet.';
    return;
  }
  const toggle = $('toggle-invoices');
  toggle.hidden = state.invoices.length <= VISIBLE_INVOICES;
  toggle.textContent = showAll ? 'Show fewer invoices' : 'Show all invoices';
  toggle.setAttribute('aria-expanded', String(showAll));
  for (const inv of showAll ? state.invoices : state.invoices.slice(0, VISIBLE_INVOICES)) {
    const tr = body.insertRow();
    tr.insertCell().textContent = fmtDate(inv.date);
    tr.insertCell().textContent = inv.id;
    const amt = tr.insertCell();
    amt.className = 'num';
    amt.textContent = money(inv.amount);
    tr.insertCell().textContent = inv.status;
    const a = document.createElement('a');
    a.href = `/invoices/${inv.id}.pdf`; // placeholder endpoint
    a.textContent = 'Download';
    a.setAttribute('aria-label', `Download invoice ${inv.id}`);
    tr.insertCell().append(a);
  }
}

/* Plan / cancel state */
function renderPlan() {
  const badge = $('plan-badge');
  badge.textContent = state.canceled ? 'Canceling' : 'Active';
  badge.className = 'badge ' + (state.canceled ? 'badge-warn' : 'badge-ok');
  $('plan-renewal').textContent = state.canceled
    ? `Your plan ends on ${state.periodEnd}. You won't be charged again.`
    : `Renews on ${state.periodEnd}.`;
  $('cancel-btn').hidden = state.canceled;
  $('resume-btn').hidden = !state.canceled;
  $('cancel-text').textContent = state.canceled
    ? `Your subscription is set to end on ${state.periodEnd}. Resume to keep Pro.`
    : "You'll keep access to Pro until the end of your current billing period. You can resume any time before then.";
  $('cancel-date').textContent = state.periodEnd;
}

$('cancel-btn').addEventListener('click', () => $('cancel-dialog').showModal());
$('cancel-keep').addEventListener('click', () => $('cancel-dialog').close());
$('cancel-confirm').addEventListener('click', () => {
  state.canceled = true;
  $('cancel-dialog').close();
  renderPlan();
  toast(`Subscription canceled. You have access until ${state.periodEnd}.`);
  $('resume-btn').focus();
});
$('resume-btn').addEventListener('click', () => {
  state.canceled = false;
  renderPlan();
  toast('Subscription resumed.');
  $('cancel-btn').focus();
});
$('change-plan').addEventListener('click', () => toast('Plan selection is not wired up in this demo.'));

/* Payment method */
const pmDialog = $('pm-dialog');
const pmForm = $('pm-form');
const fields = ['name', 'number', 'exp', 'cvc'];

function setError(key, bad) {
  const input = $('cc-' + key);
  input.setAttribute('aria-invalid', bad ? 'true' : 'false');
  const err = $('cc-' + key + '-err');
  err.hidden = !bad;
  if (bad) input.setAttribute('aria-describedby', err.id);
  else input.removeAttribute('aria-describedby');
}

function luhn(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = +digits[digits.length - 1 - i];
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

function validate() {
  const v = Object.fromEntries(fields.map((k) => [k, $('cc-' + k).value.trim()]));
  const digits = v.number.replace(/\s+/g, '');
  const m = /^(\d{2})\/(\d{2})$/.exec(v.exp);
  let expOk = false;
  if (m) {
    const mo = +m[1], yr = 2000 + +m[2], now = new Date();
    expOk = mo >= 1 && mo <= 12 && (yr > now.getFullYear() || (yr === now.getFullYear() && mo >= now.getMonth() + 1));
  }
  const bad = {
    name: !v.name,
    number: !/^\d{13,19}$/.test(digits) || !luhn(digits),
    exp: !expOk,
    cvc: !/^\d{3,4}$/.test(v.cvc),
  };
  fields.forEach((k) => setError(k, bad[k]));
  const firstBad = fields.find((k) => bad[k]);
  if (firstBad) $('cc-' + firstBad).focus();
  return { ok: !firstBad, digits, exp: v.exp };
}

$('cc-number').addEventListener('input', (e) => {
  const d = e.target.value.replace(/\D/g, '').slice(0, 19);
  e.target.value = d.replace(/(.{4})/g, '$1 ').trim();
});
$('cc-exp').addEventListener('input', (e) => {
  let d = e.target.value.replace(/\D/g, '').slice(0, 4);
  if (d.length > 2) d = d.slice(0, 2) + '/' + d.slice(2);
  e.target.value = d;
});

function brandOf(d) {
  if (/^4/.test(d)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard';
  if (/^3[47]/.test(d)) return 'Amex';
  return 'Card';
}

$('update-pm').addEventListener('click', () => {
  pmForm.reset();
  fields.forEach((k) => setError(k, false));
  pmDialog.showModal();
});
$('pm-cancel').addEventListener('click', () => pmDialog.close());

pmForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const r = validate();
  if (!r.ok) return;
  $('pm-brand').textContent = brandOf(r.digits);
  $('pm-last4').textContent = r.digits.slice(-4);
  $('pm-exp').textContent = r.exp.replace('/', '/20');
  pmDialog.close();
  toast('Payment method updated.');
  $('update-pm').focus();
});

renderInvoices();
renderPlan();
