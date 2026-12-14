const form = document.getElementById('preorder-form');
const msg = document.getElementById('form-msg');
const email = document.getElementById('email');

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const value = email.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    msg.className = 'error';
    msg.textContent = 'Please enter a valid email address.';
    email.focus();
    return;
  }
  // Demo only: wire this up to your pre-order backend.
  msg.className = 'ok';
  msg.textContent = "You're on the list! Check your inbox to confirm your reservation.";
  form.reset();
});

// Keep only one FAQ item open at a time.
const items = document.querySelectorAll('.faq details');
items.forEach((d) => d.addEventListener('toggle', () => {
  if (d.open) items.forEach((o) => { if (o !== d) o.open = false; });
}));
