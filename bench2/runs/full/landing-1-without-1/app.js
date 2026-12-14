// Pre-order form: client-side validation only (no backend wired up yet).
const form = document.getElementById('reserve');
const msg = document.getElementById('form-msg');
const email = document.getElementById('email');

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!email.checkValidity() || !email.value.trim()) {
    msg.textContent = 'Please enter a valid email address.';
    email.focus();
    return;
  }
  msg.textContent = "You're on the list! We'll email you to confirm your size.";
  form.reset();
});

// Hero button scrolls to the form and focuses the email field.
document.querySelector('[data-preorder]').addEventListener('click', () => {
  setTimeout(() => email.focus({ preventScroll: true }), 400);
});
