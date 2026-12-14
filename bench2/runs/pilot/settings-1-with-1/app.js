(() => {
  const $ = (id) => document.getElementById(id);
  const MAX_AVATAR = 2 * 1024 * 1024;
  const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

  function setError(input, errEl, msg) {
    errEl.textContent = msg || '';
    if (msg) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  function flash(el, msg, ms = 3000) {
    el.textContent = msg;
    clearTimeout(el._t);
    el._t = setTimeout(() => (el.textContent = ''), ms);
  }

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(t._t);
    t._t = setTimeout(() => (t.hidden = true), 3500);
  }

  /* ---------- Profile ---------- */
  const defaultAvatar = $('avatar-preview').src;
  let avatarUrl = null;

  $('avatar-btn').addEventListener('click', () => $('avatar-input').click());

  $('avatar-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    const err = $('avatar-error');
    err.textContent = '';
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type)) {
      err.textContent = 'Please choose a PNG, JPG or WebP image.';
      e.target.value = '';
      return;
    }
    if (file.size > MAX_AVATAR) {
      err.textContent = 'That image is over 2 MB. Please choose a smaller one.';
      e.target.value = '';
      return;
    }
    if (avatarUrl) URL.revokeObjectURL(avatarUrl);
    avatarUrl = URL.createObjectURL(file);
    $('avatar-preview').src = avatarUrl;
    $('avatar-remove').hidden = false;
    flash($('profile-status'), 'Photo selected. Save profile to apply.', 5000);
  });

  $('avatar-remove').addEventListener('click', () => {
    if (avatarUrl) URL.revokeObjectURL(avatarUrl);
    avatarUrl = null;
    $('avatar-input').value = '';
    $('avatar-preview').src = defaultAvatar;
    $('avatar-remove').hidden = true;
    $('avatar-error').textContent = '';
  });

  $('profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('name'), email = $('email');
    const nameOk = name.value.trim().length > 0;
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
    setError(name, $('name-error'), nameOk ? '' : 'Enter your name.');
    setError(email, $('email-error'), emailOk ? '' : 'Enter a valid email address, like name@example.com.');
    if (!nameOk) return name.focus();
    if (!emailOk) return email.focus();
    // TODO: send to API
    flash($('profile-status'), 'Profile saved.');
  });

  /* ---------- Notifications (auto-save) ---------- */
  const labels = {};
  document.querySelectorAll('.toggles input').forEach((cb) => {
    labels[cb.id] = document.querySelector(`label[for="${cb.id}"]`).textContent;
    cb.addEventListener('change', () => {
      // TODO: persist to API
      flash($('notif-status'), `${labels[cb.id]} turned ${cb.checked ? 'on' : 'off'}.`);
    });
  });

  /* ---------- Password ---------- */
  document.querySelectorAll('.reveal').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = $(btn.dataset.target);
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Hide' : 'Show';
      btn.setAttribute('aria-pressed', String(show));
    });
  });

  $('pw-new').addEventListener('input', () => {
    const v = $('pw-new').value;
    let s = 0;
    if (v.length >= 10) s++;
    if (v.length >= 14) s++;
    if (/[a-z]/i.test(v) && /\d/.test(v)) s++;
    if (/[^a-z0-9]/i.test(v)) s++;
    $('pw-strength').textContent = v ? 'Strength: ' + ['weak', 'weak', 'fair', 'good', 'strong'][s] + '.' : '';
  });

  $('pw-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const cur = $('pw-current'), nw = $('pw-new'), cf = $('pw-confirm');
    const errs = [
      [cur, 'pw-current-error', cur.value ? '' : 'Enter your current password.'],
      [nw, 'pw-new-error',
        nw.value.length < 10 || !/[a-z]/i.test(nw.value) || !/\d/.test(nw.value)
          ? 'Use at least 10 characters, including a letter and a number.'
          : nw.value === cur.value ? 'New password must differ from the current one.' : ''],
      [cf, 'pw-confirm-error', cf.value === nw.value ? '' : "Passwords don't match."],
    ];
    errs.forEach(([input, id, msg]) => setError(input, $(id), msg));
    const bad = errs.find((x) => x[2]);
    if (bad) return bad[0].focus();
    // TODO: send to API
    e.target.reset();
    $('pw-strength').textContent = '';
    flash($('pw-status'), 'Password updated.');
  });

  /* ---------- Delete account ---------- */
  const dlg = $('delete-dialog');
  const confirmInput = $('delete-confirm');
  const confirmBtn = $('delete-confirm-btn');

  $('delete-btn').addEventListener('click', () => {
    confirmInput.value = '';
    confirmBtn.disabled = true;
    dlg.showModal();
    confirmInput.focus();
  });
  $('delete-cancel').addEventListener('click', () => dlg.close());
  confirmInput.addEventListener('input', () => {
    confirmBtn.disabled = confirmInput.value.trim() !== 'DELETE';
  });
  $('delete-form').addEventListener('submit', (e) => {
    if (confirmInput.value.trim() !== 'DELETE') return e.preventDefault();
    // TODO: call delete API, then redirect
    toast('Account deletion requested (demo).');
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
})();
