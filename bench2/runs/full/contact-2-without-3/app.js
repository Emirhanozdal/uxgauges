(() => {
  const $ = id => document.getElementById(id);
  const form = $('form'), topic = $('topic'), message = $('message'),
        email = $('email'), file = $('file');
  const MAX = 5 * 1024 * 1024;
  const TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

  // Expected response time per topic
  const ETA = {
    '': 'within 1 business day',
    connection: 'within 4 hours (priority)',
    security: 'within 4 hours (priority)',
    wifi: 'within 1 business day',
    setup: 'within 1 business day',
    firmware: 'within 1 business day',
    warranty: 'within 2 business days',
    other: 'within 2 business days'
  };

  topic.addEventListener('change', () => {
    $('etaText').textContent = ETA[topic.value];
  });

  message.addEventListener('input', () => {
    $('count').textContent = `${message.value.length} / 2000`;
  });

  let previewUrl = null;
  function clearFile() {
    file.value = '';
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    $('preview').hidden = true;
  }
  function show(el, errId, bad, text) {
    const err = $(errId);
    if (text) err.textContent = text;
    err.hidden = !bad;
    el.classList.toggle('invalid', bad);
    el.setAttribute('aria-invalid', bad);
  }
  const checks = {
    topic: () => { const b = !topic.value; show(topic, 'topicErr', b); return !b; },
    message: () => { const b = message.value.trim().length < 20; show(message, 'messageErr', b); return !b; },
    email: () => { const b = !email.validity.valid || !email.value.trim(); show(email, 'emailErr', b); return !b; },
    file: () => {
      const f = file.files[0];
      let msg = '';
      if (f && !TYPES.includes(f.type)) msg = 'Please attach a PNG, JPG, GIF or WebP image.';
      else if (f && f.size > MAX) msg = 'File is larger than 5 MB.';
      show(file, 'fileErr', !!msg, msg);
      return !msg;
    }
  };

  file.addEventListener('change', () => {
    if (!checks.file()) { clearFile(); return; }
    const f = file.files[0];
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (!f) { $('preview').hidden = true; return; }
    previewUrl = URL.createObjectURL(f);
    $('previewImg').src = previewUrl;
    $('preview').hidden = false;
  });
  $('remove').addEventListener('click', clearFile);
  topic.addEventListener('blur', checks.topic);
  message.addEventListener('blur', checks.message);
  email.addEventListener('blur', checks.email);

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const order = [['topic', topic], ['message', message], ['email', email], ['file', file]];
    const bad = order.filter(([k]) => !checks[k]());
    if (bad.length) { bad[0][1].focus(); return; }

    const btn = $('submit');
    btn.disabled = true; btn.textContent = 'Sending…';
    try {
      // Replace with a real endpoint, e.g.:
      // await fetch('/api/support', { method: 'POST', body: new FormData(form) });
      await new Promise(r => setTimeout(r, 800));
      $('ref').textContent = 'NH-' + Math.random().toString(36).slice(2, 8).toUpperCase();
      $('sentTo').textContent = email.value.trim();
      $('etaDone').textContent = ETA[topic.value];
      form.hidden = true; $('eta').hidden = true;
      $('success').hidden = false; $('success').focus();
    } catch {
      alert('Something went wrong. Please try again.');
    } finally {
      btn.disabled = false; btn.textContent = 'Submit request';
    }
  });

  $('again').addEventListener('click', () => {
    form.reset(); clearFile();
    $('count').textContent = '0 / 2000';
    $('etaText').textContent = ETA[''];
    form.hidden = false; $('eta').hidden = false; $('success').hidden = true;
    topic.focus();
  });
})();
