const form = document.getElementById('signup-form');
const fields = {
  email: document.getElementById('email'),
  password: document.getElementById('password'),
  confirm: document.getElementById('confirm'),
};
const status = document.getElementById('status');

function setError(name, message) {
  const input = fields[name];
  document.getElementById(`${name}-error`).textContent = message;
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
}

function validate() {
  const { email, password, confirm } = fields;
  const errors = {
    email: !email.value.trim()
      ? 'Enter your email.'
      : !email.validity.valid ? 'Enter a valid email address.' : '',
    password: password.value.length < 8 ? 'Password must be at least 8 characters.' : '',
    confirm: !confirm.value
      ? 'Confirm your password.'
      : confirm.value !== password.value ? 'Passwords do not match.' : '',
  };
  Object.entries(errors).forEach(([name, msg]) => setError(name, msg));
  return Object.values(errors).every((m) => !m);
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  status.textContent = '';
  if (!validate()) {
    form.querySelector('[aria-invalid=true]')?.focus();
    return;
  }
  const data = {
    email: fields.email.value.trim(),
    weeklyRecipes: document.getElementById('weekly').checked,
  };
  // TODO: send `data` plus the password to your backend, e.g.
  // fetch('/api/signup', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ ...data, password: fields.password.value }) })
  console.log('Sign-up ready to submit:', data);
  status.textContent = 'Account created! (demo – no backend connected yet)';
  form.reset();
});

// Clear an error as soon as the user fixes the field.
Object.keys(fields).forEach((name) =>
  fields[name].addEventListener('input', () => {
    if (fields[name].getAttribute('aria-invalid') === 'true') validate();
  })
);
