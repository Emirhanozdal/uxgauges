// Placeholder booking behaviour: marks the chosen plan and announces it.
// Replace the click handler with a link, form or API call to your real booking flow.
const status = document.getElementById('booking-status');

document.querySelectorAll('[data-book]').forEach((button) => {
  button.addEventListener('click', () => {
    const plan = button.closest('.plan');
    document.querySelectorAll('.plan').forEach((p) => p.classList.remove('is-selected'));
    plan.classList.add('is-selected');
    status.textContent = `You selected: ${plan.dataset.plan}. Booking details coming next.`;
  });
});
