(function () {
  var form = document.getElementById('login');
  var staffId = document.getElementById('staffId');
  var password = document.getElementById('password');
  var toggle = document.getElementById('toggle');
  var submit = document.getElementById('submit');
  var banner = document.getElementById('error');

  toggle.addEventListener('click', function () {
    var show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
  });

  function setError(input, msg) {
    var el = document.getElementById(input.id + '-err');
    el.textContent = msg;
    el.hidden = !msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) input.setAttribute('aria-describedby', el.id);
    else input.removeAttribute('aria-describedby');
    return !msg;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    banner.hidden = true;
    var okId = setError(staffId, staffId.value.trim() ? '' : 'Enter your staff ID.');
    var okPw = setError(password, password.value ? '' : 'Enter your password.');
    if (!okId) return staffId.focus();
    if (!okPw) return password.focus();

    submit.disabled = true;
    submit.textContent = 'Signing in…';

    // TODO: replace with a real authentication request to the portal backend.
    // e.g. fetch('/api/login', { method: 'POST', credentials: 'same-origin', ... })
    setTimeout(function () {
      submit.disabled = false;
      submit.textContent = 'Sign in';
      banner.textContent = 'Sign-in is not connected to a server yet.';
      banner.hidden = false;
    }, 600);
  });
})();
