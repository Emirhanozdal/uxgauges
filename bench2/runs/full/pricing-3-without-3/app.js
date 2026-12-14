// Placeholder booking handler: replace with a link or form for your booking system.
const status = document.getElementById('status');

document.querySelectorAll('.book').forEach((btn) => {
  btn.addEventListener('click', () => {
    status.textContent = `Great choice! Booking for "${btn.dataset.plan}" is coming soon.`;
  });
});
