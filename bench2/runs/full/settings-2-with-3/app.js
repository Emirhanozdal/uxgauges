(() => {
  const KEY = 'privacySettings';
  const DEFAULTS = { visibility: 'friends', tagging: true };
  const form = document.getElementById('privacy-form');
  const tagging = document.getElementById('tagging');
  const saveBtn = document.getElementById('save');
  const resetBtn = document.getElementById('reset');
  const status = document.getElementById('status');

  const load = () => {
    try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) }; }
    catch { return { ...DEFAULTS }; }
  };
  const read = () => ({
    visibility: form.visibility.value,
    tagging: tagging.checked,
  });
  const write = (s) => {
    form.visibility.value = s.visibility;
    tagging.checked = s.tagging;
  };
  const say = (msg, err) => {
    status.textContent = msg;
    status.style.color = err ? '#b91c1c' : '';
  };

  let saved = load();
  write(saved);

  const dirty = () => JSON.stringify(read()) !== JSON.stringify(saved);
  const sync = () => { saveBtn.disabled = resetBtn.disabled = !dirty(); };

  form.addEventListener('input', () => { say(''); sync(); });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!dirty()) return;
    try {
      const next = read();
      localStorage.setItem(KEY, JSON.stringify(next));
      saved = next;
      say('Changes saved.');
    } catch {
      say('Could not save your changes. Please try again.', true);
    }
    sync();
  });

  resetBtn.addEventListener('click', () => { write(saved); say('Changes discarded.'); sync(); });

  document.getElementById('download').addEventListener('click', () => {
    const data = { exportedAt: new Date().toISOString(), privacy: saved };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'my-data.json' });
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    say('Your data download has started.');
  });

  sync();
})();
