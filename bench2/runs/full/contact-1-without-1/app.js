(() => {
  const form = document.getElementById('contact-form');
  const status = document.getElementById('status');

  // Set this to a real endpoint (Formspree, Netlify Forms, your own API…).
  // While empty, submission is simulated so the page can be previewed.
  const ENDPOINT = '';

  const rules = {
    name: v => v.trim().length >= 2 || 'Please enter your name.',
    email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) || 'Please enter a valid email address.',
    type: v => !!v || 'Please choose a project type.',
    budget: v => !!v || 'Please choose a budget range.',
    message: v => v.trim().length >= 20 || 'Please tell us a bit more (at least 20 characters).'
  };

  function validateField(name) {
    const input = form.elements[name];
    const result = rules[name](input.value);
    const field = input.closest('.field');
    const error = document.getElementById(`${name}-error`);
    const ok = result === true;
    field.classList.toggle('invalid', !ok);
    input.setAttribute('aria-invalid', String(!ok));
    if (!ok) input.setAttribute('aria-describedby', error.id);
    else input.removeAttribute('aria-describedby');
    error.textContent = ok ? '' : result;
    return ok;
  }

  Object.keys(rules).forEach(name => {
    const input = form.elements[name];
    input.addEventListener('blur', () => validateField(name));
    input.addEventListener('input', () => {
      if (input.closest('.field').classList.contains('invalid')) validateField(name);
    });
    input.addEventListener('change', () => validateField(name));
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    status.className = 'status';
    status.textContent = '';

    const results = Object.keys(rules).map(validateField);
    if (results.includes(false)) {
      const firstBad = Object.keys(rules).find(n => form.elements[n].getAttribute('aria-invalid') === 'true');
      form.elements[firstBad].focus();
      return;
    }

    const button = form.querySelector('button');
    button.disabled = true;
    button.textContent = 'Sending…';

    try {
      if (ENDPOINT) {
        const res = await fetch(ENDPOINT, {
          method: 'POST',
          headers: { Accept: 'application/json' },
          body: new FormData(form)
        });
        if (!res.ok) throw new Error(res.statusText);
      } else {
        await new Promise(r => setTimeout(r, 600));
      }
      form.reset();
      status.classList.add('ok');
      status.textContent = 'Thank you — your enquiry has been sent. We’ll reply within two working days.';
    } catch {
      status.classList.add('fail');
      status.textContent = 'Something went wrong. Please try again or call us on +44 117 496 0123.';
    } finally {
      button.disabled = false;
      button.textContent = 'Send enquiry';
    }
  });
})();
