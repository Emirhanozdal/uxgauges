(function () {
  const form = document.getElementById('login-form');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const status = document.getElementById('form-status');
  const toggle = document.getElementById('toggle-pw');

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
    if (!password.value) setError(password, 'Enter your password.');
    else setError(password, '');
    return [email, password].find(i => i.hasAttribute('aria-invalid')) || null;
  }

  toggle.addEventListener('click', () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    toggle.setAttribute('aria-pressed', String(show));
  });

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    status.textContent = '';
    const invalid = validate();
    if (invalid) { invalid.focus(); return; }
    // TODO: replace with a real authentication request.
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Logging in…';
    setTimeout(() => {
      btn.disabled = false;
      btn.textContent = 'Log in';
      status.textContent = 'Demo only: connect this form to your backend to sign in.';
    }, 800);
  });

  [email, password].forEach(i => i.addEventListener('input', () => setError(i, '')));

  document.querySelectorAll('[data-provider]').forEach(btn => {
    btn.addEventListener('click', () => {
      // TODO: start the OAuth flow for btn.dataset.provider.
      status.textContent = 'Demo only: ' + btn.dataset.provider + ' sign-in is not connected yet.';
    });
  });
})();
