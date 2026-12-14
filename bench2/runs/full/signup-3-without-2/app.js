(function () {
  var form = document.getElementById('signup-form');
  var email = document.getElementById('email');
  var password = document.getElementById('password');
  var confirmPw = document.getElementById('confirm');
  var weekly = document.getElementById('weekly');
  var status = document.getElementById('status');

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setError(input, message) {
    var el = document.getElementById(input.id + '-error');
    el.textContent = message;
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    return !message;
  }

  function checkEmail() {
    var v = email.value.trim();
    if (!v) return setError(email, 'Enter your email address.');
    if (!EMAIL_RE.test(v)) return setError(email, 'Enter a valid email address.');
    return setError(email, '');
  }

  function checkPassword() {
    var v = password.value;
    if (!v) return setError(password, 'Choose a password.');
    if (v.length < 8) return setError(password, 'Password must be at least 8 characters.');
    return setError(password, '');
  }

  function checkConfirm() {
    if (!confirmPw.value) return setError(confirmPw, 'Confirm your password.');
    if (confirmPw.value !== password.value) return setError(confirmPw, 'Passwords do not match.');
    return setError(confirmPw, '');
  }

  // Validate a field on blur; once flagged, re-validate as the user types.
  [[email, checkEmail], [password, checkPassword], [confirmPw, checkConfirm]].forEach(function (p) {
    p[0].addEventListener('blur', p[1]);
    p[0].addEventListener('input', function () {
      if (p[0].hasAttribute('aria-invalid')) p[1]();
    });
  });
  password.addEventListener('input', function () {
    if (confirmPw.value) checkConfirm();
  });

  // Show / hide password toggles
  document.querySelectorAll('.toggle').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var input = document.getElementById(btn.dataset.target);
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Hide' : 'Show';
      btn.setAttribute('aria-label', (show ? 'Hide ' : 'Show ') +
        (input === confirmPw ? 'confirm password' : 'password'));
    });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.textContent = '';

    var results = [checkEmail(), checkPassword(), checkConfirm()];
    if (results.indexOf(false) !== -1) {
      form.querySelector('[aria-invalid="true"]').focus();
      return;
    }

    var payload = {
      email: email.value.trim(),
      password: password.value,
      weeklyRecipes: weekly.checked
    };

    // TODO: replace with a real request to your backend, e.g.:
    // fetch('/api/signup', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify(payload)
    // });
    void payload;

    status.textContent = 'Account created! Welcome to Pantry Notes.';
    form.reset();
  });
})();
