(() => {
  const form = document.getElementById('contact-form');
  const status = document.getElementById('form-status');
  document.getElementById('year').textContent = new Date().getFullYear();

  const rules = {
    name: (v) => (v.trim() ? '' : 'Please enter your name.'),
    email: (v) => {
      if (!v.trim()) return 'Please enter your email address.';
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Please enter a valid email address, e.g. name@example.com.';
    },
    type: (v) => (v ? '' : 'Please choose a project type.'),
    message: (v) => (v.trim().length >= 10 ? '' : 'Please tell us a little more (at least 10 characters).'),
  };

  function check(field) {
    const el = form.elements[field];
    const err = document.getElementById(`${field}-error`);
    const msg = rules[field](el.value);
    err.textContent = msg;
    err.hidden = !msg;
    if (msg) el.setAttribute('aria-invalid', 'true');
    else el.removeAttribute('aria-invalid');
    return !msg;
  }

  Object.keys(rules).forEach((f) => {
    const el = form.elements[f];
    el.addEventListener('blur', () => check(f));
    el.addEventListener('input', () => {
      if (el.getAttribute('aria-invalid')) check(f);
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.className = '';
    status.textContent = '';

    const invalid = Object.keys(rules).filter((f) => !check(f));
    if (invalid.length) {
      form.elements[invalid[0]].focus();
      return;
    }

    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Sending…';

    const data = Object.fromEntries(new FormData(form));
    try {
      // TODO: replace with your real endpoint (e.g. Formspree, Netlify Forms, own API).
      await sendEnquiry(data);
      form.reset();
      status.className = 'success';
      status.textContent = `Thank you, ${data.name.trim()}. We’ve received your enquiry and will reply within two working days.`;
    } catch (err) {
      status.textContent = 'Sorry, something went wrong. Please try again or call us on +44 20 7123 4567.';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Send enquiry';
      status.focus();
    }
  });

  // Placeholder: simulates a network request. Swap for fetch('/your-endpoint', {...}).
  function sendEnquiry(data) {
    console.info('Enquiry payload', data);
    return new Promise((resolve) => setTimeout(resolve, 600));
  }
})();
