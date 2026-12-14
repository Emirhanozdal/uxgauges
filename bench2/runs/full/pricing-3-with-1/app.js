// Placeholder booking behavior: replace with a link or form for your booking system.
const confirmation = document.getElementById('confirmation');

document.querySelectorAll('.book').forEach((button) => {
  button.addEventListener('click', () => {
    confirmation.textContent =
      `Thanks! We'll contact you to schedule your ${button.dataset.plan}.`;
  });
});
