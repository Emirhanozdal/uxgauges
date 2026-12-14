// Hero CTA: jump to the reservation form and focus the email field.
document.querySelector('[data-preorder]').addEventListener('click', (e) => {
  e.preventDefault();
  document.getElementById('preorder-form').scrollIntoView({ behavior: 'smooth' });
  setTimeout(() => document.getElementById('email').focus({ preventScroll: true }), 500);
});

// Pre-order form: client-side validation only (no backend yet).
const form = document.querySelector('.signup');
const msg = document.querySelector('.form-msg');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const email = form.email.value.trim();
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  msg.classList.toggle('error', !valid);
  msg.textContent = valid
    ? "You're on the list! Check your inbox to confirm your reservation."
    : 'Please enter a valid email address.';
  if (valid) form.reset();
});

// Keep FAQ items to one open at a time.
const items = document.querySelectorAll('.faq details');
items.forEach((d) =>
  d.addEventListener('toggle', () => {
    if (d.open) items.forEach((o) => o !== d && (o.open = false));
  })
);
