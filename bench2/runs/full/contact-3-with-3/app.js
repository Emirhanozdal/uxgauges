const form = document.getElementById('demo-form');
const success = document.getElementById('success');
const dateInput = document.getElementById('date');

// Local-time YYYY-MM-DD for tomorrow, so past dates can't be picked
const d = new Date();
d.setDate(d.getDate() + 1);
const pad = n => String(n).padStart(2, '0');
dateInput.min = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const FREE_DOMAINS = /@(gmail|yahoo|hotmail|outlook|icloud|aol)\./i;

const rules = {
  name: v => (v.trim() ? '' : 'Please enter your name.'),
  email: v => {
    if (!v.trim()) return 'Please enter your work email.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Enter a valid email, e.g. you@company.com.';
    if (FREE_DOMAINS.test(v)) return 'Please use your work email address.';
    return '';
  },
  size: v => (v ? '' : 'Please select your company size.'),
  date: v => {
    if (!v) return 'Please choose a preferred date.';
    if (v < dateInput.min) return 'Please choose a future date.';
    return '';
  },
};

function validate(field) {
  const input = form.elements[field];
  const msg = rules[field](input.value);
  const err = document.getElementById(`${field}-error`);
  err.textContent = msg;
  input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  if (msg) input.setAttribute('aria-describedby', err.id);
  else input.removeAttribute('aria-describedby');
  return !msg;
}

Object.keys(rules).forEach(f => {
  const input = form.elements[f];
  input.addEventListener('blur', () => validate(f));
  input.addEventListener('input', () => {
    if (input.getAttribute('aria-invalid') === 'true') validate(f);
  });
});

form.addEventListener('submit', e => {
  e.preventDefault();
  const results = Object.keys(rules).map(validate);
  if (results.includes(false)) {
    form.querySelector('[aria-invalid="true"]').focus();
    return;
  }

  // TODO: send to your backend, e.g. fetch('/api/demo-requests', { method: 'POST', body: JSON.stringify(...) })
  document.getElementById('success-email').textContent = form.elements.email.value;
  document.getElementById('success-date').textContent = new Date(dateInput.value + 'T00:00')
    .toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  form.hidden = true;
  success.hidden = false;
  success.focus();
});
