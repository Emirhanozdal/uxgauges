(() => {
  const $ = id => document.getElementById(id);
  const KEY = 'settings.v1';
  const MAX_AVATAR = 2 * 1024 * 1024;
  const defaults = {
    name: 'Alex Morgan',
    email: 'alex@example.com',
    avatar: '',
    notifications: { assign: true, comments: true, due: true, digest: false, product: false },
  };

  let state;
  try { state = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { state = { ...defaults }; }
  state.notifications = { ...defaults.notifications, ...state.notifications };

  const persist = () => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch { toast('Could not save (storage full?)', true); return false; }
  };

  let toastTimer;
  function toast(msg, isErr) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.toggle('err', !!isErr);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function setError(input, errEl, msg) {
    errEl.textContent = msg || '';
    if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    return !msg;
  }

  // ---- Avatar ----
  function initials(name) {
    return (name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
  }
  function placeholder(name) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><rect width="160" height="160" fill="#e0e7ff"/><text x="50%" y="50%" dy=".35em" text-anchor="middle" font-family="sans-serif" font-size="60" font-weight="600" fill="#4f46e5">${initials(name).replace(/[<&>]/g, '')}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function renderAvatar() {
    $('avatar-preview').src = state.avatar || placeholder($('name').value || state.name);
    $('avatar-remove').hidden = !state.avatar;
  }

  // Downscale to 256px so it fits in localStorage
  function resizeImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const s = 256, side = Math.min(img.width, img.height);
        const c = document.createElement('canvas');
        c.width = c.height = s;
        c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, s, s);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
      img.src = url;
    });
  }

  $('avatar-input').addEventListener('change', async e => {
    const file = e.target.files[0];
    const err = $('avatar-error');
    err.textContent = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) { err.textContent = 'Please choose a PNG, JPG, WebP or GIF image.'; e.target.value = ''; return; }
    if (file.size > MAX_AVATAR) { err.textContent = 'Image is larger than 2 MB.'; e.target.value = ''; return; }
    try {
      state.avatar = await resizeImage(file);
      if (persist()) toast('Avatar updated');
      renderAvatar();
    } catch { err.textContent = 'That file could not be read as an image.'; }
    e.target.value = '';
  });
  $('avatar-remove').addEventListener('click', () => {
    state.avatar = ''; persist(); renderAvatar(); toast('Avatar removed');
  });

  // ---- Profile ----
  $('name').value = state.name;
  $('email').value = state.email;
  $('name').addEventListener('input', () => { if (!state.avatar) renderAvatar(); });

  $('profile-form').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('name').value.trim(), email = $('email').value.trim();
    const okName = setError($('name'), $('name-error'), name ? '' : 'Please enter your name.');
    const okEmail = setError($('email'), $('email-error'),
      !email ? 'Please enter your email.' : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Enter a valid email address.' : '');
    if (!okName || !okEmail) { ($('name-error').textContent ? $('name') : $('email')).focus(); return; }
    state.name = name; state.email = email;
    if (persist()) toast('Profile saved');
  });

  // ---- Notifications ----
  document.querySelectorAll('#toggles .switch').forEach(sw => {
    sw.checked = !!state.notifications[sw.dataset.key];
    sw.addEventListener('change', () => {
      state.notifications[sw.dataset.key] = sw.checked;
      if (persist()) toast('Preferences saved');
    });
  });

  // ---- Password ----
  const pwNew = $('pw-new');
  function strength(p) {
    let s = 0;
    if (p.length >= 8) s++;
    if (p.length >= 12) s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
    if (/\d/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return s;
  }
  pwNew.addEventListener('input', () => {
    const s = strength(pwNew.value);
    const m = $('pw-meter');
    m.style.width = (pwNew.value ? Math.max(s, 1) * 20 : 0) + '%';
    m.style.background = s <= 2 ? '#d92d20' : s <= 3 ? '#f79009' : '#12805c';
    $('pw-meter-text').textContent = pwNew.value
      ? ['Very weak', 'Weak', 'Weak', 'Fair', 'Good', 'Strong'][s]
      : 'At least 8 characters, mixing letters and numbers.';
  });
  $('pw-show').addEventListener('change', e => {
    ['pw-current', 'pw-new', 'pw-confirm'].forEach(id => $(id).type = e.target.checked ? 'text' : 'password');
  });

  $('password-form').addEventListener('submit', e => {
    e.preventDefault();
    const cur = $('pw-current'), nw = pwNew, cf = $('pw-confirm');
    const r = [
      setError(cur, $('pw-current-error'), cur.value ? '' : 'Enter your current password.'),
      setError(nw, $('pw-new-error'),
        nw.value.length < 8 ? 'Password must be at least 8 characters.'
        : !(/[A-Za-z]/.test(nw.value) && /\d/.test(nw.value)) ? 'Include both letters and numbers.'
        : nw.value === cur.value ? 'New password must differ from the current one.' : ''),
      setError(cf, $('pw-confirm-error'), cf.value === nw.value ? '' : 'Passwords do not match.'),
    ];
    if (r.includes(false)) {
      [cur, nw, cf][r.indexOf(false)].focus();
      return;
    }
    // Demo only: a real app would POST to the server here.
    e.target.reset();
    $('pw-meter').style.width = '0';
    $('pw-meter-text').textContent = 'At least 8 characters, mixing letters and numbers.';
    toast('Password updated');
  });

  // ---- Delete account ----
  const dlg = $('delete-dialog'), confirmInput = $('delete-confirm'), go = $('delete-go');
  $('delete-open').addEventListener('click', () => {
    confirmInput.value = ''; go.disabled = true; dlg.showModal(); confirmInput.focus();
  });
  confirmInput.addEventListener('input', () => { go.disabled = confirmInput.value.trim() !== 'DELETE'; });
  $('delete-cancel').addEventListener('click', () => dlg.close());
  $('delete-form').addEventListener('submit', e => {
    e.preventDefault();
    if (confirmInput.value.trim() !== 'DELETE') return;
    // Demo only: a real app would call the delete endpoint here.
    localStorage.removeItem(KEY);
    dlg.close();
    document.querySelector('main').innerHTML =
      '<section class="card"><h2>Account deleted</h2><p>Your account and data have been removed. Sorry to see you go.</p></section>';
    document.querySelector('.tabs').hidden = true;
  });

  renderAvatar();
})();
