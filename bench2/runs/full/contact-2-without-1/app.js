(() => {
  const SLA = {
    outage:   'within 2 business hours (priority)',
    speed:    'within 1 business day',
    wifi:     'within 1 business day',
    firmware: 'within 1 business day',
    hardware: 'within 1–2 business days',
    billing:  'within 2 business days',
    other:    'within 2 business days'
  };
  const MAX_BYTES = 5 * 1024 * 1024;
  const TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

  const $ = id => document.getElementById(id);
  const form = $('support-form'), topic = $('topic'), message = $('message'),
        email = $('email'), file = $('screenshot');
  let previewUrl = null;

  function setError(el, msg) {
    $(el.id + '-error').textContent = msg;
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) el.setAttribute('aria-describedby', el.id + '-error');
    return !msg;
  }

  const checkTopic = () => setError(topic, topic.value ? '' : 'Please choose a topic.');
  const checkMessage = () => {
    const len = message.value.trim().length;
    return setError(message, len >= 20 ? '' : 'Please describe the problem in at least 20 characters.');
  };
  const checkEmail = () => setError(email,
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? '' : 'Enter a valid email address.');
  const checkFile = () => {
    const f = file.files[0];
    if (!f) return setError(file, '');
    if (!TYPES.includes(f.type)) return setError(file, 'Please attach a PNG, JPG, GIF or WebP image.');
    if (f.size > MAX_BYTES) return setError(file, 'File is too large (max 5 MB).');
    return setError(file, '');
  };

  function clearPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    $('preview').hidden = true;
    $('preview-img').removeAttribute('src');
  }

  topic.addEventListener('change', () => {
    checkTopic();
    $('sla-text').textContent = 'We\'ll reply ' + SLA[topic.value] + '.';
  });
  message.addEventListener('input', () => {
    $('count').textContent = message.value.length;
    if (message.getAttribute('aria-invalid') === 'true') checkMessage();
  });
  message.addEventListener('blur', () => message.value && checkMessage());
  email.addEventListener('blur', () => email.value && checkEmail());

  file.addEventListener('change', () => {
    clearPreview();
    if (checkFile() && file.files[0]) {
      previewUrl = URL.createObjectURL(file.files[0]);
      $('preview-img').src = previewUrl;
      $('preview').hidden = false;
    } else if (file.files[0]) {
      file.value = '';
    }
  });
  $('remove-file').addEventListener('click', () => { file.value = ''; clearPreview(); setError(file, ''); });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const checks = [[topic, checkTopic], [message, checkMessage], [file, checkFile], [email, checkEmail]];
    const bad = checks.filter(([, fn]) => !fn());
    if (bad.length) { bad[0][0].focus(); return; }

    const btn = $('submit');
    btn.disabled = true; btn.textContent = 'Sending…';
    try {
      // Replace with a real endpoint, e.g. fetch('/api/support', { method: 'POST', body: new FormData(form) })
      await new Promise(r => setTimeout(r, 700));
      $('ref').textContent = 'NR-' + Date.now().toString(36).toUpperCase();
      $('success-email').textContent = email.value.trim();
      $('success-sla').textContent = SLA[topic.value] + '.';
      form.hidden = true;
      document.querySelector('.sla').hidden = true;
      const s = $('success'); s.hidden = false; s.focus();
    } finally {
      btn.disabled = false; btn.textContent = 'Submit request';
    }
  });

  $('again').addEventListener('click', () => {
    form.reset(); clearPreview();
    $('count').textContent = '0';
    $('sla-text').textContent = 'Choose a topic to see your estimated response time.';
    [topic, message, file, email].forEach(el => setError(el, ''));
    form.hidden = false;
    document.querySelector('.sla').hidden = false;
    $('success').hidden = true;
    topic.focus();
  });
})();
