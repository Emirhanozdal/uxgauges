(() => {
  const $ = (id) => document.getElementById(id);
  const STORE = 'taskly-settings';
  const saved = JSON.parse(localStorage.getItem(STORE) || '{}');

  // ---- Toast ----
  let toastTimer;
  function toast(msg, isError = false) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.toggle('err', isError);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
  }
  function persist() { localStorage.setItem(STORE, JSON.stringify(saved)); }

  function setError(input, errEl, msg) {
    errEl.textContent = msg || '';
    if (msg) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    return !msg;
  }
  const initials = (n) => n.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';

  // ---- Profile ----
  const name = $('name'), email = $('email'), avatar = $('avatar');
  if (saved.name) name.value = saved.name;
  if (saved.email) email.value = saved.email;

  function renderAvatar() {
    if (saved.avatar) {
      avatar.style.backgroundImage = `url(${saved.avatar})`;
      avatar.textContent = '';
      $('avatar-btn').textContent = 'Change photo';
      $('avatar-remove').hidden = false;
    } else {
      avatar.style.backgroundImage = '';
      avatar.textContent = initials(name.value);
      $('avatar-btn').textContent = 'Upload photo';
      $('avatar-remove').hidden = true;
    }
  }
  renderAvatar();
  name.addEventListener('input', () => { if (!saved.avatar) avatar.textContent = initials(name.value); });

  $('avatar-btn').addEventListener('click', () => $('avatar-input').click());
  $('avatar-remove').addEventListener('click', () => {
    delete saved.avatar; persist(); renderAvatar();
    $('avatar-input').value = '';
    toast('Photo removed');
  });
  $('avatar-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    const err = $('avatar-error');
    err.textContent = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { err.textContent = 'Please choose a PNG, JPG or WebP image.'; return; }
    if (file.size > 2 * 1024 * 1024) { err.textContent = 'That image is over 2 MB. Please choose a smaller one.'; return; }
    const reader = new FileReader();
    reader.onload = () => {
      saved.avatar = reader.result;
      try { persist(); toast('Photo updated'); }
      catch { delete saved.avatar; err.textContent = 'Could not store that image. Try a smaller one.'; return; }
      renderAvatar();
    };
    reader.readAsDataURL(file);
  });

  $('profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const okName = setError(name, $('name-error'), name.value.trim() ? '' : 'Enter your name.');
    const okEmail = setError(email, $('email-error'),
      !email.value.trim() ? 'Enter your email address.' : !email.checkValidity() ? 'Enter a valid email address, like name@example.com.' : '');
    if (!okName) return name.focus();
    if (!okEmail) return email.focus();
    saved.name = name.value.trim(); saved.email = email.value.trim(); persist();
    renderAvatar();
    toast('Profile saved');
  });

  // ---- Notifications ----
  const prefs = saved.prefs || {};
  document.querySelectorAll('.switch').forEach((sw) => {
    const key = sw.dataset.key;
    if (key in prefs) sw.setAttribute('aria-checked', String(prefs[key]));
    sw.addEventListener('click', () => {
      const on = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(on));
      prefs[key] = on; saved.prefs = prefs; persist();
      const label = $(sw.getAttribute('aria-labelledby')).textContent;
      toast(`${label} ${on ? 'on' : 'off'}`);
    });
  });

  // ---- Password ----
  const cur = $('pw-current'), nw = $('pw-new'), conf = $('pw-confirm');
  $('pw-show').addEventListener('change', (e) => {
    [cur, nw, conf].forEach((i) => { i.type = e.target.checked ? 'text' : 'password'; });
  });
  $('pw-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const checks = [
      [cur, 'pw-current-error', cur.value ? '' : 'Enter your current password.'],
      [nw, 'pw-new-error', nw.value.length < 8 ? 'Use at least 8 characters.' : !/\d/.test(nw.value) ? 'Include at least one number.' : nw.value === cur.value ? 'Choose a password different from your current one.' : ''],
      [conf, 'pw-confirm-error', conf.value !== nw.value ? 'Passwords don’t match.' : ''],
    ];
    let first = null;
    checks.forEach(([input, id, msg]) => { if (!setError(input, $(id), msg) && !first) first = input; });
    if (first) return first.focus();
    // Demo only: a real app would POST to the server here.
    e.target.reset();
    $('pw-show').dispatchEvent(new Event('change'));
    toast('Password updated');
  });

  // ---- Delete account ----
  const dlg = $('delete-dialog'), confirmInput = $('delete-confirm'), go = $('delete-go');
  $('delete-btn').addEventListener('click', () => { confirmInput.value = ''; go.disabled = true; dlg.showModal(); confirmInput.focus(); });
  $('delete-cancel').addEventListener('click', () => dlg.close());
  confirmInput.addEventListener('input', () => { go.disabled = confirmInput.value.trim() !== 'DELETE'; });
  $('delete-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (go.disabled) return;
    localStorage.removeItem(STORE);
    dlg.close();
    document.querySelector('main').innerHTML =
      '<h1>Account deleted</h1><div class="card"><p>Your account has been deleted. We’re sorry to see you go.</p><a class="btn" href="">Back to start</a></div>';
    document.querySelector('.toc').hidden = true;
  });
})();
