(() => {
  const form = document.getElementById('signup-form');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const confirm = document.getElementById('confirm');
  const status = document.getElementById('status');

  const errorEl = (input) => document.getElementById(input.id + '-error');

  function setError(input, message) {
    errorEl(input).textContent = message;
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    return !message;
  }

  const validators = {
    email() {
      const v = email.value.trim();
      if (!v) return setError(email, 'Enter your email address.');
      if (!email.validity.valid) return setError(email, 'Enter a valid email, like name@example.com.');
      return setError(email, '');
    },
    password() {
      if (!password.value) return setError(password, 'Create a password.');
      if (password.value.length < 8) return setError(password, 'Password must be at least 8 characters.');
      return setError(password, '');
    },
    confirm() {
      if (!confirm.value) return setError(confirm, 'Re-enter your password.');
      if (confirm.value !== password.value) return setError(confirm, 'Passwords don’t match.');
      return setError(confirm, '');
    },
  };

  // Validate a field when the user leaves it; re-validate live once it has an error.
  [email, password, confirm].forEach((input) => {
    input.addEventListener('blur', () => validators[input.id]());
    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid')) validators[input.id]();
      if (input === password && confirm.value) validators.confirm();
    });
  });

  document.querySelectorAll('.toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Hide' : 'Show';
      btn.setAttribute('aria-pressed', String(show));
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    status.textContent = '';
    const results = [validators.email(), validators.password(), validators.confirm()];
    if (results.every(Boolean)) {
      const data = {
        email: email.value.trim(),
        password: password.value,
        weeklyRecipes: form.weekly.checked,
      };
      // TODO: send `data` to your backend, e.g. fetch('/api/signup', { method: 'POST', ... })
      console.log('Ready to submit', { ...data, password: '••••••••' });
      status.textContent = 'Account created. Welcome to Pantry Notes!';
    } else {
      [email, password, confirm].find((i) => i.getAttribute('aria-invalid')).focus();
    }
  });
})();
