const form = document.getElementById('demo-form');
const success = document.getElementById('success');
const dateInput = document.getElementById('date');

// Local-date ISO string (avoids UTC off-by-one)
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
dateInput.min = iso(tomorrow);

const validators = {
  name: v => (v.trim() ? '' : 'Please enter your name.'),
  email: v => {
    if (!v.trim()) return 'Please enter your work email.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Enter a valid email, like you@company.com.';
    if (/@(gmail|yahoo|hotmail|outlook|icloud|aol)\./i.test(v)) return 'Please use your work email address.';
    return '';
  },
  size: v => (v ? '' : 'Please select your company size.'),
  date: v => {
    if (!v) return 'Please choose a preferred date.';
    if (v < dateInput.min) return 'Please choose a future date.';
    const day = new Date(v + 'T00:00:00').getDay();
    if (day === 0 || day === 6) return 'Demos run Monday–Friday. Please pick a weekday.';
    return '';
  },
};

function check(field) {
  const msg = validators[field.name](field.value);
  field.setAttribute('aria-invalid', msg ? 'true' : 'false');
  document.getElementById(field.id + '-err').textContent = msg;
  return !msg;
}

const fields = [...form.elements].filter(el => el.name in validators);
fields.forEach(f => {
  f.addEventListener('blur', () => check(f));
  f.addEventListener('input', () => f.getAttribute('aria-invalid') === 'true' && check(f));
});

form.addEventListener('submit', e => {
  e.preventDefault();
  const results = fields.map(check);
  const firstBad = fields[results.indexOf(false)];
  if (firstBad) return firstBad.focus();

  // TODO: send to your backend / CRM here, e.g. fetch('/api/demo', {method:'POST', body: new FormData(form)})
  document.getElementById('success-name').textContent = form.name.value.trim().split(' ')[0];
  document.getElementById('success-email').textContent = form.email.value.trim();
  document.getElementById('success-date').textContent = new Date(form.date.value + 'T00:00:00')
    .toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  form.hidden = true;
  success.hidden = false;
  success.focus();
});
