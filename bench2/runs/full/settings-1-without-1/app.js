(() => {
  'use strict';

  const STORE = 'taskboard.settings.v1';
  const MAX_AVATAR = 2 * 1024 * 1024;
  const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const defaults = {
    name: 'Alex Morgan',
    email: 'alex@example.com',
    avatar: null,
    notifications: { assignments: true, mentions: true, reminders: true, digest: false, product: false },
  };

  const $ = (id) => document.getElementById(id);

  // ---- State ----
  let state = load();
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE));
      if (saved) return { ...defaults, ...saved, notifications: { ...defaults.notifications, ...saved.notifications } };
    } catch (_) { /* ignore corrupt data */ }
    return structuredClone(defaults);
  }
  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(state));
      return true;
    } catch (_) {
      toast('Could not save (storage full?)', true);
      return false;
    }
  }

  // ---- Helpers ----
  let toastTimer;
  function toast(msg, isErr = false) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.toggle('err', isErr);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }
  function setError(inputId, msg) {
    const input = $(inputId), err = $(inputId + '-error');
    err.textContent = msg || '';
    if (msg) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'), err.id].filter((v, i, a) => v && a.indexOf(v) === i).join(' '));
    } else {
      input.removeAttribute('aria-invalid');
    }
    return !msg;
  }
  const initials = (name) =>
    name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

  // ---- Profile ----
  const nameEl = $('name'), emailEl = $('email'), avatarEl = $('avatar-preview');

  function renderAvatar() {
    if (state.avatar) {
      avatarEl.style.backgroundImage = `url("${state.avatar}")`;
      avatarEl.textContent = '';
    } else {
      avatarEl.style.backgroundImage = '';
      avatarEl.textContent = initials(nameEl.value || state.name);
    }
    $('avatar-remove').hidden = !state.avatar;
  }

  nameEl.value = state.name;
  emailEl.value = state.email;
  renderAvatar();
  nameEl.addEventListener('input', () => { if (!state.avatar) renderAvatar(); });

  $('avatar-btn').addEventListener('click', () => $('avatar-input').click());
  $('avatar-remove').addEventListener('click', () => {
    state.avatar = null;
    $('avatar-input').value = '';
    $('avatar-error').textContent = '';
    renderAvatar();
    if (save()) toast('Photo removed');
  });
  $('avatar-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    const err = $('avatar-error');
    err.textContent = '';
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type)) { err.textContent = 'Please choose a PNG, JPG, WebP or GIF image.'; e.target.value = ''; return; }
    if (file.size > MAX_AVATAR) { err.textContent = 'That image is over 2 MB. Please choose a smaller one.'; e.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => {
      const prev = state.avatar;
      state.avatar = reader.result;
      renderAvatar();
      if (save()) toast('Photo updated');
      else { state.avatar = prev; renderAvatar(); }
    };
    reader.onerror = () => { err.textContent = 'Could not read that file.'; };
    reader.readAsDataURL(file);
  });

  $('profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = nameEl.value.trim(), email = emailEl.value.trim();
    const okName = setError('name', name ? '' : 'Please enter your name.');
    const okEmail = setError('email', !email ? 'Please enter your email.' : EMAIL_RE.test(email) ? '' : 'Enter a valid email address.');
    if (!okName) return nameEl.focus();
    if (!okEmail) return emailEl.focus();
    state.name = name;
    state.email = email;
    nameEl.value = name;
    emailEl.value = email;
    renderAvatar();
    if (save()) toast('Profile saved');
  });

  // ---- Notifications ----
  document.querySelectorAll('#toggle-list input[data-key]').forEach((cb) => {
    cb.checked = !!state.notifications[cb.dataset.key];
    cb.addEventListener('change', () => {
      state.notifications[cb.dataset.key] = cb.checked;
      if (save()) toast('Preferences saved');
    });
  });

  // ---- Password ----
  const curPw = $('current-pw'), newPw = $('new-pw'), confPw = $('confirm-pw');

  function strength(pw) {
    let s = 0;
    if (pw.length >= 8) s++;
    if (pw.length >= 12) s++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
    if (/\d/.test(pw)) s++;
    if (/[^A-Za-z0-9]/.test(pw)) s++;
    return Math.min(s, 4);
  }
  const levels = [
    ['Too weak', '#c62828'], ['Weak', '#d9822b'], ['Fair', '#c9a400'], ['Good', '#5a9e3a'], ['Strong', '#1e7e4a'],
  ];
  newPw.addEventListener('input', () => {
    const s = newPw.value ? strength(newPw.value) : -1;
    const bar = $('meter-bar');
    if (s < 0) { bar.style.width = '0'; $('meter-label').textContent = ''; return; }
    bar.style.width = ((s + 1) / 5) * 100 + '%';
    bar.style.background = levels[s][1];
    $('meter-label').textContent = 'Strength: ' + levels[s][0];
  });

  $('show-pw').addEventListener('change', (e) => {
    [curPw, newPw, confPw].forEach((i) => { i.type = e.target.checked ? 'text' : 'password'; });
  });

  $('password-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const checks = [
      [curPw, curPw.value ? '' : 'Enter your current password.'],
      [newPw, newPw.value.length < 8 ? 'Use at least 8 characters.'
        : newPw.value === curPw.value ? 'New password must differ from the current one.' : ''],
      [confPw, confPw.value === newPw.value ? '' : 'Passwords do not match.'],
    ];
    let first = null;
    checks.forEach(([el, msg]) => { if (!setError(el.id, msg) && !first) first = el; });
    if (first) return first.focus();

    // Demo only: a real app would send this to the server over HTTPS.
    e.target.reset();
    $('meter-bar').style.width = '0';
    $('meter-label').textContent = '';
    [curPw, newPw, confPw].forEach((i) => { i.type = 'password'; });
    toast('Password updated');
  });

  // ---- Delete account ----
  const dlg = $('delete-dialog'), confirmText = $('confirm-text'), confirmBtn = $('delete-confirm');

  $('delete-btn').addEventListener('click', () => {
    confirmText.value = '';
    confirmBtn.disabled = true;
    dlg.showModal();
    confirmText.focus();
  });
  $('delete-cancel').addEventListener('click', () => dlg.close());
  confirmText.addEventListener('input', () => { confirmBtn.disabled = confirmText.value.trim() !== 'DELETE'; });
  $('delete-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (confirmText.value.trim() !== 'DELETE') return;
    // Demo only: a real app would call the delete-account API here.
    localStorage.removeItem(STORE);
    dlg.close();
    document.querySelector('main').innerHTML =
      '<div class="card"><h1>Account deleted</h1><p class="lede">Your account has been removed. Sorry to see you go.</p></div>';
    window.scrollTo(0, 0);
  });
})();
