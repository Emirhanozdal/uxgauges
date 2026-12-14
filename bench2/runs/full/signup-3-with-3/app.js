const form = document.getElementById('signup-form');
const status = document.getElementById('status');
const fields = {
  email: document.getElementById('email'),
  password: document.getElementById('password'),
  confirm: document.getElementById('confirm'),
};

function validate() {
  const errors = {};
  const { email, password, confirm } = fields;
  if (!email.value.trim()) errors.email = 'Enter your email address.';
  else if (!email.validity.valid) errors.email = 'Enter a valid email, like name@example.com.';
  if (!password.value) errors.password = 'Choose a password.';
  else if (password.value.length < 8) errors.password = 'Password must be at least 8 characters.';
  if (!confirm.value) errors.confirm = 'Re-enter your password.';
  else if (confirm.value !== password.value) errors.confirm = 'Passwords don’t match.';
  return errors;
}

function show(errors) {
  for (const [name, input] of Object.entries(fields)) {
    const msg = errors[name] || '';
    document.getElementById(name + '-error').textContent = msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  status.textContent = '';
  const errors = validate();
  show(errors);
  const first = Object.keys(errors)[0];
  if (first) { fields[first].focus(); return; }

  const data = {
    email: fields.email.value.trim(),
    password: fields.password.value,
    weeklyRecipes: form.weekly.checked,
  };
  // TODO: send `data` to your backend, e.g. fetch('/api/signup', {...})
  console.log('Sign up (password omitted):', { ...data, password: undefined });
  status.textContent = 'Account created! Welcome to Pantry Notes.';
  form.reset();
});

// Clear an error as soon as the user fixes that field.
for (const input of Object.values(fields)) {
  input.addEventListener('input', () => {
    if (input.getAttribute('aria-invalid') === 'true') show(validate());
  });
}
