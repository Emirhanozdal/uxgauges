const form = document.getElementById('signup');
const status = document.getElementById('status');
const pw = document.getElementById('password');
const toggle = document.getElementById('toggle');

toggle.addEventListener('click', () => {
  const show = pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Hide' : 'Show';
  toggle.setAttribute('aria-pressed', String(show));
});

const rules = {
  name: (v) => (v.trim() ? '' : 'Please enter your name.'),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter a valid email address.'),
  password: (v) => (v.length >= 8 ? '' : 'Password must be at least 8 characters.'),
  terms: (_, el) => (el.checked ? '' : 'You must accept the terms to continue.'),
};

function validate(el) {
  const msg = rules[el.name](el.value, el);
  document.getElementById(`${el.id}-err`).textContent = msg;
  el.setAttribute('aria-invalid', msg ? 'true' : 'false');
  return !msg;
}

const fields = Object.keys(rules).map((n) => form.elements[n]);
fields.forEach((el) => {
  el.addEventListener('blur', () => validate(el));
  el.addEventListener('input', () => el.getAttribute('aria-invalid') === 'true' && validate(el));
  el.addEventListener('change', () => el.getAttribute('aria-invalid') === 'true' && validate(el));
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  status.textContent = '';
  const results = fields.map(validate);
  const firstBad = fields[results.indexOf(false)];
  if (firstBad) return firstBad.focus();

  // TODO: replace with a real request to the Fernleaf API.
  const btn = form.querySelector('.primary');
  btn.disabled = true;
  setTimeout(() => {
    btn.disabled = false;
    status.textContent = `Welcome to Fernleaf, ${form.elements.name.value.trim()}! 🌱`;
    form.reset();
  }, 600);
});
