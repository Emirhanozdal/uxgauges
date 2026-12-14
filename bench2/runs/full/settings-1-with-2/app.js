(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const KEY = 'taskly-settings';
  const MAX_AVATAR = 2 * 1024 * 1024;

  const NOTIFS = [
    { id: 'assigned', title: 'Task assigned to me', desc: 'When someone assigns you a task.', on: true },
    { id: 'mentions', title: 'Mentions and comments', desc: 'When you are @mentioned or someone replies.', on: true },
    { id: 'due', title: 'Due date reminders', desc: 'A reminder 24 hours before a task is due.', on: true },
    { id: 'status', title: 'Project status changes', desc: 'When a project you follow changes status.', on: false },
    { id: 'digest', title: 'Weekly digest email', desc: 'A Monday summary of your projects.', on: false },
    { id: 'product', title: 'Product updates', desc: 'News about new features.', on: false },
  ];

  const defaults = {
    name: 'Alex Morgan', email: 'alex.morgan@example.com', avatar: '',
    notifs: Object.fromEntries(NOTIFS.map((n) => [n.id, n.on])),
  };
  let state;
  try { state = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { state = { ...defaults }; }
  state.notifs = { ...defaults.notifs, ...state.notifs };

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch { toast('Could not save (storage full?)', true); return false; }
  }

  let toastTimer;
  function toast(msg, isErr) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.toggle('err', !!isErr);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3000);
  }

  function setError(input, errId, msg) {
    $(errId).textContent = msg || '';
    if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    if (msg) input.setAttribute('aria-describedby', [input.dataset.desc, errId].filter(Boolean).join(' '));
    return !msg;
  }

  // ---------- Profile ----------
  function initials(name) {
    const s = name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><rect width="160" height="160" fill="#3451d1"/><text x="50%" y="54%" fill="#fff" font-family="sans-serif" font-size="64" text-anchor="middle" dominant-baseline="middle">${s.replace(/[<>&]/g, '')}</text></svg>`;
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  }
  function renderAvatar() { $('avatar-preview').src = state.avatar || initials(state.name); $('avatar-remove').hidden = !state.avatar; }

  $('name').value = state.name;
  $('email').value = state.email;
  renderAvatar();

  $('avatar-btn').addEventListener('click', () => $('avatar-input').click());
  $('avatar-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    $('avatar-error').textContent = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { $('avatar-error').textContent = 'Please choose a PNG, JPG or WebP image.'; e.target.value = ''; return; }
    if (file.size > MAX_AVATAR) { $('avatar-error').textContent = 'That file is larger than 2 MB.'; e.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => {
      const prev = state.avatar;
      state.avatar = reader.result;
      if (save()) { renderAvatar(); toast('Photo updated'); } else { state.avatar = prev; }
    };
    reader.onerror = () => { $('avatar-error').textContent = 'Could not read that file.'; };
    reader.readAsDataURL(file);
    e.target.value = '';
  });
  $('avatar-remove').addEventListener('click', () => { state.avatar = ''; save(); renderAvatar(); toast('Photo removed'); });

  $('profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('name'), email = $('email');
    const okName = setError(name, 'name-error', name.value.trim() ? '' : 'Please enter your name.');
    const okEmail = setError(email, 'email-error',
      !email.value.trim() ? 'Please enter your email address.'
        : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? 'Enter a valid email, like name@example.com.' : '');
    if (!okName) return name.focus();
    if (!okEmail) return email.focus();
    state.name = name.value.trim(); state.email = email.value.trim();
    if (save()) { renderAvatar(); toast('Profile saved'); }
  });

  // ---------- Notifications ----------
  const list = $('toggle-list');
  NOTIFS.forEach((n) => {
    const li = document.createElement('li');
    li.innerHTML = `<div class="toggle-text"><strong id="t-${n.id}"></strong><span id="d-${n.id}"></span></div>
      <button type="button" class="switch" role="switch" aria-labelledby="t-${n.id}" aria-describedby="d-${n.id}"></button>`;
    li.querySelector('strong').textContent = n.title;
    li.querySelector('span').textContent = n.desc;
    const sw = li.querySelector('button');
    sw.setAttribute('aria-checked', String(!!state.notifs[n.id]));
    sw.addEventListener('click', () => {
      state.notifs[n.id] = !state.notifs[n.id];
      sw.setAttribute('aria-checked', String(state.notifs[n.id]));
      if (save()) toast(`${n.title}: ${state.notifs[n.id] ? 'on' : 'off'}`);
    });
    list.appendChild(li);
  });

  // ---------- Password ----------
  $('pw-new').dataset.desc = 'pw-new-hint';
  $('pw-show').addEventListener('change', (e) => {
    ['pw-current', 'pw-new', 'pw-confirm'].forEach((id) => { $(id).type = e.target.checked ? 'text' : 'password'; });
  });
  $('password-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const cur = $('pw-current'), nw = $('pw-new'), cf = $('pw-confirm');
    const r = [
      setError(cur, 'pw-current-error', cur.value ? '' : 'Enter your current password.'),
      setError(nw, 'pw-new-error',
        nw.value.length < 8 ? 'Use at least 8 characters.'
          : !/[A-Za-z]/.test(nw.value) || !/\d/.test(nw.value) ? 'Include at least one letter and one number.'
            : nw.value === cur.value ? 'New password must differ from the current one.' : ''),
      setError(cf, 'pw-confirm-error', cf.value === nw.value ? '' : 'Passwords don’t match.'),
    ];
    const bad = [cur, nw, cf][r.indexOf(false)];
    if (bad) return bad.focus();
    // Real app: send to the server here; never store passwords client-side.
    e.target.reset();
    $('pw-show').dispatchEvent(new Event('change'));
    toast('Password updated');
  });

  // ---------- Delete account ----------
  const dlg = $('delete-dialog'), conf = $('delete-confirm'), go = $('delete-confirm-btn');
  $('delete-btn').addEventListener('click', () => { conf.value = ''; go.disabled = true; dlg.showModal(); conf.focus(); });
  $('delete-cancel').addEventListener('click', () => dlg.close());
  conf.addEventListener('input', () => { go.disabled = conf.value.trim() !== 'DELETE'; });
  $('delete-form').addEventListener('submit', (e) => {
    if (conf.value.trim() !== 'DELETE') { e.preventDefault(); return; }
    localStorage.removeItem(KEY);
    document.body.innerHTML = '<main><div class="card"><h1>Account deleted</h1><p>Your account and data have been removed. <a href="">Start over</a></p></div></main>';
  });
  dlg.addEventListener('close', () => $('delete-btn').focus());
})();
