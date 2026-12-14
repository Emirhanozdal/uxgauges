(function () {
  const form = document.getElementById('login-form');
  const idInput = document.getElementById('staff-id');
  const pwInput = document.getElementById('password');
  const idErr = document.getElementById('staff-id-error');
  const pwErr = document.getElementById('password-error');
  const banner = document.getElementById('error');
  const submit = document.getElementById('submit');
  const toggle = document.getElementById('toggle-pw');

  // Set this to your authentication endpoint.
  const AUTH_URL = '/api/login';

  toggle.addEventListener('click', function () {
    const show = pwInput.type === 'password';
    pwInput.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
  });

  function setError(input, el, msg) {
    el.textContent = msg;
    el.hidden = !msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) input.setAttribute('aria-describedby', el.id);
    else input.removeAttribute('aria-describedby');
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    banner.hidden = true;
    const staffId = idInput.value.trim();
    const password = pwInput.value;

    setError(idInput, idErr, staffId ? '' : 'Enter your staff ID.');
    setError(pwInput, pwErr, password ? '' : 'Enter your password.');
    if (!staffId) return idInput.focus();
    if (!password) return pwInput.focus();

    submit.disabled = true;
    submit.textContent = 'Signing in…';
    try {
      const res = await fetch(AUTH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ staffId: staffId, password: password })
      });
      if (!res.ok) {
        throw new Error(res.status === 401
          ? 'Staff ID or password is incorrect.'
          : 'Sign-in is unavailable right now. Please try again.');
      }
      window.location.href = '/';
    } catch (err) {
      banner.textContent = err instanceof TypeError
        ? 'Could not reach the server. Check your connection and try again.'
        : err.message;
      banner.hidden = false;
      pwInput.value = '';
      pwInput.focus();
    } finally {
      submit.disabled = false;
      submit.textContent = 'Sign in';
    }
  });
})();
