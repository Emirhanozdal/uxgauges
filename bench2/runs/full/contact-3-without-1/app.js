const form = document.getElementById('demo-form');
const success = document.getElementById('success');
const dateInput = document.getElementById('date');

// Earliest bookable date: tomorrow (local time)
const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
const pad = n => String(n).padStart(2, '0');
dateInput.min = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`;

const validators = {
  name: v => v.trim().length >= 2 ? '' : 'Please enter your full name.',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Please enter a valid work email.',
  size: v => v ? '' : 'Please select your company size.',
  date: v => {
    if (!v) return 'Please choose a preferred date.';
    if (v < dateInput.min) return 'Please choose a future date.';
    const day = new Date(v + 'T00:00').getDay();
    return day === 0 || day === 6 ? 'Demos run Monday to Friday.' : '';
  }
};

function check(field) {
  const input = form.elements[field];
  const msg = validators[field](input.value);
  document.getElementById(field + '-error').textContent = msg;
  input.classList.toggle('invalid', !!msg);
  input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  return !msg;
}

Object.keys(validators).forEach(f => {
  form.elements[f].addEventListener('blur', () => check(f));
  form.elements[f].addEventListener('input', () => {
    if (form.elements[f].classList.contains('invalid')) check(f);
  });
});

form.addEventListener('submit', e => {
  e.preventDefault();
  const results = Object.keys(validators).map(check);
  if (results.includes(false)) {
    form.querySelector('.invalid')?.focus();
    return;
  }

  const data = Object.fromEntries(new FormData(form));
  // TODO: send `data` to your backend / CRM, e.g. fetch('/api/demo', { method: 'POST', ... })
  console.log('Demo request:', data);

  const pretty = new Date(data.date + 'T00:00').toLocaleDateString(undefined,
    { weekday: 'long', month: 'long', day: 'numeric' });
  document.getElementById('success-msg').textContent =
    `We'll email ${data.email.trim()} to confirm your demo around ${pretty}.`;
  form.hidden = true;
  success.hidden = false;
  success.focus();
});
