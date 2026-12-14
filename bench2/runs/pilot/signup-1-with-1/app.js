const form = document.getElementById('signup');
const pw = document.getElementById('password');
const toggle = document.getElementById('toggle');
const status = document.getElementById('status');

toggle.addEventListener('click', () => {
  const show = pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Hide' : 'Show';
  toggle.setAttribute('aria-pressed', String(show));
});

const rules = {
  name: f => f.name.value.trim() ? '' : 'Please enter your name.',
  email: f => !f.email.value.trim() ? 'Please enter your email.'
    : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value.trim()) ? '' : 'Enter a valid email, like you@example.com.',
  password: f => f.password.value.length >= 8 ? '' : 'Password must be at least 8 characters.',
  terms: f => f.terms.checked ? '' : 'You need to accept the terms to continue.',
};

function validate(key) {
  const msg = rules[key](form);
  const input = form.elements[key];
  document.getElementById(key + '-error').textContent = msg;
  input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  return !msg;
}

Object.keys(rules).forEach(k => {
  const el = form.elements[k];
  el.addEventListener('blur', () => validate(k));
  el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') validate(k); });
  el.addEventListener('change', () => { if (el.getAttribute('aria-invalid') === 'true') validate(k); });
});

form.addEventListener('submit', e => {
  e.preventDefault();
  const results = Object.keys(rules).map(validate);
  if (results.includes(false)) {
    form.elements[Object.keys(rules)[results.indexOf(false)]].focus();
    return;
  }
  // Placeholder: send to your backend here.
  status.textContent = `Welcome to Fernleaf, ${form.name.value.trim()}! Your account is ready.`;
  form.querySelector('.primary').disabled = true;
});
