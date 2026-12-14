(function () {
  const form = document.getElementById('login-form');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const submit = document.getElementById('submit');
  const toggle = document.getElementById('toggle-pw');
  const formError = document.getElementById('form-error');

  function setError(input, message) {
    const el = document.getElementById(input.id + '-error');
    el.textContent = message;
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  function validate() {
    let first = null;
    const e = email.value.trim();
    if (!e) setError(email, 'Enter your email address.');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) setError(email, 'Enter a valid email, like name@example.com.');
    else setError(email, '');
    if (email.getAttribute('aria-invalid')) first = email;

    if (!password.value) setError(password, 'Enter your password.');
    else setError(password, '');
    if (!first && password.getAttribute('aria-invalid')) first = password;

    return first;
  }

  toggle.addEventListener('click', function () {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });

  [email, password].forEach(function (i) {
    i.addEventListener('input', function () { setError(i, ''); formError.textContent = ''; });
  });

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    formError.textContent = '';
    const invalid = validate();
    if (invalid) { invalid.focus(); return; }

    submit.disabled = true;
    submit.textContent = 'Logging in…';
    // TODO: replace with a real API call, e.g. fetch('/api/login', { method: 'POST', ... })
    setTimeout(function () {
      submit.disabled = false;
      submit.textContent = 'Log in';
      formError.textContent = 'Login is not connected to a backend yet.';
    }, 800);
  });

  document.querySelectorAll('[data-provider]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      // TODO: start the OAuth flow for btn.dataset.provider ("google" | "apple")
      formError.textContent = 'Continue with ' + (btn.dataset.provider === 'apple' ? 'Apple' : 'Google') + ' is not connected yet.';
    });
  });
})();
