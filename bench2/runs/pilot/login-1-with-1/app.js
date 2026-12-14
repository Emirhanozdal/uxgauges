const form = document.getElementById('login-form');
const email = document.getElementById('email');
const password = document.getElementById('password');
const remember = document.getElementById('remember');
const submit = document.getElementById('submit');
const banner = document.getElementById('form-error');
const toggle = document.getElementById('toggle-pw');

// Prefill remembered email (email only; never store passwords).
const saved = localStorage.getItem('ledgerly.email');
if (saved) { email.value = saved; remember.checked = true; }

toggle.addEventListener('click', () => {
  const show = password.type === 'password';
  password.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Hide' : 'Show';
  toggle.setAttribute('aria-pressed', String(show));
  toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
});

function setError(input, msg) {
  const el = document.getElementById(input.id + '-error');
  el.textContent = msg || '';
  el.hidden = !msg;
  input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  if (msg) input.setAttribute('aria-describedby', el.id); else input.removeAttribute('aria-describedby');
  return !msg;
}

function validate() {
  const v = email.value.trim();
  const okEmail = setError(email, !v ? 'Enter your email address.' :
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Enter a valid email, like you@company.com.' : '');
  const okPw = setError(password, password.value ? '' : 'Enter your password.');
  return { okEmail, okPw };
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  banner.hidden = true;
  const { okEmail, okPw } = validate();
  if (!okEmail) return email.focus();
  if (!okPw) return password.focus();

  submit.disabled = true;
  submit.textContent = 'Signing in…';
  try {
    // TODO: replace with a real call, e.g. fetch('/api/login', {...})
    await new Promise(r => setTimeout(r, 600));
    if (remember.checked) localStorage.setItem('ledgerly.email', email.value.trim());
    else localStorage.removeItem('ledgerly.email');
    // window.location.href = '/dashboard';
    submit.textContent = 'Signed in';
  } catch {
    banner.textContent = "We couldn't sign you in. Check your email and password and try again.";
    banner.hidden = false;
    submit.disabled = false;
    submit.textContent = 'Sign in';
  }
});
