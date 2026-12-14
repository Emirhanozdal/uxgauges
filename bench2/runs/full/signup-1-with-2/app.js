const form = document.getElementById('signup');
const status = document.getElementById('status');
const pw = document.getElementById('password');
const toggle = document.getElementById('toggle');

const checks = {
  name: el => el.value.trim() ? '' : 'Please enter your name.',
  email: el => !el.value.trim() ? 'Please enter your email.'
    : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value) ? '' : 'Enter a valid email, like name@example.com.',
  password: el => el.value.length >= 8 ? '' : 'Password must be at least 8 characters.',
  terms: el => el.checked ? '' : 'You need to accept the terms to create an account.',
};

function validate(id) {
  const el = document.getElementById(id);
  const msg = checks[id](el);
  document.getElementById(id + '-error').textContent = msg;
  el.closest('.field').classList.toggle('invalid', !!msg);
  el.setAttribute('aria-invalid', msg ? 'true' : 'false');
  return !msg;
}

Object.keys(checks).forEach(id => {
  const el = document.getElementById(id);
  el.addEventListener('blur', () => { if (el.value || el.checked) validate(id); });
  el.addEventListener('input', () => { if (el.closest('.field').classList.contains('invalid')) validate(id); });
  el.addEventListener('change', () => { if (id === 'terms') validate(id); });
});

toggle.addEventListener('click', () => {
  const show = pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Hide' : 'Show';
  toggle.setAttribute('aria-pressed', String(show));
});

form.addEventListener('submit', e => {
  e.preventDefault();
  const results = Object.keys(checks).map(validate);
  const firstBad = Object.keys(checks).find((id, i) => !results[i]);
  if (firstBad) { document.getElementById(firstBad).focus(); return; }

  const btn = form.querySelector('.submit');
  btn.disabled = true;
  status.textContent = 'Creating your account…';
  // Placeholder: replace with a real request to your sign-up endpoint.
  setTimeout(() => {
    status.textContent = `Welcome to Fernleaf, ${document.getElementById('name').value.trim()}! 🌱`;
    btn.disabled = false;
    form.reset();
  }, 800);
});
