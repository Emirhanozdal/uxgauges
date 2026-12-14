(() => {
  const form = document.getElementById('contact-form');
  const status = document.getElementById('status');

  const rules = {
    name: v => v.trim() ? '' : 'Please enter your name.',
    email: v => !v.trim() ? 'Please enter your email address.'
      : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Enter a valid email, e.g. name@example.com.',
    type: v => v ? '' : 'Please choose a project type.',
    message: v => v.trim().length >= 10 ? '' : 'Please tell us a bit more (at least 10 characters).'
  };

  function check(id) {
    const el = form.elements[id];
    const msg = rules[id](el.value);
    document.getElementById(id + '-err').textContent = msg;
    el.toggleAttribute('aria-invalid', !!msg);
    if (!msg) el.removeAttribute('aria-invalid'); else el.setAttribute('aria-invalid', 'true');
    return !msg;
  }

  Object.keys(rules).forEach(id => {
    const el = form.elements[id];
    el.addEventListener('blur', () => check(id));
    el.addEventListener('input', () => { if (el.hasAttribute('aria-invalid')) check(id); });
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    status.textContent = '';
    status.className = 'status';
    const results = Object.keys(rules).map(check);
    if (results.includes(false)) {
      const first = Object.keys(rules).find(id => form.elements[id].hasAttribute('aria-invalid'));
      form.elements[first].focus();
      return;
    }
    const btn = form.querySelector('button');
    btn.disabled = true;
    btn.textContent = 'Sending…';
    try {
      // Replace with a real endpoint (e.g. fetch('/api/contact', {method:'POST', body: new FormData(form)}))
      await new Promise(r => setTimeout(r, 600));
      form.reset();
      status.textContent = 'Thank you — your message has been sent. We’ll be in touch within two working days.';
      status.classList.add('ok');
    } catch {
      status.textContent = 'Something went wrong. Please try again or call us on +44 20 7946 0123.';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Send message';
      status.focus();
    }
  });
})();
