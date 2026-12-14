(() => {
  const form = document.getElementById('signup');
  const success = document.getElementById('success');
  const pw = document.getElementById('password');
  const toggle = document.getElementById('toggle-pw');

  const validators = {
    name: (v) => (v.trim().length >= 2 ? '' : 'Please enter your full name.'),
    email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter a valid email address.'),
    phone: (v) => {
      const digits = v.replace(/\D/g, '');
      return /^[\d\s()+\-.]+$/.test(v) && digits.length >= 7 && digits.length <= 15
        ? '' : 'Enter a valid phone number (7–15 digits).';
    },
    track: () => (form.elements.track.value ? '' : 'Choose a track.'),
    password: (v) => (v.length >= 8 ? '' : 'Password must be at least 8 characters.'),
  };

  function check(field) {
    const control = form.elements[field];
    const value = field === 'track' ? '' : control.value;
    const msg = validators[field](value);
    const box = document.getElementById(`${field}-error`);
    box.textContent = msg;
    box.closest('.field').classList.toggle('invalid', !!msg);
    if (field !== 'track') control.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return msg;
  }

  Object.keys(validators).forEach((f) => {
    const control = form.elements[f];
    if (f === 'track') {
      control.forEach((r) => r.addEventListener('change', () => check(f)));
    } else {
      control.addEventListener('blur', () => check(f));
      control.addEventListener('input', () => {
        if (control.closest('.field').classList.contains('invalid')) check(f);
      });
    }
  });

  toggle.addEventListener('click', () => {
    const show = pw.type === 'password';
    pw.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const failing = Object.keys(validators).filter((f) => check(f));
    if (failing.length) {
      const first = form.elements[failing[0]];
      (first.length ? first[0] : first).focus();
      return;
    }

    // No backend yet: send the payload to your API here.
    // Never log or store the password client-side.
    const track = form.elements.track.value;
    document.getElementById('success-name').textContent = form.elements.name.value.trim().split(/\s+/)[0];
    document.getElementById('success-track').textContent = track.charAt(0).toUpperCase() + track.slice(1);
    document.getElementById('success-email').textContent = form.elements.email.value.trim();
    form.hidden = true;
    success.hidden = false;
    success.focus();
  });
})();
