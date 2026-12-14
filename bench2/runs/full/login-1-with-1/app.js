const form = document.getElementById('login-form');
const email = document.getElementById('email');
const password = document.getElementById('password');
const remember = document.getElementById('remember');
const banner = document.getElementById('form-error');
const submit = document.getElementById('submit');
const toggle = document.getElementById('toggle-pw');

// Prefill email only if the user previously opted in to being remembered.
const saved = localStorage.getItem('ledgerly.email');
if (saved) { email.value = saved; remember.checked = true; password.focus(); }

toggle.addEventListener('click', () => {
  const show = password.type === 'password';
  password.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Hide' : 'Show';
  toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  toggle.setAttribute('aria-pressed', String(show));
});

function setError(input, msg) {
  const el = document.getElementById(input.id + '-error');
  el.textContent = msg || '';
  el.hidden = !msg;
  if (msg) {
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', el.id);
  } else {
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
  }
}

function validate() {
  let first = null;
  const e = email.value.trim();
  if (!e) setError(email, 'Enter your email address.');
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) setError(email, 'Enter a valid email, like you@company.com.');
  else setError(email, '');
  if (!password.value) setError(password, 'Enter your password.');
  else setError(password, '');
  return [email, password].find(i => i.hasAttribute('aria-invalid')) || null;
}

form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  banner.hidden = true;
  const bad = validate();
  if (bad) { bad.focus(); return; }

  submit.disabled = true;
  submit.textContent = 'Signing in…';
  try {
    // TODO: replace with the real endpoint.
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.value.trim(), password: password.value, remember: remember.checked }),
    });
    if (!res.ok) throw new Error(res.status === 401 ? 'Incorrect email or password.' : 'Something went wrong. Please try again.');
    if (remember.checked) localStorage.setItem('ledgerly.email', email.value.trim());
    else localStorage.removeItem('ledgerly.email');
    window.location.href = '/dashboard';
  } catch (err) {
    banner.textContent = err instanceof TypeError ? "Can't reach Ledgerly. Check your connection and try again." : err.message;
    banner.hidden = false;
  } finally {
    submit.disabled = false;
    submit.textContent = 'Sign in';
  }
});
