const form = document.getElementById('checkout-form');
const status = document.getElementById('status');
const labels = {
  name: 'full name', street: 'street address', city: 'city',
  postcode: 'postcode', country: 'country'
};

function validate(input) {
  const err = document.getElementById(input.id + '-error');
  const empty = !input.value.trim();
  err.hidden = !empty;
  err.textContent = empty ? `Please enter your ${labels[input.id]}.` : '';
  if (input.tagName === 'SELECT' && empty) err.textContent = 'Please select your country.';
  input.setAttribute('aria-invalid', empty);
  if (empty) input.setAttribute('aria-describedby', err.id);
  else input.removeAttribute('aria-describedby');
  return !empty;
}

const fields = [...form.querySelectorAll('input, select')];
fields.forEach(f => f.addEventListener('blur', () => f.value && validate(f)));
fields.forEach(f => f.addEventListener('input', () => f.getAttribute('aria-invalid') === 'true' && validate(f)));

form.addEventListener('submit', e => {
  e.preventDefault();
  const results = fields.map(validate);
  const firstBad = fields[results.indexOf(false)];
  if (firstBad) { firstBad.focus(); status.textContent = ''; return; }
  const btn = form.querySelector('button');
  btn.disabled = true;
  status.textContent = 'Placing your order…';
  setTimeout(() => {
    status.textContent = 'Thank you! Your order has been placed.';
  }, 800);
});
