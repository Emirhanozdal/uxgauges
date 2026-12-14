(function () {
  const TEAM = ["Alice", "Bob", "Chen", "Dana"];
  const STATUSES = ["todo", "doing", "done"];
  const KEY = "taskboard.v1";

  const defaults = [
    { id: 1, title: "Draft project brief", assignee: "Alice", status: "done" },
    { id: 2, title: "Design landing page", assignee: "Bob", status: "doing" },
    { id: 3, title: "Set up CI pipeline", assignee: "Chen", status: "doing" },
    { id: 4, title: "Write onboarding docs", assignee: "Dana", status: "todo" },
    { id: 5, title: "Review pull requests", assignee: "Alice", status: "todo" },
  ];

  let tasks;
  try { tasks = JSON.parse(localStorage.getItem(KEY)) || defaults; } catch (e) { tasks = defaults; }
  let filter = "all";

  const $ = (id) => document.getElementById(id);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(tasks)); } catch (e) {} };

  function fillSelect(sel, withAll) {
    sel.innerHTML = "";
    if (withAll) sel.add(new Option("Everyone", "all"));
    TEAM.forEach((n) => sel.add(new Option(n, n)));
  }
  fillSelect($("filter"), true);
  fillSelect($("f-assignee"), false);

  function card(t) {
    const li = document.createElement("li");
    li.className = "card " + t.status;

    const p = document.createElement("p");
    p.className = "title";
    p.textContent = t.title;

    const meta = document.createElement("div");
    meta.className = "meta";

    const who = document.createElement("span");
    who.className = "assignee";
    const av = document.createElement("span");
    av.className = "avatar";
    av.setAttribute("aria-hidden", "true");
    av.textContent = t.assignee[0];
    who.append(av, t.assignee);

    const acts = document.createElement("div");
    acts.className = "card-actions";
    const i = STATUSES.indexOf(t.status);
    const mk = (label, aria, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.setAttribute("aria-label", aria + ": " + t.title);
      b.onclick = fn;
      acts.append(b);
    };
    if (i > 0) mk("←", "Move back", () => move(t.id, STATUSES[i - 1]));
    if (i < 2) mk("→", "Move forward", () => move(t.id, STATUSES[i + 1]));
    mk("Delete", "Delete task", () => {
      tasks = tasks.filter((x) => x.id !== t.id);
      save(); render();
    });

    meta.append(who, acts);
    li.append(p, meta);
    return li;
  }

  function move(id, status) {
    const t = tasks.find((x) => x.id === id);
    if (t) { t.status = status; save(); render(); }
  }

  function render() {
    const shown = tasks.filter((t) => filter === "all" || t.assignee === filter);
    STATUSES.forEach((s) => {
      const list = $("list-" + s);
      list.innerHTML = "";
      const items = shown.filter((t) => t.status === s);
      items.forEach((t) => list.append(card(t)));
      if (!items.length) {
        const e = document.createElement("li");
        e.className = "empty";
        e.textContent = "No tasks";
        list.append(e);
      }
      $("c-" + s).textContent = items.length;
    });
  }

  $("filter").onchange = (e) => { filter = e.target.value; render(); };

  const dlg = $("dialog");
  $("addBtn").onclick = () => {
    $("form").reset();
    if (filter !== "all") $("f-assignee").value = filter;
    dlg.showModal();
    $("f-title").focus();
  };
  $("cancel").onclick = () => dlg.close();
  $("form").onsubmit = () => {
    const title = $("f-title").value.trim();
    if (!title) return;
    tasks.push({
      id: Date.now(),
      title,
      assignee: $("f-assignee").value,
      status: $("f-status").value,
    });
    save(); render();
  };

  render();
})();
