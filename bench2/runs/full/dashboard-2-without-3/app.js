(() => {
  const STATUSES = ["todo", "doing", "done"];
  const KEY = "taskboard.v1";
  const COLORS = ["#3b5bdb", "#0b7285", "#2f9e44", "#e8590c", "#9c36b5", "#c2255c"];

  const seed = [
    { id: 1, title: "Draft project brief", assignee: "Alice", status: "done" },
    { id: 2, title: "Design landing page", assignee: "Bob", status: "doing" },
    { id: 3, title: "Set up CI pipeline", assignee: "Carol", status: "todo" },
    { id: 4, title: "Write onboarding docs", assignee: "Alice", status: "todo" },
  ];

  let tasks;
  try { tasks = JSON.parse(localStorage.getItem(KEY)) || seed; } catch { tasks = seed; }

  const $ = (id) => document.getElementById(id);
  const filter = $("filter"), dialog = $("dialog"), form = $("form");

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(tasks)); } catch {} };
  const people = () => [...new Set(tasks.map(t => t.assignee))].sort((a, b) => a.localeCompare(b));
  const color = (name) => {
    let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return COLORS[h % COLORS.length];
  };

  function el(tag, props = {}, ...kids) {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  }

  function card(t) {
    const i = STATUSES.indexOf(t.status);
    const move = el("div", { className: "move" });
    if (i > 0) move.append(el("button", { title: "Move left", ariaLabel: "Move left", textContent: "←", onclick: () => setStatus(t.id, STATUSES[i - 1]) }));
    if (i < 2) move.append(el("button", { title: "Move right", ariaLabel: "Move right", textContent: "→", onclick: () => setStatus(t.id, STATUSES[i + 1]) }));
    const avatar = el("span", { className: "avatar", textContent: t.assignee[0].toUpperCase() });
    avatar.style.background = color(t.assignee);
    return el("article", { className: "card" },
      el("p", { textContent: t.title }),
      el("div", { className: "meta" },
        avatar,
        el("span", { className: "who", textContent: t.assignee }),
        move,
        el("button", { className: "del", title: "Delete", ariaLabel: "Delete task", textContent: "✕", onclick: () => remove(t.id) })));
  }

  function render() {
    const names = people();
    if (filter.value && !names.includes(filter.value)) filter.value = "";
    const current = filter.value;
    filter.replaceChildren(el("option", { value: "", textContent: "Everyone" }),
      ...names.map(n => el("option", { value: n, textContent: n })));
    filter.value = current;
    $("people").replaceChildren(...names.map(n => el("option", { value: n })));

    for (const s of STATUSES) {
      const items = tasks.filter(t => t.status === s && (!current || t.assignee === current));
      $("list-" + s).replaceChildren(...items.map(card));
      $("count-" + s).textContent = items.length;
    }
  }

  function setStatus(id, status) {
    const t = tasks.find(t => t.id === id);
    if (t) { t.status = status; save(); render(); }
  }
  function remove(id) { tasks = tasks.filter(t => t.id !== id); save(); render(); }

  $("addBtn").onclick = () => {
    form.reset();
    if (filter.value) $("assignee").value = filter.value;
    dialog.showModal();
    $("title").focus();
  };
  $("cancel").onclick = () => dialog.close();
  form.onsubmit = () => {
    const title = $("title").value.trim(), assignee = $("assignee").value.trim();
    if (!title || !assignee) return;
    // reuse existing spelling of a name regardless of case
    const known = people().find(n => n.toLowerCase() === assignee.toLowerCase());
    tasks.push({ id: Date.now(), title, assignee: known || assignee, status: $("status").value });
    save(); render();
  };
  filter.onchange = render;

  render();
})();
