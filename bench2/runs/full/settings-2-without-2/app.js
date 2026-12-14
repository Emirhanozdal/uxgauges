(function () {
  const KEY = 'privacySettings';
  const DEFAULTS = { visibility: 'friends', tagging: true };

  const form = document.getElementById('privacy-form');
  const tagging = document.getElementById('tagging');
  const saveBtn = document.getElementById('save');
  const status = document.getElementById('status');
  const radios = form.querySelectorAll('input[name="visibility"]');

  function load() {
    try {
      return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY)) || {});
    } catch (e) {
      return Object.assign({}, DEFAULTS);
    }
  }

  function current() {
    const checked = form.querySelector('input[name="visibility"]:checked');
    return { visibility: checked ? checked.value : DEFAULTS.visibility, tagging: tagging.checked };
  }

  function apply(s) {
    radios.forEach(r => { r.checked = r.value === s.visibility; });
    tagging.checked = !!s.tagging;
  }

  let saved = load();
  apply(saved);

  function dirty() {
    const c = current();
    return c.visibility !== saved.visibility || c.tagging !== saved.tagging;
  }

  form.addEventListener('change', () => {
    saveBtn.disabled = !dirty();
    status.textContent = '';
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const next = current();
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      saved = next;
      saveBtn.disabled = true;
      status.style.color = '';
      status.textContent = 'Changes saved.';
    } catch (err) {
      status.style.color = '#b91c1c';
      status.textContent = 'Could not save changes.';
    }
  });

  document.getElementById('download').addEventListener('click', () => {
    const data = {
      exportedAt: new Date().toISOString(),
      privacy: saved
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
  });
})();
