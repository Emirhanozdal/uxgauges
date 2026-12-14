const invoices = [
  { id: 'INV-1042', date: '2026-12-12', status: 'Paid', amount: 145 },
  { id: 'INV-1031', date: '2026-11-12', status: 'Paid', amount: 145 },
  { id: 'INV-1019', date: '2026-10-12', status: 'Paid', amount: 145 },
  { id: 'INV-1004', date: '2026-09-12', status: 'Paid', amount: 116 },
  { id: 'INV-0993', date: '2026-08-12', status: 'Refunded', amount: 116 },
];

const $ = (id) => document.getElementById(id);
const money = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
const fmtDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

function say(msg) { $('status').textContent = msg; }

// Invoices
$('invoices').innerHTML = invoices.map((i) => `
  <tr>
    <th scope="row">${i.id}</th>
    <td>${fmtDate(i.date)}</td>
    <td>${i.status}</td>
    <td class="num">${money(i.amount)}</td>
    <td><a href="#" data-id="${i.id}">Download<span class="sr"> ${i.id} PDF</span></a></td>
  </tr>`).join('');

$('invoices').addEventListener('click', (e) => {
  const a = e.target.closest('a[data-id]');
  if (!a) return;
  e.preventDefault();
  say(`Downloading ${a.dataset.id}…`); // hook up to real PDF endpoint
});

// Payment method
const form = $('card-form');
const fields = { name: 'card-name', number: 'card-number', exp: 'card-exp', cvc: 'card-cvc' };

function setError(key, msg) {
  const input = $(fields[key]), err = $('err-' + key);
  err.hidden = !msg;
  err.textContent = msg || '';
  input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  if (msg) input.setAttribute('aria-describedby', err.id); else input.removeAttribute('aria-describedby');
  return !msg;
}

function luhn(d) {
  let s = 0;
  for (let i = 0; i < d.length; i++) {
    let n = +d[d.length - 1 - i];
    if (i % 2) { n *= 2; if (n > 9) n -= 9; }
    s += n;
  }
  return s % 10 === 0;
}

function closeForm() {
  form.hidden = true;
  form.reset();
  Object.keys(fields).forEach((k) => setError(k, ''));
  $('update-card').setAttribute('aria-expanded', 'false');
  $('update-card').focus();
}

$('update-card').setAttribute('aria-expanded', 'false');
$('update-card').setAttribute('aria-controls', 'card-form');
$('update-card').addEventListener('click', () => {
  form.hidden = false;
  $('update-card').setAttribute('aria-expanded', 'true');
  $('card-name').focus();
});
$('cancel-card').addEventListener('click', closeForm);

$('card-number').addEventListener('input', (e) => {
  const d = e.target.value.replace(/\D/g, '').slice(0, 19);
  e.target.value = d.replace(/(.{4})/g, '$1 ').trim();
});
$('card-exp').addEventListener('input', (e) => {
  let d = e.target.value.replace(/\D/g, '').slice(0, 4);
  if (d.length > 2) d = d.slice(0, 2) + '/' + d.slice(2);
  e.target.value = d;
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('card-name').value.trim();
  const num = $('card-number').value.replace(/\D/g, '');
  const exp = $('card-exp').value;
  const cvc = $('card-cvc').value;
  const m = /^(\d{2})\/(\d{2})$/.exec(exp);
  const now = new Date();
  const expOk = m && +m[1] >= 1 && +m[1] <= 12 &&
    new Date(2000 + +m[2], +m[1], 1) > now;

  const results = [
    setError('name', name ? '' : 'Enter the name on the card.'),
    setError('number', num.length >= 13 && luhn(num) ? '' : 'Enter a valid card number.'),
    setError('exp', expOk ? '' : 'Enter a future date as MM/YY.'),
    setError('cvc', /^\d{3,4}$/.test(cvc) ? '' : 'Enter the 3 or 4 digit CVC.'),
  ];
  if (results.includes(false)) {
    const first = Object.keys(fields).find((k) => $(fields[k]).getAttribute('aria-invalid') === 'true');
    $(fields[first]).focus();
    return;
  }
  // Real app: tokenize via payment provider; never send raw card data to your own server.
  $('card-summary').textContent = `Card ending in ${num.slice(-4)}`;
  $('card-expiry').textContent = `Expires ${exp.replace('/', '/20')}`;
  closeForm();
  say('Payment method updated.');
});

// Cancel subscription
const dlg = $('cancel-dialog');
$('cancel-sub').addEventListener('click', () => dlg.showModal());
dlg.addEventListener('close', () => {
  if (dlg.returnValue !== 'confirm') return;
  $('plan-badge').textContent = 'Ends Jan 12, 2027';
  $('plan-badge').classList.add('ending');
  $('plan-renewal').textContent = 'Your plan will not renew. Access ends January 12, 2027.';
  $('cancel-text').textContent = 'Your subscription is cancelled. You can resubscribe any time before it ends.';
  const btn = $('cancel-sub');
  btn.textContent = 'Resume subscription';
  btn.className = 'btn primary';
  btn.id = 'resume-sub';
  btn.replaceWith(btn.cloneNode(true)); // drop the cancel handler
  $('resume-sub').addEventListener('click', () => location.reload()); // real app: call resume API
  say('Subscription cancelled. Access continues until January 12, 2027.');
});
