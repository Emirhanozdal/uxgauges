(function () {
  const form = document.getElementById('login-form');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const emailErr = document.getElementById('email-error');
  const pwErr = document.getElementById('password-error');
  const formErr = document.getElementById('form-error');
  const status = document.getElementById('status');
  const submit = document.getElementById('submit');
  const toggle = document.getElementById('toggle-pw');

  function setError(input, el, msg) {
    el.textContent = msg;
    if (msg) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  function validate() {
    let first = null;
    const e = email.value.trim();
    if (!e) setError(email, emailErr, 'Enter your email address.');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) setError(email, emailErr, 'Enter a valid email, like name@example.com.');
    else setError(email, emailErr, '');
    if (emailErr.textContent) first = email;

    if (!password.value) setError(password, pwErr, 'Enter your password.');
    else setError(password, pwErr, '');
    if (!first && pwErr.textContent) first = password;

    return first;
  }

  toggle.addEventListener('click', function () {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    toggle.setAttribute('aria-pressed', String(show));
  });

  email.addEventListener('input', function () { if (emailErr.textContent) validate(); });
  password.addEventListener('input', function () { if (pwErr.textContent) validate(); });

  form.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    formErr.textContent = '';
    const invalid = validate();
    if (invalid) { invalid.focus(); return; }

    submit.disabled = true;
    status.textContent = 'Logging in…';
    try {
      // TODO: replace with your real authentication call, e.g.
      // await fetch('/api/login', { method: 'POST', headers: {'Content-Type':'application/json'},
      //   body: JSON.stringify({ email: email.value.trim(), password: password.value }) });
      await new Promise(function (r) { setTimeout(r, 600); });
      status.textContent = 'Logged in! Redirecting…';
    } catch (err) {
      status.textContent = '';
      formErr.textContent = 'Something went wrong. Check your details and try again.';
    } finally {
      submit.disabled = false;
    }
  });

  document.querySelectorAll('.social-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      // TODO: start the real OAuth flow for btn.dataset.provider.
      status.textContent = 'Continuing with ' + btn.dataset.provider + '…';
    });
  });

  document.getElementById('forgot').addEventListener('click', function (ev) {
    ev.preventDefault();
    // TODO: route to your password reset page.
  });
})();
