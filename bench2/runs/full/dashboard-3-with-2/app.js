(() => {
  const first = ["Ava","Liam","Noah","Emma","Olivia","Mason","Sofia","Lucas","Mia","Ethan","Zoe","Leo","Nora","Omar","Priya","Kenji","Ines","Hugo","Lena","Marco","Yara","Theo","Aida","Ravi","Elif"];
  const last = ["Smith","Johnson","Brown","Garcia","Miller","Davis","Khan","Silva","Chen","Novak","Kaya","Rossi","Müller","Sato","Ali"];
  const roles = ["Admin", "Editor", "Viewer"];

  let users = Array.from({ length: 47 }, (_, i) => {
    const f = first[i % first.length], l = last[(i * 7) % last.length];
    return {
      id: i + 1,
      name: `${f} ${l}`,
      email: `${f}.${l}${i + 1}@example.com`.toLowerCase(),
      role: roles[(i * 5) % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2],
      status: i % 6 === 5 ? "Suspended" : "Active",
    };
  });

  const $ = (id) => document.getElementById(id);
  const state = { q: "", role: "", page: 1, size: 5 };
  let editingId = null, deletingId = null, lastTrigger = null;

  const filtered = () => {
    const q = state.q.trim().toLowerCase();
    return users.filter((u) =>
      (!state.role || u.role === state.role) &&
      (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)));
  };

  function render() {
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / state.size));
    state.page = Math.min(state.page, pages);
    const start = (state.page - 1) * state.size;
    const slice = list.slice(start, start + state.size);

    const body = $("rows");
    body.replaceChildren(...slice.map((u) => {
      const tr = document.createElement("tr");
      const cell = (text) => { const td = document.createElement("td"); td.textContent = text; return td; };
      tr.append(cell(u.name), cell(u.email));

      const roleTd = document.createElement("td");
      const badge = document.createElement("span");
      badge.className = `badge ${u.role}`;
      badge.textContent = u.role;
      roleTd.append(badge);

      const statusTd = cell(u.status);
      statusTd.className = `status-${u.status}`;

      const act = document.createElement("td");
      act.className = "actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "Edit";
      edit.setAttribute("aria-label", `Edit ${u.name}`);
      edit.addEventListener("click", () => openEdit(u.id, edit));
      const del = document.createElement("button");
      del.type = "button";
      del.className = "danger-outline";
      del.textContent = "Remove";
      del.setAttribute("aria-label", `Remove ${u.name}`);
      del.addEventListener("click", () => openDelete(u.id, del));
      act.append(edit, del);

      tr.append(roleTd, statusTd, act);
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

  function openEdit(id, trigger) {
    const u = users.find((x) => x.id === id);
    editingId = id; lastTrigger = trigger;
    $("eName").value = u.name;
    $("eEmail").value = u.email;
    $("eRole").value = u.role;
    $("eStatus").value = u.status;
    $("editDialog").showModal();
  }

  function openDelete(id, trigger) {
    const u = users.find((x) => x.id === id);
    deletingId = id; lastTrigger = trigger;
    $("deleteText").textContent = `Remove ${u.name} (${u.email})? This cannot be undone.`;
    $("deleteDialog").showModal();
  }

  $("editForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const u = users.find((x) => x.id === editingId);
    if (u) {
      u.name = $("eName").value.trim();
      u.email = $("eEmail").value.trim();
      u.role = $("eRole").value;
      u.status = $("eStatus").value;
    }
    $("editDialog").close();
    render();
  });
  $("editCancel").addEventListener("click", () => $("editDialog").close());
  $("deleteCancel").addEventListener("click", () => $("deleteDialog").close());
  $("deleteConfirm").addEventListener("click", () => {
    users = users.filter((u) => u.id !== deletingId);
    $("deleteDialog").close();
    render();
  });
  for (const d of ["editDialog", "deleteDialog"]) {
    $(d).addEventListener("close", () => {
      // Restore focus; the trigger may have been removed from the DOM.
      if (lastTrigger && lastTrigger.isConnected) lastTrigger.focus();
      else $("search").focus();
    });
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

  render();
})();
