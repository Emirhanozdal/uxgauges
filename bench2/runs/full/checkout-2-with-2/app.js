const form = document.getElementById('payment-form');
const $ = (id) => document.getElementById(id);
const digits = (s) => s.replace(/\D/g, '');

// Input formatting
$('card').addEventListener('input', (e) => {
  e.target.value = digits(e.target.value).slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
});
$('expiry').addEventListener('input', (e) => {
  const d = digits(e.target.value).slice(0, 4);
  e.target.value = d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d;
});
$('cvc').addEventListener('input', (e) => {
  e.target.value = digits(e.target.value).slice(0, 4);
});

// Billing address toggle
$('same').addEventListener('change', (e) => {
  $('billing').hidden = e.target.checked;
});

function luhn(num) {
  let sum = 0, alt = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let n = +num[i];
    if (alt && (n *= 2) > 9) n -= 9;
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

const validators = {
  name: (v) => (v.trim() ? '' : 'Enter the name as shown on the card.'),
  card: (v) => {
    const d = digits(v);
    if (d.length < 13 || d.length > 19) return 'Enter the full card number (13–19 digits).';
    return luhn(d) ? '' : 'This card number looks incorrect. Check for typos.';
  },
  expiry: (v) => {
    const d = digits(v);
    if (d.length !== 4) return 'Enter expiry as MM / YY.';
    const m = +d.slice(0, 2), y = 2000 + +d.slice(2);
    if (m < 1 || m > 12) return 'Month must be between 01 and 12.';
    const now = new Date();
    if (y < now.getFullYear() || (y === now.getFullYear() && m < now.getMonth() + 1)) return 'This card has expired.';
    return '';
  },
  cvc: (v) => (/^\d{3,4}$/.test(v) ? '' : 'Enter the 3 or 4 digit security code.'),
};

function check(id) {
  const msg = validators[id]($(id).value);
  $(id + '-error').textContent = msg;
  $(id).setAttribute('aria-invalid', msg ? 'true' : 'false');
  $(id).setAttribute('aria-describedby', msg ? id + '-error' : '');
  return !msg;
}

Object.keys(validators).forEach((id) => {
  $(id).addEventListener('blur', () => check(id));
  $(id).addEventListener('input', () => {
    if ($(id).getAttribute('aria-invalid') === 'true') check(id);
  });
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const results = Object.keys(validators).map(check);
  if (!results.every(Boolean)) {
    form.querySelector('[aria-invalid="true"]').focus();
    return;
  }
  const btn = $('pay');
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Processing…';
  // Demo only: replace with a real payment provider (e.g. tokenised fields) — never send raw card data to your own server.
  setTimeout(() => {
    btn.textContent = label;
    $('status').className = 'status ok';
    $('status').textContent = 'Payment successful. Your first bags are on the way!';
  }, 1200);
});
