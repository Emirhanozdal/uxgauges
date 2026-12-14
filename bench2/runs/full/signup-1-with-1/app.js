const form = document.getElementById('signup');
const status = document.getElementById('status');
const pw = document.getElementById('password');
const toggle = document.getElementById('toggle');

const rules = {
  name: v => v.trim() ? '' : 'Please enter your name.',
  email: v => !v.trim() ? 'Please enter your email.'
    : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Enter a valid email address, like you@example.com.',
  password: v => v.length >= 8 ? '' : 'Password must be at least 8 characters.',
  terms: (_, el) => el.checked ? '' : 'You need to accept the terms to create an account.',
};

function validate(el) {
  const msg = rules[el.name](el.value, el);
  document.getElementById(el.id + '-err').textContent = msg;
  el.setAttribute('aria-invalid', msg ? 'true' : 'false');
  return !msg;
}

const fields = [...form.elements].filter(el => rules[el.name]);
fields.forEach(el => {
  el.addEventListener('blur', () => validate(el));
  el.addEventListener('input', () => el.getAttribute('aria-invalid') === 'true' && validate(el));
});

toggle.addEventListener('click', () => {
  const show = pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Hide' : 'Show';
  toggle.setAttribute('aria-pressed', show);
});

form.addEventListener('submit', e => {
  e.preventDefault();
  status.textContent = '';
  const invalid = fields.filter(el => !validate(el));
  if (invalid.length) return invalid[0].focus();
  // Demo only: hook up your real sign-up endpoint here.
  form.querySelector('.primary').disabled = true;
  status.textContent = 'Account created! Welcome to Fernleaf 🌱';
});
