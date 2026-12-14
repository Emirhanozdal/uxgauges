(() => {
  const KEY = 'privacySettings';
  const DEFAULTS = { visibility: 'friends', allowTagging: true };
  const form = document.getElementById('privacy-form');
  const tagging = document.getElementById('tagging');
  const saveBtn = document.getElementById('save');
  const status = document.getElementById('status');
  let saved = load();
  let timer;

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && ['everyone', 'friends', 'me'].includes(s.visibility)) {
        return { visibility: s.visibility, allowTagging: !!s.allowTagging };
      }
    } catch (e) { /* ignore */ }
    return { ...DEFAULTS };
  }

  function current() {
    return {
      visibility: form.visibility.value,
      allowTagging: tagging.checked,
    };
  }

  function apply(s) {
    form.visibility.value = s.visibility;
    tagging.checked = s.allowTagging;
    updateDirty();
  }

  function updateDirty() {
    const c = current();
    saveBtn.disabled = c.visibility === saved.visibility && c.allowTagging === saved.allowTagging;
  }

  function say(msg, isError) {
    clearTimeout(timer);
    status.textContent = msg;
    status.classList.toggle('error', !!isError);
    if (msg) timer = setTimeout(() => (status.textContent = ''), 3000);
  }

  form.addEventListener('change', () => { say(''); updateDirty(); });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const next = current();
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      saved = next;
      updateDirty();
      say('Changes saved');
    } catch (err) {
      say('Could not save changes', true);
    }
  });

  document.getElementById('download').addEventListener('click', () => {
    const data = {
      exportedAt: new Date().toISOString(),
      privacySettings: saved,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-data.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    say('Download started');
  });

  apply(saved);
})();
