(function () {
  const form = document.getElementById('demo-form');
  const success = document.getElementById('success');
  const dateInput = document.getElementById('date');

  // Earliest selectable date: tomorrow (local time)
  const t = new Date();
  t.setDate(t.getDate() + 1);
  const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  dateInput.min = iso(t);

  const freeDomains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'aol.com'];

  const rules = {
    name: v => v.trim().length < 2 ? 'Please enter your full name.' : '',
    email: v => {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Please enter a valid email address.';
      if (freeDomains.includes(v.split('@')[1].toLowerCase())) return 'Please use your work email.';
      return '';
    },
    size: v => v ? '' : 'Please select a company size.',
    date: v => {
      if (!v) return 'Please choose a preferred date.';
      if (v < dateInput.min) return 'Please choose a future date.';
      const day = new Date(v + 'T00:00:00').getDay();
      if (day === 0 || day === 6) return 'Demos run Monday–Friday. Please pick a weekday.';
      return '';
    }
  };

  function validateField(id) {
    const el = document.getElementById(id);
    const msg = rules[id](el.value);
    document.getElementById(id + '-error').textContent = msg;
    el.classList.toggle('invalid', !!msg);
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }

  Object.keys(rules).forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener('blur', () => validateField(id));
    el.addEventListener('input', () => el.classList.contains('invalid') && validateField(id));
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const results = Object.keys(rules).map(validateField);
    if (results.includes(false)) {
      form.querySelector('.invalid').focus();
      return;
    }

    const data = Object.fromEntries(new FormData(form));
    const btn = document.getElementById('submit');
    btn.disabled = true;
    btn.textContent = 'Sending…';

    // TODO: replace with a real endpoint, e.g.
    // fetch('/api/demo-requests', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data) })
    setTimeout(() => {
      const pretty = new Date(data.date + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
      document.getElementById('success-msg').textContent =
        `Thanks, ${data.name.split(' ')[0]}. We'll email ${data.email} to confirm a time on or near ${pretty}.`;
      form.hidden = true;
      success.hidden = false;
      success.focus();
    }, 600);
  });
})();
