(() => {
  const MAX_BYTES = 5 * 1024 * 1024;
  const ETA = {
    connection: ['Within 4 hours', 'Outages are prioritized.'],
    security: ['Within 4 hours', 'Security reports are prioritized.'],
    wifi: ['Within 24 hours', 'Business days, 8:00–18:00.'],
    setup: ['Within 24 hours', 'Business days, 8:00–18:00.'],
    firmware: ['Within 24 hours', 'Business days, 8:00–18:00.'],
    hardware: ['1–2 business days', 'We may ask for your serial number.'],
    billing: ['1–2 business days', 'Have your order number ready.'],
    other: ['Within 2 business days', 'Add detail to help us route your request.'],
  };

  const $ = (id) => document.getElementById(id);
  const form = $('support-form');
  const topic = $('topic'), message = $('message'), email = $('email'), shot = $('screenshot');
  let previewURL = null;

  const setError = (field, errId, text) => {
    $(errId).textContent = text;
    field.classList.toggle('invalid', !!text);
    field.setAttribute('aria-invalid', text ? 'true' : 'false');
    return !text;
  };

  const checkTopic = () => setError(topic, 'topic-err', topic.value ? '' : 'Please choose a topic.');
  const checkMessage = () => {
    const len = message.value.trim().length;
    return setError(message, 'message-err',
      len === 0 ? 'Please describe the problem.' : len < 15 ? 'Please add a little more detail (at least 15 characters).' : '');
  };
  const checkEmail = () => {
    const v = email.value.trim();
    return setError(email, 'email-err',
      !v ? 'Enter an email address so we can reply.' : !email.validity.valid ? 'Enter a valid email address.' : '');
  };
  const checkShot = () => {
    const f = shot.files[0];
    let err = '';
    if (f) {
      if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) err = 'Please attach a PNG, JPG, WebP or GIF image.';
      else if (f.size > MAX_BYTES) err = 'That file is over 5 MB. Please attach a smaller image.';
    }
    return setError(shot, 'shot-err', err);
  };

  const clearShot = () => {
    shot.value = '';
    if (previewURL) URL.revokeObjectURL(previewURL);
    previewURL = null;
    $('preview').hidden = true;
    $('preview-img').removeAttribute('src');
    setError(shot, 'shot-err', '');
  };

  topic.addEventListener('change', () => {
    checkTopic();
    const [time, note] = ETA[topic.value];
    $('eta').textContent = time;
    $('eta-note').textContent = note;
  });
  message.addEventListener('input', () => {
    $('count').textContent = message.value.length;
    if (message.classList.contains('invalid')) checkMessage();
  });
  message.addEventListener('blur', () => message.value && checkMessage());
  email.addEventListener('blur', () => email.value && checkEmail());
  email.addEventListener('input', () => email.classList.contains('invalid') && checkEmail());

  shot.addEventListener('change', () => {
    const f = shot.files[0];
    if (!f) return clearShot();
    if (!checkShot()) {
      if (previewURL) URL.revokeObjectURL(previewURL);
      previewURL = null;
      $('preview').hidden = true;
      return;
    }
    if (previewURL) URL.revokeObjectURL(previewURL);
    previewURL = URL.createObjectURL(f);
    $('preview-img').src = previewURL;
    $('preview-name').textContent = `${f.name} (${(f.size / 1024).toFixed(0)} KB)`;
    $('preview').hidden = false;
  });
  $('remove-shot').addEventListener('click', () => { clearShot(); shot.focus(); });

  // Drag & drop onto the dropzone
  const drop = $('drop');
  ['dragenter', 'dragover'].forEach((e) => drop.addEventListener(e, (ev) => { ev.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((e) => drop.addEventListener(e, (ev) => { ev.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (ev) => {
    if (ev.dataTransfer.files.length) {
      shot.files = ev.dataTransfer.files;
      shot.dispatchEvent(new Event('change'));
    }
  });

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const results = [checkTopic(), checkMessage(), checkShot(), checkEmail()];
    if (!results.every(Boolean)) {
      const first = form.querySelector('.invalid');
      if (first) first.focus();
      return;
    }

    const btn = $('submit');
    btn.disabled = true;
    btn.textContent = 'Sending…';

    const data = new FormData(form);
    // TODO: replace with a real endpoint, e.g.
    // await fetch('/api/support', { method: 'POST', body: data });
    await new Promise((r) => setTimeout(r, 900));

    $('ref').textContent = 'NL-' + Math.random().toString(36).slice(2, 8).toUpperCase();
    $('sent-to').textContent = data.get('email');
    $('sent-eta').textContent = ETA[data.get('topic')][0].replace(/^Within /, '');
    form.hidden = true;
    $('success').hidden = false;
    $('success').focus();
    btn.disabled = false;
    btn.textContent = 'Submit request';
  });

  $('again').addEventListener('click', () => {
    form.reset();
    clearShot();
    [topic, message, email].forEach((f) => { f.classList.remove('invalid'); f.removeAttribute('aria-invalid'); });
    ['topic-err', 'message-err', 'email-err'].forEach((id) => ($(id).textContent = ''));
    $('count').textContent = '0';
    $('eta').textContent = 'Within 24 hours';
    $('eta-note').textContent = 'Select a topic to see a more specific estimate.';
    $('success').hidden = true;
    form.hidden = false;
    topic.focus();
  });
})();
