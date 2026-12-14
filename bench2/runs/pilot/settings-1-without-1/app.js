(() => {
  const $ = (id) => document.getElementById(id);
  const KEY = 'taskflow-settings';
  const MAX_AVATAR = 2 * 1024 * 1024;

  // ---- state (persisted locally; swap for API calls in a real app) ----
  const defaults = {
    name: 'Alex Johnson', email: 'alex@example.com', avatar: null,
    prefs: { assign: true, mentions: true, due: true, digest: false, product: false },
  };
  let state;
  try { state = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { state = { ...defaults }; }
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch { return false; }
  };

  // ---- helpers ----
  let toastTimer;
  function toast(msg, isErr) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.toggle('err', !!isErr);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3000);
  }
  function setError(inputId, msg) {
    const input = $(inputId), err = $(inputId + '-error');
    err.textContent = msg || '';
    if (msg) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', err.id); }
    else { input.removeAttribute('aria-invalid'); }
    return !msg;
  }
  const initials = (n) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';

  // ---- profile ----
  const avatar = $('avatar');
  function renderAvatar() {
    if (state.avatar) {
      avatar.style.backgroundImage = `url("${state.avatar}")`;
      avatar.classList.add('has-img');
    } else {
      avatar.style.backgroundImage = '';
      avatar.classList.remove('has-img');
    }
    avatar.textContent = initials($('name').value);
    $('avatar-remove').hidden = !state.avatar;
  }
  $('name').value = state.name;
  $('email').value = state.email;
  renderAvatar();
  $('name').addEventListener('input', () => { if (!state.avatar) avatar.textContent = initials($('name').value); });

  $('avatar-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    const err = $('avatar-error');
    err.textContent = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) { err.textContent = 'Please choose a PNG, JPG, WebP or GIF image.'; e.target.value = ''; return; }
    if (file.size > MAX_AVATAR) { err.textContent = 'Image is too large (max 2 MB).'; e.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => {
      state.avatar = reader.result;
      renderAvatar();
      if (!save()) toast('Photo preview updated, but it is too big to store locally.', true);
      else toast('Profile photo updated');
    };
    reader.onerror = () => { err.textContent = 'Could not read that file.'; };
    reader.readAsDataURL(file);
    e.target.value = '';
  });
  $('avatar-remove').addEventListener('click', () => {
    state.avatar = null; save(); renderAvatar(); toast('Profile photo removed');
  });

  $('profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('name').value.trim(), email = $('email').value.trim();
    const okName = setError('name', name ? '' : 'Please enter your name.');
    const okEmail = setError('email',
      !email ? 'Please enter your email.' :
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Enter a valid email address.' : '');
    if (!okName) return $('name').focus();
    if (!okEmail) return $('email').focus();
    state.name = name; state.email = email; save(); renderAvatar();
    toast('Profile saved');
  });

  // ---- notifications ----
  const toggles = document.querySelectorAll('#notif-form input[type=checkbox]');
  toggles.forEach((cb) => { if (cb.name in state.prefs) cb.checked = !!state.prefs[cb.name]; });
  $('notif-form').addEventListener('submit', (e) => {
    e.preventDefault();
    toggles.forEach((cb) => { state.prefs[cb.name] = cb.checked; });
    save(); toast('Notification preferences saved');
  });

  // ---- password ----
  function strength(p) {
    let s = 0;
    if (p.length >= 8) s++;
    if (p.length >= 12) s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
    if (/\d/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return s;
  }
  $('new-pw').addEventListener('input', (e) => {
    const s = e.target.value ? strength(e.target.value) : 0;
    const bar = $('pw-meter');
    bar.style.width = (s / 5) * 100 + '%';
    bar.style.background = s <= 2 ? 'var(--danger)' : s === 3 ? '#e0a100' : 'var(--ok)';
  });
  $('pw-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const cur = $('current-pw').value, nw = $('new-pw').value, conf = $('confirm-pw').value;
    const checks = [
      ['current-pw', cur ? '' : 'Enter your current password.'],
      ['new-pw', nw.length < 8 ? 'Use at least 8 characters.' :
                 !/[A-Za-z]/.test(nw) || !/\d/.test(nw) ? 'Include at least one letter and one number.' :
                 nw === cur ? 'New password must differ from the current one.' : ''],
      ['confirm-pw', conf === nw ? '' : 'Passwords do not match.'],
    ];
    let first = null;
    checks.forEach(([id, msg]) => { if (!setError(id, msg) && !first) first = id; });
    if (first) return $(first).focus();
    // TODO: send to server; never store passwords client-side.
    e.target.reset();
    $('pw-meter').style.width = '0';
    toast('Password updated');
  });

  // ---- delete account ----
  const dlg = $('delete-dialog'), confirmInput = $('delete-confirm'), goBtn = $('delete-go');
  $('delete-btn').addEventListener('click', () => {
    confirmInput.value = ''; goBtn.disabled = true;
    dlg.showModal(); confirmInput.focus();
  });
  confirmInput.addEventListener('input', () => { goBtn.disabled = confirmInput.value.trim() !== 'DELETE'; });
  $('delete-cancel').addEventListener('click', () => dlg.close());
  $('delete-form').addEventListener('submit', (e) => {
    if (confirmInput.value.trim() !== 'DELETE') { e.preventDefault(); return; }
    // TODO: call delete-account API, then sign out.
    localStorage.removeItem(KEY);
    toast('Account deleted (demo). Reload to reset.');
    document.querySelectorAll('main input, main button').forEach((el) => (el.disabled = true));
  });
})();
