(function () {
  var form = document.getElementById('login-form');
  var staffId = document.getElementById('staff-id');
  var password = document.getElementById('password');
  var toggle = document.getElementById('toggle-pw');
  var submit = document.getElementById('submit');
  var banner = document.getElementById('error');

  toggle.addEventListener('click', function () {
    var show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
  });

  function setError(input, msg) {
    var el = document.getElementById(input.id + '-error');
    el.textContent = msg || '';
    el.hidden = !msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) input.setAttribute('aria-describedby', el.id);
    else input.removeAttribute('aria-describedby');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    banner.hidden = true;

    var id = staffId.value.trim();
    setError(staffId, id ? '' : 'Enter your staff ID.');
    setError(password, password.value ? '' : 'Enter your password.');
    if (!id) return staffId.focus();
    if (!password.value) return password.focus();

    submit.disabled = true;
    submit.textContent = 'Signing in…';

    // TODO: replace with a real call to the authentication endpoint.
    // Credentials must be sent over HTTPS only; never log or store the password.
    setTimeout(function () {
      submit.disabled = false;
      submit.textContent = 'Sign in';
      banner.textContent = 'Sign-in isn’t connected to a server yet. Hook up the authentication endpoint in app.js.';
      banner.hidden = false;
    }, 600);
  });
})();
