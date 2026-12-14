const form = document.getElementById('login-form');
const email = document.getElementById('email');
const password = document.getElementById('password');
const remember = document.getElementById('remember');
const submit = document.getElementById('submit');
const formError = document.getElementById('form-error');
const toggle = document.getElementById('toggle-pw');

// Prefill the email only if the user previously opted in (never store the password).
const saved = localStorage.getItem('ledgerly.email');
if (saved) {
  email.value = saved;
  remember.checked = true;
}

toggle.addEventListener('click', () => {
  const show = password.type === 'password';
  password.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Hide' : 'Show';
  toggle.setAttribute('aria-pressed', String(show));
  toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
});

function setError(input, message) {
  const el = document.getElementById(input.id + '-error');
  el.textContent = message;
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
  if (message) input.setAttribute('aria-describedby', el.id);
  else input.removeAttribute('aria-describedby');
  return !message;
}

function validate() {
  const v = email.value.trim();
  const emailOk = setError(email, !v ? 'Enter your email address.'
    : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Enter a valid email address.' : '');
  const pwOk = setError(password, password.value ? '' : 'Enter your password.');
  return { emailOk, pwOk };
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  formError.textContent = '';
  const { emailOk, pwOk } = validate();
  if (!emailOk) return email.focus();
  if (!pwOk) return password.focus();

  if (remember.checked) localStorage.setItem('ledgerly.email', email.value.trim());
  else localStorage.removeItem('ledgerly.email');

  submit.disabled = true;
  submit.textContent = 'Signing in…';
  try {
    // TODO: replace with your real authentication endpoint.
    // const res = await fetch('/api/login', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify({ email: email.value.trim(), password: password.value, remember: remember.checked }),
    // });
    // if (!res.ok) throw new Error('Incorrect email or password.');
    await new Promise((r) => setTimeout(r, 600));
    window.location.href = '/dashboard';
  } catch (err) {
    formError.textContent = err.message || 'Something went wrong. Please try again.';
    submit.disabled = false;
    submit.textContent = 'Sign in';
  }
});
