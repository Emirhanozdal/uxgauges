const toast = document.querySelector('.toast');
let timer;

document.querySelectorAll('.book').forEach((btn) => {
  btn.addEventListener('click', () => {
    // Replace this with a link to your booking form or calendar.
    toast.textContent = `Great choice! Booking: ${btn.dataset.plan}`;
    toast.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { toast.hidden = true; }, 3000);
  });
});
