const form = document.getElementById('signup');
const success = document.getElementById('success');

const rules = {
  name: v => v.trim().length < 2 ? 'Please enter your full name.' : '',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter a valid email address, like you@example.com.',
  phone: v => {
    const digits = v.replace(/\D/g, '');
    return /^[+\d\s().-]+$/.test(v.trim()) && digits.length >= 7 && digits.length <= 15
      ? '' : 'Enter a valid phone number (7–15 digits).';
  },
  password: v => v.length < 8 ? 'Password must be at least 8 characters.' : ''
};

function setError(id, msg) {
  const input = document.getElementById(id);
  const err = document.getElementById(id === 'password' ? 'pw-err' : id + '-err');
  err.textContent = msg;
  if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
}

function validateField(id) {
  const msg = rules[id](document.getElementById(id).value);
  setError(id, msg);
  return !msg;
}

function validateTrack() {
  const chosen = form.querySelector('input[name="track"]:checked');
  document.getElementById('track-err').textContent = chosen ? '' : 'Please choose a track.';
  return !!chosen;
}

Object.keys(rules).forEach(id => {
  const el = document.getElementById(id);
  el.addEventListener('blur', () => validateField(id));
  el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') validateField(id); });
});
form.querySelectorAll('input[name="track"]').forEach(r => r.addEventListener('change', validateTrack));

const toggle = document.getElementById('toggle');
toggle.addEventListener('click', () => {
  const pw = document.getElementById('password');
  const show = pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Hide' : 'Show';
  toggle.setAttribute('aria-pressed', String(show));
});

form.addEventListener('submit', e => {
  e.preventDefault();
  const results = Object.keys(rules).map(validateField);
  results.push(validateTrack());
  if (results.includes(false)) {
    const first = form.querySelector('[aria-invalid="true"]') || form.querySelector('input[name="track"]');
    first.focus();
    return;
  }
  // Demo only: replace with a real POST to your backend. Never store passwords client-side.
  document.getElementById('success-name').textContent = form.name.value.trim();
  document.getElementById('success-email').textContent = form.email.value.trim();
  document.getElementById('success-track').textContent = form.querySelector('input[name="track"]:checked').value;
  form.hidden = true;
  success.hidden = false;
  success.focus();
});
