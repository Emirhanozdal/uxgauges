(() => {
  const $ = (id) => document.getElementById(id);
  const STORE = 'settings.v1';
  const MAX_AVATAR = 2 * 1024 * 1024;
  const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

  // ---- state (persisted locally; swap save() for an API call) ----
  const defaults = {
    name: 'Alex Johnson',
    email: 'alex@example.com',
    avatar: null,
    notifications: { assign: true, mentions: true, due: true, digest: false, product: false },
  };
  let state = load();
  function load() {
    try { return { ...defaults, ...JSON.parse(localStorage.getItem(STORE)) }; }
    catch { return { ...defaults }; }
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); return true; }
    catch { toast('Could not save (storage full?)'); return false; }
  }

  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }
  function setError(input, errEl, msg) {
    errEl.textContent = msg || '';
    if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    if (msg) input.setAttribute('aria-describedby', errEl.id); else input.removeAttribute('aria-describedby');
    return !msg;
  }

  // ---- profile ----
  const nameIn = $('name'), emailIn = $('email');
  nameIn.value = state.name;
  emailIn.value = state.email;

  function initials(n) {
    return (n.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('') || '?').toUpperCase();
  }
  function renderAvatar() {
    const el = $('avatar');
    el.textContent = '';
    if (state.avatar) {
      const img = new Image();
      img.alt = '';
      img.src = state.avatar;
      el.appendChild(img);
    } else {
      el.textContent = initials(nameIn.value || state.name);
    }
    $('avatar-remove').hidden = !state.avatar;
  }
  renderAvatar();
  nameIn.addEventListener('input', () => { if (!state.avatar) renderAvatar(); });

  $('avatar-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    const err = $('avatar-error');
    err.textContent = '';
    if (!file) return;
    if (!TYPES.includes(file.type)) { err.textContent = 'Please choose a PNG, JPG, WebP or GIF image.'; e.target.value = ''; return; }
    if (file.size > MAX_AVATAR) { err.textContent = 'That file is larger than 2 MB.'; e.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => {
      state.avatar = reader.result;
      if (save()) toast('Avatar updated');
      renderAvatar();
    };
    reader.onerror = () => { err.textContent = 'Could not read that file.'; };
    reader.readAsDataURL(file);
    e.target.value = '';
  });
  $('avatar-remove').addEventListener('click', () => {
    state.avatar = null; save(); renderAvatar(); toast('Avatar removed');
  });

  $('profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = nameIn.value.trim(), email = emailIn.value.trim();
    const okName = setError(nameIn, $('name-error'), name ? '' : 'Please enter your name.');
    const okEmail = setError(emailIn, $('email-error'),
      !email ? 'Please enter your email.' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : 'Enter a valid email address.');
    if (!okName) return nameIn.focus();
    if (!okEmail) return emailIn.focus();
    state.name = name; state.email = email;
    if (save()) toast('Profile saved');
  });

  // ---- notifications (auto-save on toggle) ----
  document.querySelectorAll('#toggles input[data-key]').forEach((cb) => {
    cb.checked = !!state.notifications[cb.dataset.key];
    cb.addEventListener('change', () => {
      state.notifications[cb.dataset.key] = cb.checked;
      if (save()) {
        const s = $('notif-status');
        s.textContent = 'Preferences saved';
        clearTimeout(s._t);
        s._t = setTimeout(() => (s.textContent = ''), 2000);
      }
    });
  });

  // ---- password ----
  const cur = $('pw-current'), nw = $('pw-new'), conf = $('pw-confirm');
  function strength(p) {
    let s = 0;
    if (p.length >= 8) s++;
    if (p.length >= 12) s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
    if (/\d/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return s;
  }
  nw.addEventListener('input', () => {
    const s = p => p ? Math.max(1, strength(p)) : 0;
    const v = s(nw.value);
    const m = $('pw-meter');
    m.style.width = (v / 5 * 100) + '%';
    m.style.background = v <= 2 ? '#c62828' : v <= 3 ? '#e09100' : '#1b7f4b';
    $('pw-meter-text').textContent = !v
      ? 'At least 8 characters, with a letter and a number.'
      : 'Strength: ' + (v <= 2 ? 'weak' : v <= 3 ? 'fair' : 'strong');
  });
  $('pw-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const a = setError(cur, $('pw-current-error'), cur.value ? '' : 'Enter your current password.');
    const b = setError(nw, $('pw-new-error'),
      nw.value.length < 8 ? 'Use at least 8 characters.'
      : !/[A-Za-z]/.test(nw.value) || !/\d/.test(nw.value) ? 'Include at least one letter and one number.'
      : nw.value === cur.value ? 'New password must differ from the current one.' : '');
    const c = setError(conf, $('pw-confirm-error'), conf.value === nw.value ? '' : 'Passwords do not match.');
    const first = [[a, cur], [b, nw], [c, conf]].find(([ok]) => !ok);
    if (first) return first[1].focus();
    // TODO: send to server; verify current password there.
    e.target.reset();
    $('pw-meter').style.width = '0';
    $('pw-meter-text').textContent = 'At least 8 characters, with a letter and a number.';
    toast('Password updated');
  });

  // ---- delete account ----
  const dlg = $('delete-dialog'), confirmIn = $('delete-confirm'), confirmBtn = $('delete-confirm-btn');
  $('delete-btn').addEventListener('click', () => {
    confirmIn.value = ''; confirmBtn.disabled = true;
    dlg.showModal(); confirmIn.focus();
  });
  confirmIn.addEventListener('input', () => { confirmBtn.disabled = confirmIn.value.trim() !== 'DELETE'; });
  $('delete-cancel').addEventListener('click', () => dlg.close());
  $('delete-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (confirmIn.value.trim() !== 'DELETE') return;
    // TODO: call delete endpoint, then redirect.
    localStorage.removeItem(STORE);
    dlg.close();
    document.querySelector('main').innerHTML =
      '<div class="card"><h2>Account deleted</h2><p class="sub">Your account and data have been removed. (Demo: reload to start over.)</p></div>';
  });
})();
