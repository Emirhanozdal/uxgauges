const TEAM = ["Alice", "Bob", "Chen", "Dana"];
const COLORS = ["#2563eb", "#db2777", "#059669", "#d97706"];
const STATUSES = ["todo", "doing", "done"];
const KEY = "taskboard.v1";

let tasks = load() || [
  { id: 1, title: "Design landing page", assignee: "Alice", status: "todo" },
  { id: 2, title: "Set up CI pipeline", assignee: "Bob", status: "doing" },
  { id: 3, title: "Write API docs", assignee: "Chen", status: "todo" },
  { id: 4, title: "Fix login bug", assignee: "Dana", status: "done" },
];
let filter = "all";

const $ = (id) => document.getElementById(id);

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(tasks)); } catch {}
}

function fillSelects() {
  $("filter").innerHTML =
    `<option value="all">Everyone</option>` +
    TEAM.map((n) => `<option>${n}</option>`).join("") +
    `<option value="">Unassigned</option>`;
  $("assignee").innerHTML =
    TEAM.map((n) => `<option>${n}</option>`).join("") + `<option value="">Unassigned</option>`;
}

function card(t) {
  const el = document.createElement("article");
  el.className = "card";
  el.draggable = true;
  el.dataset.id = t.id;

  const p = document.createElement("p");
  p.textContent = t.title;

  const idx = TEAM.indexOf(t.assignee);
  const badge = document.createElement("span");
  badge.className = "badge";
  const av = document.createElement("span");
  av.className = "avatar";
  av.style.background = idx >= 0 ? COLORS[idx % COLORS.length] : "#9ca3af";
  av.textContent = t.assignee ? t.assignee[0] : "?";
  badge.append(av, t.assignee || "Unassigned");

  const actions = document.createElement("div");
  actions.className = "card-actions";
  const s = STATUSES.indexOf(t.status);
  if (s > 0) actions.append(btn("←", `Move to ${STATUSES[s - 1]}`, () => move(t.id, STATUSES[s - 1])));
  if (s < 2) actions.append(btn("→", `Move to ${STATUSES[s + 1]}`, () => move(t.id, STATUSES[s + 1])));
  actions.append(btn("✕", "Delete task", () => {
    tasks = tasks.filter((x) => x.id !== t.id);
    update();
  }));

  const meta = document.createElement("div");
  meta.className = "meta";
  meta.append(badge, actions);
  el.append(p, meta);

  el.addEventListener("dragstart", (e) => {
    e.dataTransfer.setData("text/plain", String(t.id));
    el.classList.add("dragging");
  });
  el.addEventListener("dragend", () => el.classList.remove("dragging"));
  return el;
}

function btn(label, title, fn) {
  const b = document.createElement("button");
  b.textContent = label;
  b.title = title;
  b.setAttribute("aria-label", title);
  b.addEventListener("click", fn);
  return b;
}

function move(id, status) {
  const t = tasks.find((x) => x.id === id);
  if (t) { t.status = status; update(); }
}

function render() {
  for (const s of STATUSES) {
    const list = $("list-" + s);
    list.replaceChildren();
    const items = tasks.filter((t) => t.status === s && (filter === "all" || t.assignee === filter));
    items.forEach((t) => list.append(card(t)));
    if (!items.length) {
      const e = document.createElement("div");
      e.className = "empty";
      e.textContent = "No tasks";
      list.append(e);
    }
    $("count-" + s).textContent = items.length;
  }
}

function update() { save(); render(); }

// Drag and drop
document.querySelectorAll(".list").forEach((list) => {
  const status = list.parentElement.dataset.status;
  list.addEventListener("dragover", (e) => { e.preventDefault(); list.classList.add("over"); });
  list.addEventListener("dragleave", () => list.classList.remove("over"));
  list.addEventListener("drop", (e) => {
    e.preventDefault();
    list.classList.remove("over");
    move(Number(e.dataTransfer.getData("text/plain")), status);
  });
});

// Dialog
$("addBtn").addEventListener("click", () => {
  $("form").reset();
  $("dialog").showModal();
  $("title").focus();
});
$("cancel").addEventListener("click", () => $("dialog").close());
$("form").addEventListener("submit", () => {
  const title = $("title").value.trim();
  if (!title) return;
  tasks.push({
    id: Date.now(),
    title,
    assignee: $("assignee").value,
    status: "todo",
  });
  update();
});

$("filter").addEventListener("change", (e) => { filter = e.target.value; render(); });

fillSelects();
render();
