(() => {
  const form = document.getElementById('login-form');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const emailErr = document.getElementById('email-error');
  const passwordErr = document.getElementById('password-error');
  const status = document.getElementById('status');
  const toggle = document.getElementById('toggle-pw');

  const setError = (input, el, msg) => {
    el.textContent = msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) input.setAttribute('aria-describedby', el.id);
    else input.removeAttribute('aria-describedby');
  };

  const setStatus = (msg, kind = '') => {
    status.textContent = msg;
    status.className = 'status' + (kind ? ' ' + kind : '');
  };

  const validate = () => {
    let ok = true;
    const e = email.value.trim();
    if (!e) { setError(email, emailErr, 'Enter your email.'); ok = false; }
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { setError(email, emailErr, 'Enter a valid email address.'); ok = false; }
    else setError(email, emailErr, '');

    if (!password.value) { setError(password, passwordErr, 'Enter your password.'); ok = false; }
    else if (password.value.length < 8) { setError(password, passwordErr, 'Password must be at least 8 characters.'); ok = false; }
    else setError(password, passwordErr, '');
    return ok;
  };

  toggle.addEventListener('click', () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });

  email.addEventListener('blur', () => email.value && validate());

  // Placeholder: replace with a real API call.
  const signIn = (payload) =>
    new Promise((resolve) => setTimeout(() => resolve({ ok: true, payload }), 700));

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    setStatus('');
    if (!validate()) {
      (email.getAttribute('aria-invalid') === 'true' ? email : password).focus();
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    setStatus('Logging in…');
    try {
      await signIn({ email: email.value.trim(), password: password.value });
      setStatus('Logged in. Welcome back!', 'ok');
    } catch {
      setStatus('Something went wrong. Please try again.', 'error-msg');
    } finally {
      btn.disabled = false;
    }
  });

  document.querySelectorAll('.social-btn').forEach((b) =>
    b.addEventListener('click', () => {
      // Placeholder: start the OAuth flow for b.dataset.provider here.
      setStatus(`Continuing with ${b.dataset.provider}…`);
    })
  );

  document.getElementById('forgot').addEventListener('click', (e) => { e.preventDefault(); setStatus('Password reset is not wired up yet.'); });
  document.getElementById('signup').addEventListener('click', (e) => { e.preventDefault(); setStatus('Sign up is not wired up yet.'); });
})();
