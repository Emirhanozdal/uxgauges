(() => {
  const KEY = "privacySettings";
  const defaults = { visibility: "friends", tagging: true };
  const form = document.getElementById("privacy-form");
  const tagging = document.getElementById("tagging");
  const saveBtn = document.getElementById("save");
  const resetBtn = document.getElementById("reset");
  const statusEl = document.getElementById("status");

  const load = () => {
    try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY)) }; }
    catch { return { ...defaults }; }
  };
  const read = () => ({
    visibility: form.elements.visibility.value,
    tagging: tagging.checked,
  });
  const write = (s) => {
    form.elements.visibility.value = s.visibility;
    tagging.checked = s.tagging;
  };
  const say = (msg, isError = false) => {
    statusEl.textContent = msg;
    statusEl.classList.toggle("error", isError);
  };

  let saved = load();
  write(saved);

  const dirty = () => JSON.stringify(read()) !== JSON.stringify(saved);
  const refresh = () => { saveBtn.disabled = resetBtn.disabled = !dirty(); };

  form.addEventListener("input", () => { say(""); refresh(); });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    try {
      saved = read();
      localStorage.setItem(KEY, JSON.stringify(saved));
      say("Changes saved.");
    } catch {
      say("Couldn't save changes. Try again.", true);
    }
    refresh();
  });

  resetBtn.addEventListener("click", () => {
    write(saved);
    say("");
    refresh();
  });

  document.getElementById("download").addEventListener("click", () => {
    const data = { exportedAt: new Date().toISOString(), privacySettings: saved, posts: [] };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "my-data.json" });
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    say("Download started.");
  });
})();
