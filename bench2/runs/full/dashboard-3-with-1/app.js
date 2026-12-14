(function () {
  const first = ["Ava","Liam","Noah","Emma","Mia","Lucas","Zoe","Ethan","Ivy","Omar","Sara","Kenji","Lena","Mateo","Nora","Ravi","Tess","Yusuf","Hana","Felix","Cleo","Dmitri","Amara","Jonas","Priya"];
  const last = ["Smith","Jones","Brown","Khan","Lopez","Garcia","Chen","Novak","Silva","Ivanov","Kaya","Nguyen","Rossi"];
  const roles = ["Admin", "Editor", "Viewer"];

  let users = Array.from({ length: 47 }, (_, i) => {
    const f = first[i % first.length], l = last[(i * 7) % last.length];
    const d = new Date(2024, i % 12, (i * 3) % 28 + 1);
    return {
      id: i + 1,
      name: `${f} ${l}`,
      email: `${f}.${l}${i}@example.com`.toLowerCase(),
      role: roles[(i * 5) % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2],
      joined: d.toISOString().slice(0, 10),
    };
  });

  const $ = (id) => document.getElementById(id);
  const state = { q: "", role: "", page: 1, size: 5 };
  let editingId = null, deletingId = null;

  function filtered() {
    const q = state.q.trim().toLowerCase();
    return users.filter((u) =>
      (!state.role || u.role === state.role) &&
      (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)));
  }

  function el(tag, props = {}, ...kids) {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  }

  function render() {
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / state.size));
    state.page = Math.min(state.page, pages);
    const start = (state.page - 1) * state.size;
    const slice = list.slice(start, start + state.size);

    const tbody = $("rows");
    tbody.replaceChildren(...slice.map((u) => {
      const edit = el("button", { type: "button", textContent: "Edit" });
      edit.setAttribute("aria-label", `Edit ${u.name}`);
      edit.onclick = () => openEdit(u.id);
      const rm = el("button", { type: "button", className: "remove", textContent: "Remove" });
      rm.setAttribute("aria-label", `Remove ${u.name}`);
      rm.onclick = () => openDelete(u.id);
      return el("tr", {},
        el("td", { textContent: u.name }),
        el("td", { textContent: u.email }),
        el("td", {}, el("span", { className: "badge " + u.role, textContent: u.role })),
        el("td", { textContent: u.joined }),
        el("td", { className: "actions" }, edit, rm));
    }));

    $("empty").hidden = list.length > 0;
    $("summary").textContent = list.length
      ? `Showing ${start + 1}–${start + slice.length} of ${list.length} users`
      : "0 users";
    $("pageInfo").textContent = `Page ${state.page} of ${pages}`;
    $("prev").disabled = state.page <= 1;
    $("next").disabled = state.page >= pages;
  }

  function openEdit(id) {
    const u = users.find((x) => x.id === id);
    editingId = id;
    $("eName").value = u.name;
    $("eEmail").value = u.email;
    $("eRole").value = u.role;
    $("editDlg").showModal();
  }

  function openDelete(id) {
    const u = users.find((x) => x.id === id);
    deletingId = id;
    $("delMsg").textContent = `${u.name} (${u.email}) will be removed. This can't be undone.`;
    $("delDlg").showModal();
  }

  $("editForm").addEventListener("submit", () => {
    const u = users.find((x) => x.id === editingId);
    if (u) {
      u.name = $("eName").value.trim();
      u.email = $("eEmail").value.trim();
      u.role = $("eRole").value;
    }
    render();
  });
  $("eCancel").onclick = () => $("editDlg").close();
  $("dCancel").onclick = () => $("delDlg").close();
  $("delDlg").querySelector("form").addEventListener("submit", () => {
    users = users.filter((x) => x.id !== deletingId);
    render();
  });

  $("search").addEventListener("input", (e) => { state.q = e.target.value; state.page = 1; render(); });
  $("role").addEventListener("change", (e) => { state.role = e.target.value; state.page = 1; render(); });
  $("pageSize").addEventListener("change", (e) => { state.size = +e.target.value; state.page = 1; render(); });
  $("prev").onclick = () => { state.page--; render(); };
  $("next").onclick = () => { state.page++; render(); };

  render();
})();
