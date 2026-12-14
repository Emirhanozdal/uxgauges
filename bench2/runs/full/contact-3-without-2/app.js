(function () {
  const form = document.getElementById('demo-form');
  const success = document.getElementById('success');
  const dateInput = document.getElementById('date');

  // Earliest selectable date: tomorrow (local time)
  const pad = (n) => String(n).padStart(2, '0');
  const t = new Date();
  t.setDate(t.getDate() + 1);
  dateInput.min = `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;

  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const freeMail = /@(gmail|yahoo|hotmail|outlook|icloud|aol|proton|protonmail|live)\./i;

  const validators = {
    name: (v) => (v.trim().length < 2 ? 'Please enter your full name.' : ''),
    email: (v) => {
      if (!emailRe.test(v.trim())) return 'Please enter a valid email address.';
      if (freeMail.test(v)) return 'Please use your work email address.';
      return '';
    },
    size: (v) => (!v ? 'Please select your company size.' : ''),
    date: (v) => {
      if (!v) return 'Please choose a preferred date.';
      if (v < dateInput.min) return 'Please choose a future date.';
      const day = new Date(v + 'T00:00:00').getDay();
      if (day === 0 || day === 6) return 'Demos run Monday–Friday. Please pick a weekday.';
      return '';
    }
  };

  function check(field) {
    const input = form.elements[field];
    const msg = validators[field](input.value);
    document.getElementById(field + '-error').textContent = msg;
    input.classList.toggle('invalid', !!msg);
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }

  Object.keys(validators).forEach((f) => {
    const el = form.elements[f];
    el.addEventListener('blur', () => check(f));
    el.addEventListener('input', () => el.classList.contains('invalid') && check(f));
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const results = Object.keys(validators).map(check);
    if (results.includes(false)) {
      form.querySelector('.invalid').focus();
      return;
    }

    const data = Object.fromEntries(new FormData(form));
    // TODO: send `data` to your backend, e.g. fetch('/api/demo-requests', { method: 'POST', ... })
    console.log('Demo request:', data);

    document.getElementById('success-name').textContent = data.name.trim().split(' ')[0];
    document.getElementById('success-email').textContent = data.email.trim();
    document.getElementById('success-date').textContent = new Date(data.date + 'T00:00:00')
      .toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

    form.hidden = true;
    success.hidden = false;
    success.focus();
  });
})();
