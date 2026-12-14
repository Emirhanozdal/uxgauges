const PAGE_SIZE = 8;
const first = ["Ava","Liam","Noah","Emma","Olivia","Mia","Lucas","Zoe","Ethan","Ivy","Leo","Nora","Ada","Omar","Yuki","Sara","Ravi","Elif","Hugo","Maya","Finn","Lena","Kai","Rosa"];
const last = ["Smith","Johnson","Brown","Lee","Garcia","Khan","Muller","Rossi","Kim","Silva","Novak","Yilmaz"];
const roles = ["Admin", "Editor", "Viewer"];

let users = first.map((f, i) => {
  const l = last[(i * 5) % last.length];
  return { id: i + 1, name: `${f} ${l}`, email: `${f}.${l}@example.com`.toLowerCase(), role: roles[i % 3] };
});

let page = 1;
let editingId = null;
let deletingId = null;

const $ = id => document.getElementById(id);
const rows = $("rows"), search = $("search"), roleSel = $("role");

function filtered() {
  const q = search.value.trim().toLowerCase();
  const r = roleSel.value;
  return users.filter(u =>
    (!r || u.role === r) &&
    (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)));
}

function render() {
  const list = filtered();
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  page = Math.min(page, pages);
  const start = (page - 1) * PAGE_SIZE;
  const slice = list.slice(start, start + PAGE_SIZE);

  rows.replaceChildren();
  if (!slice.length) {
    const tr = rows.insertRow();
    const td = tr.insertCell();
    td.colSpan = 4; td.className = "empty"; td.textContent = "No users found.";
  }
  for (const u of slice) {
    const tr = rows.insertRow();
    tr.insertCell().textContent = u.name;
    tr.insertCell().textContent = u.email;
    const badge = document.createElement("span");
    badge.className = `badge ${u.role}`;
    badge.textContent = u.role;
    tr.insertCell().append(badge);
    const act = tr.insertCell();
    act.className = "actions";
    const edit = document.createElement("button");
    edit.textContent = "Edit";
    edit.setAttribute("aria-label", `Edit ${u.name}`);
    edit.onclick = () => openEdit(u.id);
    const del = document.createElement("button");
    del.textContent = "Remove";
    del.setAttribute("aria-label", `Remove ${u.name}`);
    del.onclick = () => openDelete(u.id);
    act.append(edit, del);
  }

  $("count").textContent = `${list.length} user${list.length === 1 ? "" : "s"}`;
  $("pageinfo").textContent = `Page ${page} of ${pages}`;
  $("prev").disabled = page <= 1;
  $("next").disabled = page >= pages;
}

function openEdit(id) {
  const u = users.find(x => x.id === id);
  editingId = id;
  const f = $("editForm");
  f.name.value = u.name; f.email.value = u.email; f.role.value = u.role;
  $("editDlg").showModal();
}

function openDelete(id) {
  const u = users.find(x => x.id === id);
  deletingId = id;
  $("delText").textContent = `${u.name} (${u.email}) will be removed.`;
  $("delDlg").showModal();
}

$("editForm").addEventListener("submit", () => {
  const f = $("editForm");
  const u = users.find(x => x.id === editingId);
  if (u) { u.name = f.name.value.trim(); u.email = f.email.value.trim(); u.role = f.role.value; }
  render();
});
$("cancelEdit").onclick = () => $("editDlg").close();

$("delDlg").addEventListener("close", () => {
  if ($("delDlg").returnValue === "ok") {
    users = users.filter(u => u.id !== deletingId);
    render();
  }
  $("delDlg").returnValue = "";
});

let timer;
search.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(() => { page = 1; render(); }, 150);
});
roleSel.addEventListener("change", () => { page = 1; render(); });
$("prev").onclick = () => { page--; render(); };
$("next").onclick = () => { page++; render(); };

render();
