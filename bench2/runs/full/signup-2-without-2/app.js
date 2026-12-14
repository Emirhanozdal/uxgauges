const form = document.getElementById('signup');
const pw = document.getElementById('password');

document.getElementById('toggle-pw').addEventListener('click', (e) => {
  const show = pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  e.target.textContent = show ? 'Hide' : 'Show';
  e.target.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
});

const rules = {
  name: (v) => (v.trim().length < 2 ? 'Please enter your full name.' : ''),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter a valid email address.'),
  phone: (v) => {
    const digits = v.replace(/\D/g, '');
    return /^[\d\s()+\-.]+$/.test(v) && digits.length >= 7 && digits.length <= 15
      ? '' : 'Enter a valid phone number (7–15 digits).';
  },
  password: (v) => (v.length < 8 ? 'Password must be at least 8 characters.' : ''),
};

function setError(field, msg) {
  document.getElementById(field + '-error').textContent = msg;
  const input = form.elements[field];
  if (input && input.setAttribute) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
}

function validateField(field) {
  const msg = rules[field](form.elements[field].value);
  setError(field, msg);
  return !msg;
}

Object.keys(rules).forEach((f) => form.elements[f].addEventListener('blur', () => validateField(f)));

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const results = Object.keys(rules).map(validateField);
  const track = form.elements.track.value;
  document.getElementById('track-error').textContent = track ? '' : 'Please choose a track.';
  if (!track) results.push(false);

  if (results.includes(false)) {
    const first = form.querySelector('[aria-invalid="true"]') || form.querySelector('input[name="track"]');
    first.focus();
    return;
  }

  // Never send/store the password client-side here; hook up your backend below.
  const data = {
    name: form.elements.name.value.trim(),
    email: form.elements.email.value.trim(),
    phone: form.elements.phone.value.trim(),
    track,
  };
  // TODO: POST { ...data, password: pw.value } to your registration endpoint over HTTPS.

  form.hidden = true;
  document.getElementById('success-msg').textContent =
    `Thanks, ${data.name.split(' ')[0]}! We'll email ${data.email} with details for the ${track} track.`;
  document.getElementById('success').hidden = false;
});
