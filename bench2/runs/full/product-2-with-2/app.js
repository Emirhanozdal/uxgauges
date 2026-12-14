(() => {
  const UNIT = 64, MAX = 10, FREE_SHIP = 50;
  const $ = (s) => document.querySelector(s);
  const money = (n) => "£" + n.toFixed(2);

  // ---------- Gallery ----------
  const stageImg = $("#stage-img");
  document.querySelectorAll(".thumb").forEach((t) =>
    t.addEventListener("click", () => {
      document.querySelectorAll(".thumb").forEach((o) => {
        o.classList.toggle("is-active", o === t);
        o.setAttribute("aria-pressed", o === t);
      });
      stageImg.querySelector("use").setAttribute("href", "#" + t.dataset.img);
      stageImg.setAttribute("aria-label", t.dataset.alt);
    })
  );

  // ---------- Glaze ----------
  const glazeName = $("#glaze-name");
  document.querySelectorAll('input[name="glaze"]').forEach((r) =>
    r.addEventListener("change", () => {
      const root = document.documentElement.style;
      root.setProperty("--glaze", r.dataset.glaze);
      root.setProperty("--glaze-dark", r.dataset.dark);
      glazeName.textContent = r.value;
    })
  );

  // ---------- Quantity ----------
  const qty = $("#qty"), minus = $("#qty-minus"), plus = $("#qty-plus");
  const status = $("#status");
  const readQty = () => {
    const n = parseInt(qty.value, 10);
    return Number.isNaN(n) ? 1 : Math.min(MAX, Math.max(1, n));
  };
  const syncQty = () => {
    const n = readQty();
    qty.value = n;
    minus.disabled = n <= 1;
    plus.disabled = n >= MAX;
    $("#add-total").textContent = money(n * UNIT);
  };
  minus.addEventListener("click", () => { qty.value = readQty() - 1; syncQty(); });
  plus.addEventListener("click", () => { qty.value = readQty() + 1; syncQty(); });
  qty.addEventListener("change", syncQty);
  qty.addEventListener("input", () => {
    $("#add-total").textContent = money(readQty() * UNIT);
  });

  // ---------- Basket ----------
  let items = [];
  try { items = JSON.parse(localStorage.getItem("basket") || "[]"); } catch (e) { items = []; }
  const save = () => { try { localStorage.setItem("basket", JSON.stringify(items)); } catch (e) {} };

  const drawer = $("#basket"), scrim = $("#scrim"), toggle = $("#basket-toggle");
  const list = $("#basket-items");

  function render() {
    const count = items.reduce((a, i) => a + i.qty, 0);
    const sub = items.reduce((a, i) => a + i.qty * i.price, 0);
    const badge = $("#basket-count");
    badge.textContent = count;
    badge.setAttribute("aria-label", count + (count === 1 ? " item" : " items"));
    $("#basket-empty").hidden = items.length > 0;
    $("#subtotal").textContent = money(sub);
    $("#checkout").disabled = !items.length;
    $("#ship-note").textContent = !items.length ? "" :
      sub >= FREE_SHIP ? "You qualify for free standard delivery."
        : `Add ${money(FREE_SHIP - sub)} more for free standard delivery.`;

    list.innerHTML = "";
    items.forEach((it, idx) => {
      const li = document.createElement("li");
      li.innerHTML = `
        <svg viewBox="0 0 ${it.icon.startsWith("r-") ? 120 : 400} ${it.icon.startsWith("r-") ? 120 : 400}" aria-hidden="true" style="${it.style || ""}"><use href="#${it.icon}"/></svg>
        <div><div class="bi-name"></div><div class="bi-meta"></div></div>
        <div class="bi-right"><div></div><button type="button" class="bi-remove">Remove</button></div>`;
      li.querySelector(".bi-name").textContent = it.name;
      li.querySelector(".bi-meta").textContent = (it.variant ? it.variant + " · " : "") + "Qty " + it.qty;
      li.querySelector(".bi-right div").textContent = money(it.qty * it.price);
      const rm = li.querySelector(".bi-remove");
      rm.setAttribute("aria-label", "Remove " + it.name + " from basket");
      rm.addEventListener("click", () => {
        items.splice(idx, 1); save(); render();
        (items.length ? list.querySelector(".bi-remove") : $("#basket-close")).focus();
      });
      list.appendChild(li);
    });
  }

  function add(item) {
    const found = items.find((i) => i.id === item.id && i.variant === item.variant);
    if (found) found.qty = Math.min(99, found.qty + item.qty); else items.push(item);
    save(); render();
  }

  function openBasket() {
    drawer.hidden = scrim.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    $("#basket-close").focus();
  }
  function closeBasket() {
    drawer.hidden = scrim.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    toggle.focus();
  }
  toggle.addEventListener("click", () => (drawer.hidden ? openBasket() : closeBasket()));
  $("#basket-close").addEventListener("click", closeBasket);
  scrim.addEventListener("click", closeBasket);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !drawer.hidden) closeBasket();
    // keep Tab inside the open drawer
    if (e.key === "Tab" && !drawer.hidden) {
      const f = [...drawer.querySelectorAll("button:not(:disabled)")];
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (!drawer.contains(document.activeElement)) { first.focus(); e.preventDefault(); }
      else if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
    }
  });
  $("#checkout").addEventListener("click", () => alert("Demo only: checkout isn't wired up."));

  // Main product add
  $("#buy").addEventListener("submit", (e) => {
    e.preventDefault();
    syncQty();
    const n = readQty();
    const g = document.querySelector('input[name="glaze"]:checked');
    add({ id: "set", name: "Ceramic Pour-Over Set", variant: g.value, price: UNIT, qty: n, icon: "img-set",
          style: `--glaze:${g.dataset.glaze};--glaze-dark:${g.dataset.dark}` });
    status.className = "status";
    status.textContent = `Added ${n} × Pour-Over Set (${g.value}) to your basket.`;
  });

  // Related adds
  document.querySelectorAll(".mini").forEach((b) =>
    b.addEventListener("click", () => {
      add({ id: b.dataset.id, name: b.dataset.name, variant: "", price: parseFloat(b.dataset.price), qty: 1, icon: b.dataset.icon });
      status.className = "status";
      status.textContent = `Added ${b.dataset.name} to your basket.`;
      const orig = b.firstChild.textContent;
      b.firstChild.textContent = "Added ✓";
      setTimeout(() => (b.firstChild.textContent = orig), 1500);
    })
  );

  syncQty();
  render();
})();
