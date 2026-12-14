(() => {
  const $ = id => document.getElementById(id);
  const form = $('support-form');
  const topic = $('topic'), message = $('message'), email = $('email'), shot = $('shot');
  const MAX = 5 * 1024 * 1024;
  const ETA = { connection: '4 business hours', wifi: '1 business day', setup: '1 business day',
    firmware: '1 business day', security: '4 business hours', warranty: '2 business days', other: '2 business days' };
  let previewUrl = null;

  function setErr(input, errId, msg) {
    const el = $(errId);
    if (msg) { el.textContent = msg; el.hidden = false; input.setAttribute('aria-invalid', 'true'); }
    else { el.hidden = true; input.removeAttribute('aria-invalid'); }
    return !msg;
  }

  const checks = {
    topic: () => setErr(topic, 'topic-err', topic.value ? '' : 'Please choose a topic.'),
    message: () => setErr(message, 'message-err',
      message.value.trim().length >= 20 ? '' : 'Please describe the problem in at least 20 characters.'),
    email: () => setErr(email, 'email-err', email.validity.valid && email.value.trim() ? '' : 'Please enter a valid email address.'),
    shot: () => {
      const f = shot.files[0];
      let msg = '';
      if (f && !/^image\/(png|jpeg|webp|gif)$/.test(f.type)) msg = 'That file type isn\'t supported. Use PNG, JPG, WebP or GIF.';
      else if (f && f.size > MAX) msg = 'That file is larger than 5 MB.';
      return setErr(shot, 'shot-err', msg);
    }
  };

  function updateEta() {
    $('eta').textContent = ETA[topic.value] || '1 business day';
  }

  function clearPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    $('preview').hidden = true;
  }

  topic.addEventListener('change', () => { updateEta(); checks.topic(); });
  message.addEventListener('input', () => { $('count').textContent = message.value.length; });
  message.addEventListener('blur', checks.message);
  email.addEventListener('blur', checks.email);

  shot.addEventListener('change', () => {
    clearPreview();
    if (!checks.shot()) { shot.value = ''; return; }
    const f = shot.files[0];
    if (f) {
      previewUrl = URL.createObjectURL(f);
      $('preview-img').src = previewUrl;
      $('preview').hidden = false;
    }
  });

  $('remove-shot').addEventListener('click', () => { shot.value = ''; clearPreview(); shot.focus(); });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const results = [checks.topic(), checks.message(), checks.shot(), checks.email()];
    if (!results.every(Boolean)) {
      form.querySelector('[aria-invalid=true]').focus();
      return;
    }
    const btn = $('submit');
    btn.disabled = true;
    btn.textContent = 'Sending…';
    try {
      // Replace with a real endpoint, e.g. await fetch('/api/support', { method: 'POST', body: new FormData(form) });
      await new Promise(r => setTimeout(r, 600));
      $('success-email').textContent = email.value.trim();
      $('success-eta').textContent = ETA[topic.value];
      form.hidden = true;
      $('success').hidden = false;
      $('success').focus();
    } catch {
      setErr(email, 'email-err', 'Something went wrong sending your request. Please try again.');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Send request';
    }
  });

  $('another').addEventListener('click', () => {
    form.reset();
    clearPreview();
    $('count').textContent = '0';
    updateEta();
    $('success').hidden = true;
    form.hidden = false;
    topic.focus();
  });
})();
