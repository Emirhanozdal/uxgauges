(() => {
  const first = ["Ava","Liam","Noah","Emma","Olivia","Mason","Sophia","Ethan","Mia","Lucas","Zoe","Ella","Leo","Nora","Omar","Aylin","Mert","Elif","Can","Selin"];
  const last = ["Smith","Johnson","Brown","Davis","Miller","Wilson","Moore","Taylor","Clark","Lewis","Yilmaz","Kaya","Demir","Sahin","Celik"];
  const roles = ["Admin", "Editor", "Viewer"];

  let users = Array.from({ length: 47 }, (_, i) => {
    const f = first[i % first.length], l = last[(i * 7) % last.length];
    return { id: i + 1, name: `${f} ${l}`, email: `${f}.${l}${i + 1}@example.com`.toLowerCase(), role: roles[(i * 5) % 3] };
  });

  const state = { q: "", role: "", page: 1, size: 10, editing: null };
  const $ = id => document.getElementById(id);
  const rows = $("rows"), dlg = $("dlg"), form = $("form");

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function filtered() {
    const q = state.q.trim().toLowerCase();
    return users.filter(u =>
      (!state.role || u.role === state.role) &&
      (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)));
  }

  function render() {
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / state.size));
    state.page = Math.min(Math.max(1, state.page), pages);
    const start = (state.page - 1) * state.size;
    const slice = list.slice(start, start + state.size);

    rows.innerHTML = slice.length
      ? slice.map(u => `<tr>
          <td>${esc(u.name)}</td>
          <td>${esc(u.email)}</td>
          <td><span class="badge ${esc(u.role)}">${esc(u.role)}</span></td>
          <td class="actions">
            <button data-edit="${u.id}">Edit</button>
            <button class="danger" data-remove="${u.id}">Remove</button>
          </td></tr>`).join("")
      : `<tr><td colspan="4" class="empty">No users match your filters.</td></tr>`;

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

  rows.addEventListener("click", e => {
    const edit = e.target.closest("[data-edit]");
    const rem = e.target.closest("[data-remove]");
    if (edit) {
      const u = users.find(x => x.id === +edit.dataset.edit);
      state.editing = u.id;
      form.name.value = u.name;
      form.email.value = u.email;
      form.role.value = u.role;
      dlg.showModal();
    } else if (rem) {
      const u = users.find(x => x.id === +rem.dataset.remove);
      if (confirm(`Remove ${u.name}?`)) {
        users = users.filter(x => x.id !== u.id);
        render();
      }
    }
  });

  form.addEventListener("submit", () => {
    const u = users.find(x => x.id === state.editing);
    if (u) {
      u.name = form.name.value.trim();
      u.email = form.email.value.trim();
      u.role = form.role.value;
    }
    render();
  });
  $("cancel").addEventListener("click", () => dlg.close());

  render();
})();
