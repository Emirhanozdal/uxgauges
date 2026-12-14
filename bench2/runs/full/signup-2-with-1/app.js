const form = document.getElementById('form');
const toggle = document.getElementById('toggle');
const pw = document.getElementById('password');

toggle.addEventListener('click', () => {
  const show = pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Hide' : 'Show';
  toggle.setAttribute('aria-pressed', String(show));
});

const rules = {
  name: v => v.trim().split(/\s+/).filter(Boolean).length >= 2 || 'Please enter your first and last name.',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) || 'Enter a valid email, like you@example.com.',
  phone: v => (/^\+?[\d\s().-]+$/.test(v.trim()) && v.replace(/\D/g, '').length >= 7 && v.replace(/\D/g, '').length <= 15)
    || 'Enter a valid phone number (7–15 digits).',
  password: v => v.length >= 8 || 'Password must be at least 8 characters.'
};

function setError(name, msg) {
  const err = document.getElementById(name + '-error');
  err.textContent = msg || '';
  const input = form.elements[name];
  if (input && input.setAttribute) {
    if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  }
}

function checkField(name) {
  const result = rules[name](form.elements[name].value);
  setError(name, result === true ? '' : result);
  return result === true;
}

Object.keys(rules).forEach(name => {
  const el = form.elements[name];
  el.addEventListener('blur', () => { if (el.value) checkField(name); });
  el.addEventListener('input', () => { if (el.getAttribute('aria-invalid')) checkField(name); });
});
form.querySelectorAll('input[name=track]').forEach(r =>
  r.addEventListener('change', () => setError('track', '')));

form.addEventListener('submit', e => {
  e.preventDefault();
  const invalid = Object.keys(rules).filter(n => !checkField(n));
  const track = form.elements.track.value;
  if (!track) {
    setError('track', 'Choose a track.');
    invalid.push('track');
  }
  if (invalid.length) {
    const first = invalid[0] === 'track' ? form.querySelector('input[name=track]') : form.elements[invalid[0]];
    first.focus();
    return;
  }
  // No backend yet: replace this with a fetch() to your registration endpoint.
  const first = form.elements.name.value.trim().split(/\s+/)[0];
  document.getElementById('success-msg').textContent =
    `Thanks, ${first}! We've saved your spot in the ${track} track and will email ${form.elements.email.value.trim()} with details.`;
  form.hidden = true;
  const s = document.getElementById('success');
  s.hidden = false;
  s.focus();
});
