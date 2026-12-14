const form = document.getElementById('signup');
const pw = document.getElementById('password');
const toggle = document.getElementById('toggle');
const success = document.getElementById('success');

toggle.addEventListener('click', () => {
  const show = pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Hide' : 'Show';
  toggle.setAttribute('aria-pressed', String(show));
});

const rules = {
  name: v => (v.trim() ? '' : 'Please enter your name.'),
  email: v => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Please enter a valid email address.'),
  password: v => (v.length >= 8 ? '' : 'Password must be at least 8 characters.'),
  terms: (_, el) => (el.checked ? '' : 'You must accept the terms to continue.'),
};

function check(id) {
  const el = form.elements[id];
  const msg = rules[id](el.value, el);
  document.getElementById(id + '-err').textContent = msg;
  el.setAttribute('aria-invalid', msg ? 'true' : 'false');
  return !msg;
}

Object.keys(rules).forEach(id => {
  const el = form.elements[id];
  el.addEventListener('blur', () => { if (el.value || el.type === 'checkbox') check(id); });
  el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') check(id); });
  el.addEventListener('change', () => { if (el.type === 'checkbox') check(id); });
});

form.addEventListener('submit', e => {
  e.preventDefault();
  success.hidden = true;
  const results = Object.keys(rules).map(check);
  if (results.includes(false)) {
    form.querySelector('[aria-invalid=true]').focus();
    return;
  }
  // Placeholder: wire this up to your sign-up API.
  success.textContent = `Welcome to Fernleaf, ${form.elements.name.value.trim()}! Your account is ready.`;
  success.hidden = false;
  form.reset();
});
