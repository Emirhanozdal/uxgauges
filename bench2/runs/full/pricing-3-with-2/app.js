// Placeholder booking handler: replace with a link or call to your booking system.
const status = document.getElementById('booking-status');

document.querySelectorAll('.book').forEach((button) => {
  button.addEventListener('click', () => {
    status.textContent = `Great choice! We'll start your booking for the ${button.dataset.plan}.`;
  });
});
