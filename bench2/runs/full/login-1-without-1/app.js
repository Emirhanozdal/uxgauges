(function () {
  var form = document.getElementById('login-form');
  var email = document.getElementById('email');
  var password = document.getElementById('password');
  var remember = document.getElementById('remember');
  var formError = document.getElementById('form-error');
  var submit = document.getElementById('submit');
  var toggle = document.getElementById('toggle-pw');
  var KEY = 'ledgerly.rememberedEmail';

  // Prefill email if the user previously chose "remember me".
  try {
    var saved = localStorage.getItem(KEY);
    if (saved) { email.value = saved; remember.checked = true; }
  } catch (e) {}

  toggle.addEventListener('click', function () {
    var show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });

  function setError(input, text) {
    var msg = document.getElementById(input.id + '-msg');
    msg.textContent = text;
    input.setAttribute('aria-invalid', text ? 'true' : 'false');
    if (text) input.setAttribute('aria-describedby', msg.id);
    else input.removeAttribute('aria-describedby');
    return !text;
  }

  function validate() {
    var v = email.value.trim();
    var okEmail = setError(email,
      !v ? 'Enter your email address.' :
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Enter a valid email address.' : '');
    var okPw = setError(password, password.value ? '' : 'Enter your password.');
    if (!okEmail) email.focus(); else if (!okPw) password.focus();
    return okEmail && okPw;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    formError.hidden = true;
    if (!validate()) return;

    try {
      if (remember.checked) localStorage.setItem(KEY, email.value.trim());
      else localStorage.removeItem(KEY);
    } catch (err) {}

    submit.disabled = true;
    submit.textContent = 'Signing in…';

    // TODO: replace with a real request to your auth endpoint, e.g.
    // fetch('/api/login', { method: 'POST', headers: {'Content-Type':'application/json'},
    //   body: JSON.stringify({ email, password, remember }) })
    setTimeout(function () {
      submit.disabled = false;
      submit.textContent = 'Sign in';
      formError.textContent = 'Sign-in isn’t connected to a backend yet.';
      formError.hidden = false;
    }, 600);
  });
})();
