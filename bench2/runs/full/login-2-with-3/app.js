(function () {
  const form = document.getElementById('login-form');
  const staffId = document.getElementById('staff-id');
  const password = document.getElementById('password');
  const toggle = document.getElementById('toggle-password');
  const submit = document.getElementById('submit');
  const formError = document.getElementById('form-error');

  // Replace with the real authentication endpoint.
  const LOGIN_URL = '/api/login';

  toggle.addEventListener('click', () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
  });

  function setFieldError(input, message) {
    const el = document.getElementById(input.id + '-error');
    el.textContent = message;
    el.hidden = !message;
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function validate() {
    let first = null;
    if (!staffId.value.trim()) {
      setFieldError(staffId, 'Enter your staff ID.');
      first = first || staffId;
    } else setFieldError(staffId, '');

    if (!password.value) {
      setFieldError(password, 'Enter your password.');
      first = first || password;
    } else setFieldError(password, '');

    return first;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formError.hidden = true;

    const invalid = validate();
    if (invalid) { invalid.focus(); return; }

    submit.disabled = true;
    submit.textContent = 'Signing in…';
    try {
      const res = await fetch(LOGIN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          staffId: staffId.value.trim(),
          password: password.value
        })
      });
      if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? 'auth' : 'server');
      window.location.href = '/dashboard';
    } catch (err) {
      formError.textContent = err.message === 'auth'
        ? 'Staff ID or password is incorrect. Check both and try again.'
        : "We couldn't sign you in right now. Try again, or contact IT support if this continues.";
      formError.hidden = false;
      password.value = '';
      password.focus();
    } finally {
      submit.disabled = false;
      submit.textContent = 'Sign in';
    }
  });
})();
