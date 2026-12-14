(function () {
  var form = document.getElementById('signup-form');
  var email = document.getElementById('email');
  var password = document.getElementById('password');
  var confirm = document.getElementById('confirm');
  var status = document.getElementById('status');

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
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return setError(email, 'Enter a valid email, like name@example.com.');
    return setError(email, '');
  }

  function checkPassword() {
    if (!password.value) return setError(password, 'Create a password.');
    if (password.value.length < 8) return setError(password, 'Password must be at least 8 characters.');
    return setError(password, '');
  }

  function checkConfirm() {
    if (!confirm.value) return setError(confirm, 'Re-enter your password.');
    if (confirm.value !== password.value) return setError(confirm, 'Passwords don’t match.');
    return setError(confirm, '');
  }

  // Validate on leaving a field; re-check live once an error is showing.
  [[email, checkEmail], [password, checkPassword], [confirm, checkConfirm]].forEach(function (p) {
    p[0].addEventListener('blur', p[1]);
    p[0].addEventListener('input', function () {
      if (p[0].getAttribute('aria-invalid')) p[1]();
    });
  });
  password.addEventListener('input', function () {
    if (confirm.value) checkConfirm();
  });

  document.querySelectorAll('.toggle').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var input = document.getElementById(btn.dataset.target);
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Hide' : 'Show';
      btn.setAttribute('aria-label', (show ? 'Hide ' : 'Show ') + (input === password ? 'password' : 'confirm password'));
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
    var data = {
      email: email.value.trim(),
      password: password.value,
      weeklyRecipes: document.getElementById('weekly').checked
    };
    // TODO: send `data` to your sign-up endpoint, e.g.
    // fetch('/api/signup', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data) })
    status.textContent = 'Account created! Welcome to Pantry Notes.';
  });
})();
