const form = document.getElementById('signup');
const status = document.getElementById('status');
const pw = document.getElementById('password');
const toggle = document.getElementById('toggle');

toggle.addEventListener('click', () => {
  const show = pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Hide' : 'Show';
  toggle.setAttribute('aria-pressed', String(show));
  toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
});

const rules = {
  name: v => v.trim() ? '' : 'Please enter your name.',
  email: v => !v.trim() ? 'Please enter your email.'
    : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Enter a valid email address.',
  password: v => v.length >= 8 ? '' : 'Password must be at least 8 characters.',
  terms: (_, el) => el.checked ? '' : 'You must accept the terms to continue.',
};

function check(id) {
  const el = document.getElementById(id);
  const msg = rules[id](el.value, el);
  document.getElementById(id + '-error').textContent = msg;
  el.closest('.field').classList.toggle('invalid', !!msg);
  el.setAttribute('aria-invalid', msg ? 'true' : 'false');
  return !msg;
}

Object.keys(rules).forEach(id => {
  const el = document.getElementById(id);
  el.addEventListener('blur', () => check(id));
  el.addEventListener('input', () => {
    if (el.closest('.field').classList.contains('invalid')) check(id);
  });
  el.addEventListener('change', () => { if (id === 'terms') check(id); });
});

form.addEventListener('submit', e => {
  e.preventDefault();
  status.textContent = '';
  const results = Object.keys(rules).map(check);
  if (results.includes(false)) {
    form.querySelector('[aria-invalid="true"]').focus();
    return;
  }
  // Placeholder: send form data to your backend here.
  const btn = form.querySelector('.submit');
  btn.disabled = true;
  setTimeout(() => {
    btn.disabled = false;
    status.textContent = `Welcome to Fernleaf, ${form.name.value.trim().split(' ')[0]}! Your account is ready.`;
    form.reset();
  }, 600);
});
