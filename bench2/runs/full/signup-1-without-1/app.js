const form = document.getElementById('signup');
const status = document.getElementById('status');
const pw = document.getElementById('password');
const toggle = document.getElementById('toggle');

const validators = {
  name: v => v.trim() ? '' : 'Please enter your name.',
  email: v => !v.trim() ? 'Please enter your email.'
    : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Enter a valid email address.',
  password: v => v.length >= 8 ? '' : 'Password must be at least 8 characters.',
  terms: (_, el) => el.checked ? '' : 'You must accept the terms to continue.',
};

function check(name) {
  const el = form.elements[name];
  const msg = validators[name](el.value, el);
  document.getElementById(name + '-error').textContent = msg;
  el.setAttribute('aria-invalid', msg ? 'true' : 'false');
  return !msg;
}

Object.keys(validators).forEach(name => {
  const el = form.elements[name];
  el.addEventListener('blur', () => { if (name !== 'terms') check(name); });
  el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') check(name); });
  el.addEventListener('change', () => { if (name === 'terms') check(name); });
});

toggle.addEventListener('click', () => {
  const show = pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Hide' : 'Show';
  toggle.setAttribute('aria-pressed', String(show));
  toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
});

form.addEventListener('submit', e => {
  e.preventDefault();
  status.textContent = '';
  const results = Object.keys(validators).map(check);
  if (results.includes(false)) {
    form.querySelector('[aria-invalid="true"]').focus();
    return;
  }
  // Placeholder: send to your backend here.
  status.textContent = `Welcome to Fernleaf, ${form.elements.name.value.trim()}! 🌱`;
  form.reset();
});
