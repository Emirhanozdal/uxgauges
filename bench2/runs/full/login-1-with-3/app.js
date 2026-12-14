(function () {
  var form = document.getElementById('login-form');
  var email = document.getElementById('email');
  var pw = document.getElementById('password');
  var remember = document.getElementById('remember');
  var submit = document.getElementById('submit');
  var formError = document.getElementById('form-error');
  var toggle = document.getElementById('toggle-pw');

  // Prefill email if the user previously chose "remember me" (email only, never the password).
  try {
    var saved = localStorage.getItem('ledgerly.email');
    if (saved) { email.value = saved; remember.checked = true; pw.focus(); }
  } catch (e) {}

  toggle.addEventListener('click', function () {
    var show = pw.type === 'password';
    pw.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });

  function setError(input, msg) {
    var el = document.getElementById(input.id + '-error');
    if (msg) {
      el.textContent = msg; el.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', el.id);
    } else {
      el.hidden = true; input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby');
    }
    return !msg;
  }

  function validate() {
    var v = email.value.trim();
    var okE = setError(email, !v ? 'Enter your email address.' :
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Enter a valid email address, like name@company.com.' : '');
    var okP = setError(pw, pw.value ? '' : 'Enter your password.');
    if (!okE) email.focus(); else if (!okP) pw.focus();
    return okE && okP;
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    formError.hidden = true;
    if (!validate()) return;

    try {
      if (remember.checked) localStorage.setItem('ledgerly.email', email.value.trim());
      else localStorage.removeItem('ledgerly.email');
    } catch (e) {}

    submit.disabled = true;
    submit.textContent = 'Signing in…';

    // TODO: replace with a real request, e.g. fetch('/api/login', {method:'POST', body: ...}).
    setTimeout(function () {
      submit.disabled = false;
      submit.textContent = 'Sign in';
      formError.textContent = 'Sign-in is not connected to a backend yet. Wire up app.js to your auth API.';
      formError.hidden = false;
    }, 600);
  });
})();
