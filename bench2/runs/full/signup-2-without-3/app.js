const form = document.getElementById('signup');
const success = document.getElementById('success');

const rules = {
  name: v => v.trim().length >= 2 || 'Please enter your full name.',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) || 'Enter a valid email address.',
  phone: v => /^\+?[\d\s().-]{7,20}$/.test(v.trim()) && v.replace(/\D/g, '').length >= 7
    || 'Enter a valid phone number.',
  track: v => !!v || 'Please choose a track.',
  password: v => v.length >= 8 || 'Password must be at least 8 characters.',
};

function getValue(field) {
  if (field === 'track') {
    const checked = form.querySelector('input[name="track"]:checked');
    return checked ? checked.value : '';
  }
  return form.elements[field].value;
}

function validateField(field) {
  const result = rules[field](getValue(field));
  const msg = result === true ? '' : result;
  document.getElementById(`${field}-error`).textContent = msg;
  if (field !== 'track') form.elements[field].setAttribute('aria-invalid', msg ? 'true' : 'false');
  return !msg;
}

Object.keys(rules).forEach(field => {
  const els = form.querySelectorAll(`[name="${field}"]`);
  els.forEach(el => {
    el.addEventListener('blur', () => { if (field !== 'track') validateField(field); });
    el.addEventListener('input', () => {
      if (el.getAttribute('aria-invalid') === 'true') validateField(field);
    });
    el.addEventListener('change', () => { if (field === 'track') validateField(field); });
  });
});

document.getElementById('toggle-pw').addEventListener('click', e => {
  const pw = form.elements.password;
  const show = pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  e.target.textContent = show ? 'Hide' : 'Show';
  e.target.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
});

form.addEventListener('submit', e => {
  e.preventDefault();
  const results = Object.keys(rules).map(validateField);
  if (results.includes(false)) {
    const firstBad = Object.keys(rules).find(f => document.getElementById(`${f}-error`).textContent);
    const target = form.querySelector(`[name="${firstBad}"]`);
    if (target) target.focus();
    return;
  }

  // Never store or log the password. Replace this with a real POST to your backend over HTTPS.
  const data = {
    name: form.elements.name.value.trim(),
    email: form.elements.email.value.trim(),
    phone: form.elements.phone.value.trim(),
    track: getValue('track'),
  };

  form.hidden = true;
  document.getElementById('success-msg').textContent =
    `Thanks, ${data.name.split(' ')[0]}! You're registered for the ${data.track} track. ` +
    `We'll send details to ${data.email}.`;
  success.hidden = false;
});
