const form = document.getElementById('newsletter-form');
const email = document.getElementById('email');
const msg = document.getElementById('form-msg');

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const value = email.value.trim();
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  if (!valid) {
    email.setAttribute('aria-invalid', 'true');
    msg.className = 'error';
    msg.textContent = 'Please enter a valid email address, like you@example.com.';
    email.focus();
    return;
  }
  email.removeAttribute('aria-invalid');
  msg.className = 'ok';
  msg.textContent = 'Thanks! Check your inbox to confirm your subscription.';
  form.reset();
});
