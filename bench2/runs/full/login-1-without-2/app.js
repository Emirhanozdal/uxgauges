(function () {
  const form = document.getElementById('login-form');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const remember = document.getElementById('remember');
  const submit = document.getElementById('submit');
  const formError = document.getElementById('form-error');
  const toggle = document.getElementById('toggle-pw');

  // Prefill email if the user previously chose "remember me" (email only, never the password).
  const saved = localStorage.getItem('ledgerly.email');
  if (saved) { email.value = saved; remember.checked = true; password.focus(); }

  toggle.addEventListener('click', () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });

  function setError(input, msg) {
    document.getElementById(input.id + '-error').textContent = msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }

  function validate() {
    let ok = true;
    const v = email.value.trim();
    if (!v) { setError(email, 'Enter your email address.'); ok = false; }
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { setError(email, 'Enter a valid email address.'); ok = false; }
    else setError(email, '');

    if (!password.value) { setError(password, 'Enter your password.'); ok = false; }
    else setError(password, '');
    return ok;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formError.textContent = '';
    if (!validate()) {
      (form.querySelector('[aria-invalid="true"]') || email).focus();
      return;
    }

    submit.disabled = true;
    submit.textContent = 'Signing in…';
    try {
      // TODO: replace with a real request, e.g.
      // const res = await fetch('/api/login', { method: 'POST', headers: {'Content-Type':'application/json'},
      //   body: JSON.stringify({ email: email.value.trim(), password: password.value, remember: remember.checked }) });
      await new Promise((r) => setTimeout(r, 600));

      if (remember.checked) localStorage.setItem('ledgerly.email', email.value.trim());
      else localStorage.removeItem('ledgerly.email');

      // window.location.href = '/dashboard';
      submit.textContent = 'Signed in ✓';
    } catch (err) {
      formError.textContent = 'Something went wrong. Please try again.';
      submit.textContent = 'Sign in';
      submit.disabled = false;
    }
  });
})();
