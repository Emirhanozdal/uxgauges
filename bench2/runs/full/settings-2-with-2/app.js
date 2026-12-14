(() => {
  const KEY = "privacy-settings";
  const DEFAULTS = { visibility: "friends", allowTagging: true };

  const form = document.getElementById("privacy-form");
  const tagging = document.getElementById("tagging");
  const saveBtn = document.getElementById("save");
  const resetBtn = document.getElementById("reset");
  const status = document.getElementById("status");

  function load() {
    try {
      return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) };
    } catch {
      return { ...DEFAULTS };
    }
  }

  let saved = load();

  const current = () => ({
    visibility: form.visibility.value,
    allowTagging: tagging.checked,
  });

  function apply(s) {
    form.visibility.value = s.visibility;
    tagging.checked = s.allowTagging;
    updateDirty();
  }

  function updateDirty() {
    const c = current();
    const dirty = c.visibility !== saved.visibility || c.allowTagging !== saved.allowTagging;
    saveBtn.disabled = resetBtn.disabled = !dirty;
  }

  function say(msg, isError) {
    status.textContent = msg;
    status.classList.toggle("error", !!isError);
  }

  form.addEventListener("input", () => { say(""); updateDirty(); });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    try {
      localStorage.setItem(KEY, JSON.stringify(current()));
      saved = current();
      updateDirty();
      say("Your privacy settings were saved.");
    } catch {
      say("Couldn't save your settings. Please try again.", true);
    }
  });

  resetBtn.addEventListener("click", () => { apply(saved); say("Changes discarded."); });

  document.getElementById("download").addEventListener("click", () => {
    const data = { exportedAt: new Date().toISOString(), privacy: saved };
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

  apply(saved);
})();
