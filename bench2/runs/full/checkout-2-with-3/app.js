const $ = (id) => document.getElementById(id);
const form = $('pay-form');
const number = $('cc-number');
const exp = $('cc-exp');
const csc = $('cc-csc');
const name = $('cc-name');
const same = $('same-billing');
const billing = $('billing');
const btn = $('pay-btn');
const AMOUNT = '$32.00';

const digits = (s) => s.replace(/\D/g, '');

function luhn(num) {
  let sum = 0, alt = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let d = +num[i];
    if (alt && (d *= 2) > 9) d -= 9;
    sum += d; alt = !alt;
  }
  return sum % 10 === 0;
}

number.addEventListener('input', () => {
  const d = digits(number.value).slice(0, 19);
  number.value = d.replace(/(.{4})/g, '$1 ').trim();
});

exp.addEventListener('input', (e) => {
  let d = digits(exp.value).slice(0, 4);
  if (d.length === 1 && +d > 1) d = '0' + d;
  exp.value = d.length > 2 || (d.length === 2 && e.inputType !== 'deleteContentBackward')
    ? d.slice(0, 2) + '/' + d.slice(2) : d;
});

csc.addEventListener('input', () => { csc.value = digits(csc.value).slice(0, 4); });

same.addEventListener('change', () => { billing.hidden = same.checked; });

const validators = {
  [number.id]: () => {
    const d = digits(number.value);
    if (!d) return 'Enter your card number.';
    if (d.length < 13 || !luhn(d)) return 'This card number looks invalid. Check for typos.';
  },
  [exp.id]: () => {
    const m = /^(\d{2})\/(\d{2})$/.exec(exp.value);
    if (!m) return 'Enter expiry as MM/YY.';
    const mo = +m[1], yr = 2000 + +m[2], now = new Date();
    if (mo < 1 || mo > 12) return 'Month must be 01–12.';
    if (yr < now.getFullYear() || (yr === now.getFullYear() && mo < now.getMonth() + 1))
      return 'This card has expired.';
  },
  [csc.id]: () => (csc.value.length < 3 ? 'Enter the 3 or 4 digit CVC.' : undefined),
  [name.id]: () => (name.value.trim() ? undefined : 'Enter the name on your card.'),
};

function check(input) {
  const msg = validators[input.id]();
  $(input.id + '-err').textContent = msg || '';
  input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  return !msg;
}

Object.keys(validators).forEach((id) => {
  const el = $(id);
  el.addEventListener('blur', () => { if (el.value) check(el); });
  el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') check(el); });
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const results = Object.keys(validators).map((id) => check($(id)));
  if (results.includes(false)) {
    $(Object.keys(validators)[results.indexOf(false)]).focus();
    return;
  }
  btn.disabled = true;
  btn.textContent = 'Processing…';
  // Placeholder: send to your payment provider (e.g. Stripe Elements) here.
  setTimeout(() => {
    btn.textContent = 'Payment successful ✓';
  }, 1200);
});
