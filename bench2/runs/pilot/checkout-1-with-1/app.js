const form = document.getElementById('checkout');
const status = document.getElementById('status');
const fields = ['name', 'street', 'city', 'postcode', 'country'];
const labels = {
  name: 'full name', street: 'street address', city: 'city',
  postcode: 'postcode', country: 'country'
};

function validate(id) {
  const el = document.getElementById(id);
  const err = document.getElementById(id + '-err');
  let msg = '';
  if (!el.value.trim()) msg = 'Enter your ' + labels[id] + '.';
  else if (id === 'postcode' && !/^[A-Za-z0-9][A-Za-z0-9 -]{1,9}$/.test(el.value.trim()))
    msg = 'Enter a valid postcode.';
  err.textContent = msg;
  err.hidden = !msg;
  el.setAttribute('aria-invalid', msg ? 'true' : 'false');
  if (msg) el.setAttribute('aria-describedby', err.id);
  else el.removeAttribute('aria-describedby');
  return !msg;
}

fields.forEach(id => {
  const el = document.getElementById(id);
  el.addEventListener('blur', () => validate(id));
  el.addEventListener('input', () => {
    if (el.getAttribute('aria-invalid') === 'true') validate(id);
  });
});

form.addEventListener('submit', e => {
  e.preventDefault();
  const bad = fields.filter(id => !validate(id));
  if (bad.length) {
    document.getElementById(bad[0]).focus();
    status.textContent = '';
    return;
  }
  const btn = form.querySelector('button');
  btn.disabled = true;
  status.textContent = 'Thank you! Your order has been placed.';
  status.focus();
});
