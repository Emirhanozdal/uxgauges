const form = document.getElementById('signup');
const $ = id => document.getElementById(id);

const rules = {
  name: v => v.trim() ? '' : 'Please enter your name.',
  email: v => !v.trim() ? 'Please enter your email.'
    : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Enter a valid email address, like you@example.com.',
  password: v => v.length >= 8 ? '' : 'Password must be at least 8 characters.',
  terms: () => $('terms').checked ? '' : 'You need to accept the terms to create an account.',
};

function check(id) {
  const el = $(id);
  const msg = rules[id](el.value);
  $(id + '-err').textContent = msg;
  el.closest('.field').classList.toggle('invalid', !!msg);
  el.setAttribute('aria-invalid', msg ? 'true' : 'false');
  return !msg;
}

Object.keys(rules).forEach(id => {
  $(id).addEventListener('blur', () => id !== 'terms' && check(id));
  $(id).addEventListener('input', () => $(id + '-err').textContent && check(id));
  if (id === 'terms') $(id).addEventListener('change', () => check(id));
});

$('toggle').addEventListener('click', e => {
  const show = $('password').type === 'password';
  $('password').type = show ? 'text' : 'password';
  e.target.textContent = show ? 'Hide' : 'Show';
  e.target.setAttribute('aria-pressed', show);
});

form.addEventListener('submit', e => {
  e.preventDefault();
  const results = Object.keys(rules).map(check);
  const firstBad = Object.keys(rules)[results.indexOf(false)];
  if (firstBad) return $(firstBad).focus();
  const btn = form.querySelector('.primary');
  btn.disabled = true;
  $('status').textContent = 'Creating your account…';
  // TODO: replace with a real API call
  setTimeout(() => {
    $('status').textContent = `Welcome to Fernleaf, ${$('name').value.trim()}! 🌱`;
    form.reset();
    btn.disabled = false;
  }, 800);
});
