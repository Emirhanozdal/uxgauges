(() => {
  const first = ["Ava","Liam","Noah","Emma","Olivia","Mia","Lucas","Ethan","Zoe","Leo","Nora","Omar","Ayşe","Can","Elif","Mert","Sofia","Hugo","Iris","Jack"];
  const last = ["Smith","Johnson","Brown","Davies","Yılmaz","Kaya","Demir","Garcia","Rossi","Novak","Khan","Lee","Wong","Silva","Müller"];
  const roles = ["Admin", "Editor", "Viewer"];

  let users = Array.from({ length: 47 }, (_, i) => {
    const f = first[i % first.length], l = last[(i * 7) % last.length];
    return {
      id: i + 1,
      name: `${f} ${l}`,
      email: `${f}.${l}${i + 1}@example.com`.toLowerCase(),
      role: roles[(i * 5) % 3],
    };
  });

  const state = { q: "", role: "", page: 1, size: 5 };
  const $ = (id) => document.getElementById(id);
  const rows = $("rows");

  function filtered() {
    const q = state.q.trim().toLowerCase();
    return users.filter((u) =>
      (!state.role || u.role === state.role) &&
      (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
    );
  }

  function render() {
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / state.size));
    state.page = Math.min(state.page, pages);
    const start = (state.page - 1) * state.size;
    const slice = list.slice(start, start + state.size);

    rows.replaceChildren(...slice.map((u) => {
      const tr = document.createElement("tr");
      const cell = (text) => { const td = document.createElement("td"); td.textContent = text; return td; };
      tr.append(cell(u.name), cell(u.email));
      const roleTd = document.createElement("td");
      const badge = document.createElement("span");
      badge.className = "badge " + u.role.toLowerCase();
      badge.textContent = u.role;
      roleTd.append(badge);
      const act = document.createElement("td");
      act.className = "actions";
      const edit = document.createElement("button");
      edit.type = "button"; edit.textContent = "Edit";
      edit.setAttribute("aria-label", `Edit ${u.name}`);
      edit.addEventListener("click", () => openEdit(u));
      const del = document.createElement("button");
      del.type = "button"; del.textContent = "Remove"; del.className = "danger";
      del.setAttribute("aria-label", `Remove ${u.name}`);
      del.addEventListener("click", () => openDelete(u));
      act.append(edit, del);
      tr.append(roleTd, act);
      return tr;
    }));

    $("empty").hidden = list.length > 0;
    $("summary").textContent = list.length
      ? `Showing ${start + 1}–${start + slice.length} of ${list.length} users`
      : "0 users";
    $("pageInfo").textContent = `Page ${state.page} of ${pages}`;
    $("prev").disabled = state.page <= 1;
    $("next").disabled = state.page >= pages;
  }

  let timer;
  $("search").addEventListener("input", (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => { state.q = e.target.value; state.page = 1; render(); }, 150);
  });
  $("role").addEventListener("change", (e) => { state.role = e.target.value; state.page = 1; render(); });
  $("pageSize").addEventListener("change", (e) => { state.size = +e.target.value; state.page = 1; render(); });
  $("prev").addEventListener("click", () => { state.page--; render(); });
  $("next").addEventListener("click", () => { state.page++; render(); });

  // Edit
  let editing = null;
  const editDialog = $("editDialog");
  function openEdit(u) {
    editing = u;
    $("editName").value = u.name;
    $("editEmail").value = u.email;
    $("editRole").value = u.role;
    editDialog.showModal();
  }
  $("editCancel").addEventListener("click", () => editDialog.close());
  $("editForm").addEventListener("submit", () => {
    if (!editing) return;
    editing.name = $("editName").value.trim();
    editing.email = $("editEmail").value.trim();
    editing.role = $("editRole").value;
    editing = null;
    render();
  });

  // Remove
  let removing = null;
  const deleteDialog = $("deleteDialog");
  function openDelete(u) {
    removing = u;
    $("deleteMsg").textContent = `Remove ${u.name} (${u.email})? This cannot be undone.`;
    deleteDialog.showModal();
  }
  $("deleteCancel").addEventListener("click", () => deleteDialog.close("cancel"));
  deleteDialog.addEventListener("close", () => {
    if (deleteDialog.returnValue === "ok" && removing) {
      users = users.filter((u) => u.id !== removing.id);
      render();
    }
    removing = null;
    deleteDialog.returnValue = "";
  });

  render();
})();
