(() => {
  const KEY = "privacy-settings";
  const DEFAULTS = { visibility: "friends", tagging: true };

  const form = document.getElementById("privacy-form");
  const tagging = document.getElementById("tagging");
  const saveBtn = document.getElementById("save");
  const status = document.getElementById("status");
  const radios = [...form.querySelectorAll('input[name="visibility"]')];

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && ["everyone", "friends", "me"].includes(s.visibility)) {
        return { visibility: s.visibility, tagging: !!s.tagging };
      }
    } catch (_) {}
    return { ...DEFAULTS };
  }

  function current() {
    const checked = radios.find(r => r.checked);
    return { visibility: checked ? checked.value : DEFAULTS.visibility, tagging: tagging.checked };
  }

  function apply(s) {
    radios.forEach(r => (r.checked = r.value === s.visibility));
    tagging.checked = s.tagging;
  }

  function say(msg, isError) {
    status.textContent = msg;
    status.classList.toggle("error", !!isError);
  }

  let saved = load();
  apply(saved);

  function refresh() {
    const c = current();
    saveBtn.disabled = c.visibility === saved.visibility && c.tagging === saved.tagging;
    if (!saveBtn.disabled) say("");
  }
  form.addEventListener("change", refresh);

  form.addEventListener("submit", e => {
    e.preventDefault();
    const c = current();
    try {
      localStorage.setItem(KEY, JSON.stringify(c));
      saved = c;
      saveBtn.disabled = true;
      say("Changes saved.");
    } catch (_) {
      say("Couldn't save changes. Please try again.", true);
    }
  });

  document.getElementById("download").addEventListener("click", () => {
    const data = { exportedAt: new Date().toISOString(), settings: saved, posts: [] };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "my-data.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    say("Your data download has started.");
  });
})();
