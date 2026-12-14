(function () {
  const form = document.getElementById('demo-form');
  const success = document.getElementById('success');
  const dateInput = document.getElementById('date');

  // Earliest selectable date is tomorrow (local time).
  const toISO = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  dateInput.min = toISO(tomorrow);

  const freeMail = /@(gmail|yahoo|hotmail|outlook|icloud|aol|proton)\./i;

  const rules = {
    name: (v) => (v.trim().length < 2 ? 'Please enter your full name.' : ''),
    email: (v) => {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())) return 'Please enter a valid email address.';
      if (freeMail.test(v)) return 'Please use your work email address.';
      return '';
    },
    size: (v) => (v ? '' : 'Please select your company size.'),
    date: (v) => {
      if (!v) return 'Please choose a preferred date.';
      if (v < dateInput.min) return 'Please choose a future date.';
      const day = new Date(v + 'T00:00:00').getDay();
      if (day === 0 || day === 6) return 'Demos run Monday to Friday. Please pick a weekday.';
      return '';
    },
  };

  function validate(field) {
    const input = form.elements[field];
    const msg = rules[field](input.value);
    const err = document.getElementById(field + '-error');
    err.textContent = msg;
    if (msg) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', err.id);
    } else {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
    return !msg;
  }

  Object.keys(rules).forEach((f) => {
    const input = form.elements[f];
    input.addEventListener('blur', () => validate(f));
    input.addEventListener('input', () => input.hasAttribute('aria-invalid') && validate(f));
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const results = Object.keys(rules).map(validate);
    if (results.includes(false)) {
      form.querySelector('[aria-invalid="true"]').focus();
      return;
    }

    // TODO: send to your backend, e.g. fetch('/api/demo', { method: 'POST', body: new FormData(form) })
    document.getElementById('success-name').textContent = form.elements.name.value.trim().split(' ')[0];
    document.getElementById('success-email').textContent = form.elements.email.value.trim();
    document.getElementById('success-date').textContent = new Date(dateInput.value + 'T00:00:00')
      .toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

    form.hidden = true;
    success.hidden = false;
    success.querySelector('h2').setAttribute('tabindex', '-1');
    success.querySelector('h2').focus();
  });
})();
