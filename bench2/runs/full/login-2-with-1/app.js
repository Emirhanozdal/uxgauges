(function () {
  // Point this at the real authentication endpoint.
  var LOGIN_URL = '/api/login';
  var REDIRECT_URL = '/dashboard';

  var form = document.getElementById('login-form');
  var staffId = document.getElementById('staff-id');
  var password = document.getElementById('password');
  var toggle = document.getElementById('toggle-pw');
  var submit = document.getElementById('submit');
  var formError = document.getElementById('form-error');

  function setError(input, msg) {
    var el = document.getElementById(input.id + '-error');
    el.textContent = msg;
    el.hidden = !msg;
    if (msg) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  function showFormError(msg) {
    formError.textContent = msg;
    formError.hidden = !msg;
  }

  toggle.addEventListener('click', function () {
    var show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    showFormError('');
    var id = staffId.value.trim();
    setError(staffId, id ? '' : 'Enter your staff ID.');
    setError(password, password.value ? '' : 'Enter your password.');
    if (!id) return staffId.focus();
    if (!password.value) return password.focus();

    submit.disabled = true;
    submit.textContent = 'Signing in…';

    fetch(LOGIN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ staffId: id, password: password.value })
    }).then(function (res) {
      if (res.ok) { window.location.href = REDIRECT_URL; return; }
      // Generic message: don't reveal whether the ID or the password was wrong.
      showFormError(res.status === 401 || res.status === 403
        ? 'Staff ID or password is incorrect.'
        : 'Sign-in is unavailable right now. Please try again shortly.');
      password.value = '';
      password.focus();
    }).catch(function () {
      showFormError('Could not reach the server. Check your connection and try again.');
    }).then(function () {
      submit.disabled = false;
      submit.textContent = 'Sign in';
    });
  });
})();
