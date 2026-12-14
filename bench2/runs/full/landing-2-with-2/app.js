// Schedule day filter
const chips = document.querySelectorAll('.chip');
const rows = document.querySelectorAll('tbody tr[data-day]');

chips.forEach(chip => {
  chip.addEventListener('click', () => {
    const day = chip.dataset.day;
    chips.forEach(c => {
      const on = c === chip;
      c.classList.toggle('active', on);
      c.setAttribute('aria-pressed', String(on));
    });
    rows.forEach(r => { r.hidden = day !== 'all' && r.dataset.day !== day; });
  });
});

// Free class sign-up (front-end only: connect to your booking backend)
const form = document.getElementById('signup');
const status = document.getElementById('form-status');

function setError(input, message) {
  document.getElementById(input.id + '-error').textContent = message;
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
}

form.addEventListener('submit', e => {
  e.preventDefault();
  const name = form.elements.name;
  const email = form.elements.email;
  let valid = true;

  setError(name, '');
  setError(email, '');
  if (!name.value.trim()) { setError(name, 'Please enter your name.'); valid = false; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
    setError(email, 'Please enter a valid email address.'); valid = false;
  }
  if (!valid) {
    status.textContent = '';
    form.querySelector('[aria-invalid="true"]').focus();
    return;
  }
  status.textContent = `Thanks, ${name.value.trim()}! We'll email ${email.value.trim()} to confirm your free class.`;
  form.reset();
});

// Open-now indicator (hours by weekday: 0 = Sunday)
const hours = {
  0: [9, 13], 1: [6.5, 20.5], 2: [6.5, 20.5], 3: [6.5, 20.5],
  4: [6.5, 20.5], 5: [6.5, 19], 6: [8, 14]
};
const now = new Date();
const [open, close] = hours[now.getDay()];
const t = now.getHours() + now.getMinutes() / 60;
const badge = document.getElementById('open-now');
const isOpen = t >= open && t < close;
badge.textContent = isOpen ? "We're open right now." : "We're currently closed.";
badge.classList.add(isOpen ? 'open' : 'closed');

document.getElementById('year').textContent = now.getFullYear();
