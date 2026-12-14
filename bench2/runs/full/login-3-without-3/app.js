(() => {
  const form = document.getElementById('login-form');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const emailError = document.getElementById('email-error');
  const passwordError = document.getElementById('password-error');
  const status = document.getElementById('status');
  const submit = document.getElementById('submit');
  const toggle = document.getElementById('toggle-pw');

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setError(input, el, message) {
    el.textContent = message;
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  function validate() {
    const emailMsg = !email.value.trim()
      ? 'Enter your email.'
      : !EMAIL_RE.test(email.value.trim()) ? 'Enter a valid email address.' : '';
    const pwMsg = !password.value
      ? 'Enter your password.'
      : password.value.length < 8 ? 'Password must be at least 8 characters.' : '';
    setError(email, emailError, emailMsg);
    setError(password, passwordError, pwMsg);
    if (emailMsg) email.focus();
    else if (pwMsg) password.focus();
    return !emailMsg && !pwMsg;
  }

  function showStatus(message, ok = false) {
    status.textContent = message;
    status.classList.toggle('success', ok);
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

  // TODO: replace with a real call to your auth backend.
  async function login(credentials) {
    await new Promise((r) => setTimeout(r, 800));
    return { ok: true };
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showStatus('');
    if (!validate()) return;

    submit.disabled = true;
    submit.textContent = 'Logging in…';
    try {
      const res = await login({ email: email.value.trim(), password: password.value });
      if (res.ok) showStatus('Welcome back! Redirecting…', true);
      else showStatus('Incorrect email or password.');
    } catch {
      showStatus('Something went wrong. Please try again.');
    } finally {
      submit.disabled = false;
      submit.textContent = 'Log in';
    }
  });

  // TODO: wire these to real OAuth flows (Google Identity Services / Sign in with Apple).
  document.querySelectorAll('[data-provider]').forEach((btn) => {
    btn.addEventListener('click', () => {
      showStatus(`${btn.dataset.provider} sign-in isn't connected yet.`);
    });
  });

  document.getElementById('forgot').addEventListener('click', (e) => {
    e.preventDefault();
    showStatus('Password reset isn\'t connected yet.');
  });
  document.getElementById('signup').addEventListener('click', (e) => {
    e.preventDefault();
    showStatus('Sign-up isn\'t connected yet.');
  });
})();
