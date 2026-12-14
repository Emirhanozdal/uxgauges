const form = document.getElementById('checkout-form');
const status = document.getElementById('status');
const button = document.querySelector('.place-order');

const messages = {
  name: 'Please enter your full name.',
  street: 'Please enter your street address.',
  city: 'Please enter your city.',
  postcode: 'Please enter your postcode.',
  country: 'Please select a country.',
};

function validateField(el) {
  const err = document.getElementById(el.id + '-error');
  const ok = el.value.trim() !== '';
  el.setAttribute('aria-invalid', String(!ok));
  if (ok) el.setAttribute('aria-describedby', ''); else el.setAttribute('aria-describedby', err.id);
  err.textContent = ok ? '' : messages[el.id];
  return ok;
}

const fields = [...form.querySelectorAll('input, select')];

fields.forEach(el => {
  el.addEventListener('blur', () => validateField(el));
  el.addEventListener('input', () => {
    if (el.getAttribute('aria-invalid') === 'true') validateField(el);
  });
});

form.addEventListener('submit', e => {
  e.preventDefault();
  status.textContent = '';
  const results = fields.map(validateField);
  const firstBad = fields[results.indexOf(false)];
  if (firstBad) {
    firstBad.focus();
    return;
  }
  button.disabled = true;
  status.textContent = 'Thank you! Your order has been placed.';
});
