// Placeholder booking handler: replace with a link to your booking form or API call.
const status = document.getElementById('status');

document.querySelectorAll('.book').forEach((button) => {
  button.addEventListener('click', () => {
    status.textContent = `Great choice! We'll get your "${button.dataset.plan}" booking started.`;
  });
});
