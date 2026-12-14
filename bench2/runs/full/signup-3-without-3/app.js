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
  for (const name in errors) setError(name, errors[name]);
  return Object.values(errors).every((e) => !e);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  status.textContent = '';
  if (!validate()) {
    form.querySelector('[aria-invalid="true"]').focus();
    return;
  }

  const data = {
    email: fields.email.value.trim(),
    password: fields.password.value,
    weeklyRecipes: document.getElementById('weekly').checked,
  };

  // TODO: send `data` to your backend, e.g.
  // fetch('/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
  console.log('Signup ready to submit:', { ...data, password: '••••••••' });
  status.textContent = 'Account created! (demo – no server connected yet)';
  form.reset();
});

// Clear a field's error as the user corrects it.
for (const name in fields) {
  fields[name].addEventListener('input', () => setError(name, ''));
}
