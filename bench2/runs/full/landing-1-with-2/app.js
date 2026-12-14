// Pre-order button scrolls to the signup form and focuses the email field.
document.querySelector('[data-preorder]').addEventListener('click', () => {
  setTimeout(() => document.getElementById('email').focus({ preventScroll: true }), 400);
});

const form = document.getElementById('form');
const email = document.getElementById('email');
const msg = document.getElementById('msg');

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
  email.setAttribute('aria-invalid', String(!valid));
  msg.className = valid ? 'ok' : 'error';
  msg.textContent = valid
    ? 'Thanks! Check your inbox for your deposit link.'
    : 'Please enter a valid email address.';
  if (!valid) email.focus();
  // TODO: send email.value to your backend / waitlist provider here.
});
