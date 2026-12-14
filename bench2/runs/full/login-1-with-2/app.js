(function () {
  const form = document.getElementById('login-form');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const toggle = document.getElementById('toggle-pw');
  const submit = document.getElementById('submit');
  const formError = document.getElementById('form-error');

  toggle.addEventListener('click', () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
  });

  function setError(input, message) {
    const el = document.getElementById(input.id + '-error');
    el.textContent = message;
    el.hidden = !message;
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function validate() {
    let first = null;
    const em = email.value.trim();
    if (!em) setError(email, 'Enter your email address.');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) setError(email, 'Enter a valid email, like name@company.com.');
    else setError(email, '');
    if (!password.value) setError(password, 'Enter your password.');
    else setError(password, '');
    first = [email, password].find(i => i.getAttribute('aria-invalid') === 'true');
    if (first) first.focus();
    return !first;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formError.hidden = true;
    if (!validate()) return;
    submit.disabled = true;
    submit.textContent = 'Signing in…';
    try {
      // TODO: replace with the real authentication request.
      // await fetch('/api/login', { method: 'POST', headers: {'Content-Type': 'application/json'},
      //   body: JSON.stringify({ email: email.value.trim(), password: password.value, remember: remember.checked }) });
      await new Promise(r => setTimeout(r, 600));
      window.location.href = 'dashboard.html';
    } catch (err) {
      formError.textContent = 'We couldn’t sign you in. Check your details and try again.';
      formError.hidden = false;
      submit.disabled = false;
      submit.textContent = 'Sign in';
    }
  });
})();
