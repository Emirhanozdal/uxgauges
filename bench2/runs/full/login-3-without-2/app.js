(() => {
  const form = document.getElementById('login-form');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const emailError = document.getElementById('email-error');
  const passwordError = document.getElementById('password-error');
  const status = document.getElementById('form-status');
  const submit = document.getElementById('submit');
  const toggle = document.getElementById('toggle-pw');

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setError(input, el, message) {
    el.textContent = message;
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    input.setAttribute('aria-describedby', message ? el.id : '');
  }

  function validate() {
    const eMsg = !email.value.trim()
      ? 'Enter your email address.'
      : !EMAIL_RE.test(email.value.trim())
        ? 'Enter a valid email address.'
        : '';
    const pMsg = password.value ? '' : 'Enter your password.';
    setError(email, emailError, eMsg);
    setError(password, passwordError, pMsg);
    return !eMsg && !pMsg ? null : (eMsg ? email : password);
  }

  function showStatus(message, isError = false) {
    status.textContent = message;
    status.classList.toggle('is-error', isError);
  }

  toggle.addEventListener('click', () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    toggle.setAttribute('aria-pressed', String(show));
  });

  email.addEventListener('input', () => setError(email, emailError, ''));
  password.addEventListener('input', () => setError(password, passwordError, ''));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showStatus('');
    const invalid = validate();
    if (invalid) { invalid.focus(); return; }

    submit.disabled = true;
    submit.textContent = 'Logging in…';
    try {
      // TODO: replace with your real backend call, e.g.
      // const res = await fetch('/api/login', {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({ email: email.value.trim(), password: password.value }),
      // });
      // if (!res.ok) throw new Error('Incorrect email or password.');
      await new Promise((r) => setTimeout(r, 600));
      showStatus('Logged in (demo). Connect your backend in app.js.');
    } catch (err) {
      showStatus(err.message || 'Something went wrong. Try again.', true);
    } finally {
      submit.disabled = false;
      submit.textContent = 'Log in';
    }
  });

  document.querySelectorAll('[data-provider]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const provider = btn.dataset.provider === 'apple' ? 'Apple' : 'Google';
      // TODO: start the real OAuth flow for the provider here.
      showStatus(`${provider} sign-in isn't connected yet. Hook it up in app.js.`);
    });
  });

  document.getElementById('forgot').addEventListener('click', (e) => e.preventDefault());
  document.getElementById('signup').addEventListener('click', (e) => e.preventDefault());
})();
