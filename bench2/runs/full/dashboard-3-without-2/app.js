(() => {
  const first = ["Ava","Liam","Noah","Emma","Olivia","Mia","Lucas","Ethan","Zoe","Leo","Nora","Ivy","Omar","Aya","Kai","Sara","Emir","Defne","Can","Elif","Jon","Maya","Finn","Ruby","Hugo"];
  const last = ["Smith","Johnson","Brown","Davis","Wilson","Moore","Taylor","Clark","Lewis","Young","Yilmaz","Kaya","Demir","Sahin","Lopez"];
  const roles = ["Admin", "Editor", "Viewer"];

  let users = first.map((f, i) => {
    const l = last[(i * 7) % last.length];
    return { id: i + 1, name: `${f} ${l}`, email: `${f}.${l}@example.com`.toLowerCase(), role: roles[i % 3] };
  });

  const state = { q: "", role: "", page: 1, size: 10 };
  const $ = id => document.getElementById(id);
  const rowsEl = $("rows"), dlg = $("editDialog"), form = $("editForm");
  let editingId = null;

  function filtered() {
    const q = state.q.trim().toLowerCase();
    return users.filter(u =>
      (!state.role || u.role === state.role) &&
      (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)));
  }

  function render() {
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / state.size));
    state.page = Math.min(state.page, pages);
    const start = (state.page - 1) * state.size;
    const slice = list.slice(start, start + state.size);

    rowsEl.replaceChildren();
    if (!slice.length) {
      const tr = rowsEl.insertRow();
      const td = tr.insertCell();
      td.colSpan = 4; td.className = "empty"; td.textContent = "No users found.";
    }
    for (const u of slice) {
      const tr = rowsEl.insertRow();
      tr.insertCell().textContent = u.name;
      tr.insertCell().textContent = u.email;
      const badge = document.createElement("span");
      badge.className = "badge " + u.role;
      badge.textContent = u.role;
      tr.insertCell().append(badge);
      const act = tr.insertCell();
      act.className = "actions";
      const edit = document.createElement("button");
      edit.textContent = "Edit";
      edit.dataset.action = "edit"; edit.dataset.id = u.id;
      edit.setAttribute("aria-label", `Edit ${u.name}`);
      const del = document.createElement("button");
      del.textContent = "Remove"; del.className = "danger";
      del.dataset.action = "remove"; del.dataset.id = u.id;
      del.setAttribute("aria-label", `Remove ${u.name}`);
      act.append(edit, del);
    }

    $("count").textContent = `${list.length} user${list.length === 1 ? "" : "s"}`;
    $("pageInfo").textContent = `Page ${state.page} of ${pages}`;
    $("prev").disabled = state.page <= 1;
    $("next").disabled = state.page >= pages;
  }

  $("search").addEventListener("input", e => { state.q = e.target.value; state.page = 1; render(); });
  $("role").addEventListener("change", e => { state.role = e.target.value; state.page = 1; render(); });
  $("pageSize").addEventListener("change", e => { state.size = +e.target.value; state.page = 1; render(); });
  $("prev").addEventListener("click", () => { state.page--; render(); });
  $("next").addEventListener("click", () => { state.page++; render(); });

  rowsEl.addEventListener("click", e => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const user = users.find(u => u.id === +btn.dataset.id);
    if (!user) return;
    if (btn.dataset.action === "remove") {
      if (confirm(`Remove ${user.name}?`)) {
        users = users.filter(u => u.id !== user.id);
        render();
      }
    } else {
      editingId = user.id;
      form.name.value = user.name;
      form.email.value = user.email;
      form.role.value = user.role;
      dlg.showModal();
    }
  });

  $("cancelEdit").addEventListener("click", () => dlg.close());
  form.addEventListener("submit", () => {
    const u = users.find(x => x.id === editingId);
    if (u) {
      u.name = form.name.value.trim();
      u.email = form.email.value.trim();
      u.role = form.role.value;
    }
    render();
  });

  render();
})();
