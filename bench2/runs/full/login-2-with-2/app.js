(() => {
  const form = document.getElementById('login-form');
  const staffId = document.getElementById('staff-id');
  const password = document.getElementById('password');
  const toggle = document.getElementById('toggle-pw');
  const caps = document.getElementById('caps-warning');
  const formError = document.getElementById('form-error');
  const submit = document.getElementById('submit');

  function setError(input, message) {
    const el = document.getElementById(input.id + '-error');
    el.textContent = message || '';
    el.hidden = !message;
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function validate() {
    let first = null;
    if (!staffId.value.trim()) {
      setError(staffId, 'Enter your staff ID.');
      first = first || staffId;
    } else setError(staffId, '');
    if (!password.value) {
      setError(password, 'Enter your password.');
      first = first || password;
    } else setError(password, '');
    return first;
  }

  toggle.addEventListener('click', () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
  });

  password.addEventListener('keyup', (e) => {
    caps.hidden = !(e.getModifierState && e.getModifierState('CapsLock'));
  });
  password.addEventListener('blur', () => { caps.hidden = true; });

  // Clear a field's error as soon as the user fixes it.
  [staffId, password].forEach((input) =>
    input.addEventListener('input', () => {
      if (input.value) setError(input, '');
    })
  );

  /*
   * TODO: replace with the real authentication call.
   * Must resolve { ok: true } on success or { ok: false } on failure.
   * Until a backend exists, this always fails so no fake "login" is possible.
   */
  async function authenticate(/* id, pw */) {
    await new Promise((r) => setTimeout(r, 400));
    return { ok: false };
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formError.hidden = true;

    const invalid = validate();
    if (invalid) { invalid.focus(); return; }

    submit.disabled = true;
    submit.textContent = 'Signing in…';
    try {
      const res = await authenticate(staffId.value.trim(), password.value);
      if (res.ok) {
        window.location.href = 'dashboard.html'; // TODO: real landing page
        return;
      }
      // Deliberately generic: don't reveal whether the ID or password was wrong.
      formError.textContent = 'Staff ID or password is incorrect. Check both and try again.';
    } catch {
      formError.textContent = 'We couldn’t reach the sign-in service. Try again in a moment.';
    }
    formError.hidden = false;
    password.value = '';
    submit.disabled = false;
    submit.textContent = 'Sign in';
    password.focus();
  });
})();
