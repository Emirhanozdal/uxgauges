const form = document.getElementById('newsletter');
const email = document.getElementById('email');
const msg = document.getElementById('news-msg');

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const value = email.value.trim();
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  if (!valid) {
    msg.textContent = 'Please enter a valid email address, like you@example.com.';
    msg.className = 'error';
    email.setAttribute('aria-invalid', 'true');
    email.focus();
    return;
  }
  email.removeAttribute('aria-invalid');
  msg.textContent = 'Thanks! Check your inbox to confirm your subscription.';
  msg.className = 'ok';
  form.reset();
});
