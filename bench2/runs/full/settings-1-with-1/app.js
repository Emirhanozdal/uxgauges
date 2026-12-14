(() => {
  const $ = (id) => document.getElementById(id);
  const STORE = 'taskly.settings';
  const MAX_AVATAR = 2 * 1024 * 1024;

  /* ---------- state ---------- */
  const defaults = {
    name: 'Jordan Rivera',
    email: 'jordan@example.com',
    avatar: '',
    prefs: { assignments: true, mentions: true, reminders: false, digest: false, product: false },
  };
  let state = load();

  function load() {
    try { return { ...defaults, ...JSON.parse(localStorage.getItem(STORE)) }; }
    catch { return structuredClone(defaults); }
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); return true; }
    catch { return false; } // e.g. quota exceeded by a large avatar
  }

  /* ---------- helpers ---------- */
  let toastTimer;
  function toast(msg, isError = false) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.toggle('error', isError);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
  }
  function setError(inputId, msg) {
    const input = $(inputId);
    $(inputId + '-error').textContent = msg || '';
    if (msg) { input.setAttribute('aria-invalid', 'true'); } else { input.removeAttribute('aria-invalid'); }
    return !msg;
  }
  // Placeholder avatar: initials on a coloured disc (SVG data URI)
  function initialsAvatar(name) {
    const initials = name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><rect width="160" height="160" fill="#3b4fd8"/><text x="50%" y="50%" dy=".35em" text-anchor="middle" font-family="sans-serif" font-size="64" fill="#fff">${initials}</text></svg>`;
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  }
  function renderAvatar() {
    $('avatar-preview').src = state.avatar || initialsAvatar($('name').value || state.name);
    $('avatar-remove').hidden = !state.avatar;
  }

  /* ---------- profile ---------- */
  $('name').value = state.name;
  $('email').value = state.email;
  renderAvatar();

  $('avatar-btn').addEventListener('click', () => $('avatar-input').click());
  $('avatar-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    const err = $('avatar-error');
    err.textContent = '';
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) { err.textContent = 'Please choose a PNG, JPG, WebP or GIF image.'; return; }
    if (file.size > MAX_AVATAR) { err.textContent = 'That file is too large. Maximum size is 2 MB.'; return; }
    const reader = new FileReader();
    reader.onload = () => {
      state.avatar = reader.result;
      renderAvatar();
      toast(save() ? 'Photo updated' : 'Photo updated, but it is too large to remember after reload', !save());
    };
    reader.onerror = () => { err.textContent = 'Could not read that file. Try another one.'; };
    reader.readAsDataURL(file);
  });
  $('avatar-remove').addEventListener('click', () => {
    state.avatar = '';
    save();
    renderAvatar();
    toast('Photo removed');
  });
  $('name').addEventListener('input', () => { if (!state.avatar) renderAvatar(); });

  $('profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('name').value.trim();
    const email = $('email').value.trim();
    const okName = setError('name', name ? '' : 'Enter your name.');
    const okEmail = setError('email', !email ? 'Enter your email address.'
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Enter a valid email address, like name@example.com.' : '');
    if (!okName) return $('name').focus();
    if (!okEmail) return $('email').focus();
    const emailChanged = email !== state.email;
    state.name = name;
    state.email = email;
    save();
    toast(emailChanged ? 'Profile saved. Check your inbox to confirm your new email.' : 'Profile saved');
  });

  /* ---------- notifications ---------- */
  document.querySelectorAll('.switch').forEach((sw) => {
    const key = sw.dataset.key;
    sw.setAttribute('aria-checked', String(!!state.prefs[key]));
    sw.addEventListener('click', () => {
      const on = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(on));
      state.prefs[key] = on;
      save();
      toast(`${$(sw.getAttribute('aria-labelledby')).textContent} ${on ? 'on' : 'off'}`);
    });
  });

  /* ---------- password ---------- */
  function strength(pw) {
    let s = 0;
    if (pw.length >= 8) s++;
    if (pw.length >= 12) s++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
    if (/\d/.test(pw)) s++;
    if (/[^A-Za-z0-9]/.test(pw)) s++;
    return s; // 0..5
  }
  $('pw-new').addEventListener('input', (e) => {
    const s = strength(e.target.value);
    const bar = $('meter-bar');
    bar.style.width = (e.target.value ? Math.max(s, 1) * 20 : 0) + '%';
    bar.style.background = s <= 2 ? '#b42318' : s <= 3 ? '#b54708' : '#067647';
  });
  $('pw-show').addEventListener('change', (e) => {
    ['pw-current', 'pw-new', 'pw-confirm'].forEach((id) => { $(id).type = e.target.checked ? 'text' : 'password'; });
  });
  $('password-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const cur = $('pw-current').value, next = $('pw-new').value, conf = $('pw-confirm').value;
    const checks = [
      ['pw-current', cur ? '' : 'Enter your current password.'],
      ['pw-new', !next ? 'Enter a new password.'
        : next.length < 8 || !/[A-Za-z]/.test(next) || !/\d/.test(next) ? 'Use at least 8 characters, including a letter and a number.'
        : next === cur ? 'New password must be different from your current one.' : ''],
      ['pw-confirm', conf === next ? '' : 'Passwords do not match.'],
    ];
    const results = checks.map(([id, msg]) => [id, setError(id, msg)]);
    const firstBad = results.find(([, ok]) => !ok);
    if (firstBad) return $(firstBad[0]).focus();
    // Demo only: a real app would POST to the server here.
    e.target.reset();
    $('meter-bar').style.width = '0';
    ['pw-current', 'pw-new', 'pw-confirm'].forEach((id) => { $(id).type = 'password'; });
    toast('Password updated');
  });

  /* ---------- delete account ---------- */
  const dlg = $('delete-dialog');
  const confirmInput = $('delete-confirm');
  const confirmBtn = $('delete-confirm-btn');

  $('delete-btn').addEventListener('click', () => { confirmInput.value = ''; confirmBtn.disabled = true; dlg.showModal(); confirmInput.focus(); });
  $('delete-cancel').addEventListener('click', () => dlg.close());
  confirmInput.addEventListener('input', () => { confirmBtn.disabled = confirmInput.value.trim() !== 'DELETE'; });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); // backdrop click
  dlg.addEventListener('close', () => $('delete-btn').focus());
  $('delete-form').addEventListener('submit', (e) => {
    if (confirmInput.value.trim() !== 'DELETE') return e.preventDefault();
    // Demo only: a real app would call the delete endpoint, then sign out.
    localStorage.removeItem(STORE);
    toast('Account deleted. Redirecting…');
    setTimeout(() => location.reload(), 1500);
  });
})();
