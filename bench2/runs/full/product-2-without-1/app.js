(() => {
  const UNIT = 68;
  const MAX = 8; // stock
  const fmt = n => '£' + n.toFixed(2);
  const $ = s => document.querySelector(s);

  const basket = {}; // name -> {qty}
  const basketCount = () => Object.values(basket).reduce((a, b) => a + b, 0);

  /* ---------- Gallery ---------- */
  const views = [...document.querySelectorAll('.view')];
  const thumbs = [...document.querySelectorAll('.thumb')];
  const stage = $('#stage');
  const labels = ['the full set', 'the dripper', 'the cups'];

  // Thumbnails reuse the main SVG artwork
  thumbs.forEach((t, i) => { t.querySelector('svg').innerHTML = views[i].innerHTML; });

  function show(i) {
    views.forEach((v, j) => (v.hidden = j !== i));
    thumbs.forEach((t, j) => t.setAttribute('aria-pressed', String(j === i)));
    stage.setAttribute('aria-label', `Product image ${i + 1} of 3: ${labels[i]}`);
  }
  thumbs.forEach((t, i) => t.addEventListener('click', () => show(i)));

  /* ---------- Quantity ---------- */
  const qty = $('#qty'), minus = $('#minus'), plus = $('#plus'), total = $('#total'), status = $('#status');

  const getQty = () => {
    const n = parseInt(qty.value, 10);
    return Number.isFinite(n) ? Math.min(MAX, Math.max(1, n)) : 1;
  };
  function setQty(n) {
    n = Math.min(MAX, Math.max(1, n));
    qty.value = n;
    minus.disabled = n <= 1;
    plus.disabled = n >= MAX;
    total.textContent = fmt(n * UNIT);
  }
  minus.addEventListener('click', () => setQty(getQty() - 1));
  plus.addEventListener('click', () => setQty(getQty() + 1));
  qty.addEventListener('input', () => { qty.value = qty.value.replace(/\D/g, ''); if (qty.value) setQty(getQty()); });
  qty.addEventListener('blur', () => setQty(getQty()));
  qty.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp') { e.preventDefault(); setQty(getQty() + 1); }
    if (e.key === 'ArrowDown') { e.preventDefault(); setQty(getQty() - 1); }
  });
  setQty(1);

  /* ---------- Basket ---------- */
  const countEl = $('#basket-count'), link = document.querySelector('.basket-link');
  let timer;
  function say(msg, err) {
    status.textContent = msg;
    status.classList.toggle('error', !!err);
    clearTimeout(timer);
    timer = setTimeout(() => (status.textContent = ''), 4000);
  }
  function add(name, n) {
    basket[name] = (basket[name] || 0) + n;
    const c = basketCount();
    countEl.hidden = false;
    countEl.textContent = c;
    link.setAttribute('aria-label', `Basket, ${c} item${c === 1 ? '' : 's'}`);
    countEl.classList.remove('bump'); void countEl.offsetWidth; countEl.classList.add('bump');
  }

  $('#buy').addEventListener('submit', e => {
    e.preventDefault();
    const n = getQty();
    const glaze = document.querySelector('input[name=glaze]:checked').value;
    const name = `Ceramic Pour-Over Set (${glaze})`;
    const already = basket[name] || 0;
    if (already + n > MAX) {
      say(`Only ${MAX} in stock – you already have ${already} in your basket.`, true);
      return;
    }
    add(name, n);
    say(`Added ${n} × ${name} to your basket.`);
  });

  /* ---------- Customers also bought ---------- */
  const art = {
    kettle: `<rect width="200" height="200" fill="#e8e0d2"/><path d="M55 80h90l8 70q1 10-9 10H56q-10 0-9-10l8-70Z" fill="#2f3335"/><path d="M60 80q40-32 80 0" fill="none" stroke="#2f3335" stroke-width="9"/><path d="M145 100q35-25 38-48" fill="none" stroke="#2f3335" stroke-width="8" stroke-linecap="round"/><circle cx="100" cy="52" r="7" fill="#b8742f"/>`,
    grinder: `<rect width="200" height="200" fill="#e4e8e4"/><path d="M62 62h76l-8 24H70l-8-24Z" fill="#8a6a4c"/><rect x="66" y="86" width="68" height="70" rx="6" fill="#c9a77d"/><rect x="56" y="156" width="88" height="12" rx="4" fill="#8a6a4c"/><path d="M138 70h26v-14" fill="none" stroke="#8a6a4c" stroke-width="7" stroke-linecap="round"/><circle cx="164" cy="52" r="7" fill="#8a6a4c"/>`,
    filters: `<rect width="200" height="200" fill="#efe6d8"/><path d="M40 70h120l-50 85H90L40 70Z" fill="#fbf8f1" stroke="#cdbfa8" stroke-width="3"/><path d="M52 70l48 85M148 70l-48 85" stroke="#e1d6c2" stroke-width="2"/><ellipse cx="100" cy="70" rx="60" ry="9" fill="#f3ecde" stroke="#cdbfa8" stroke-width="3"/>`,
    mug: `<rect width="200" height="200" fill="#e9e1d6"/><path d="M52 70h82l-6 76q-2 14-16 14H74q-14 0-16-14l-6-76Z" fill="#d9c9ad"/><path d="M134 84q32 2 26 26t-32 20" fill="none" stroke="#d9c9ad" stroke-width="10"/><ellipse cx="93" cy="71" rx="41" ry="6" fill="#5a3a28"/>`
  };
  const items = [
    { name: 'Gooseneck Kettle', meta: 'Matte black · 0.9 L', price: 54, art: 'kettle' },
    { name: 'Hand Coffee Grinder', meta: 'Ceramic burrs · Walnut', price: 46, art: 'grinder' },
    { name: 'Cone Filters #2', meta: 'Unbleached · 100 pack', price: 7.5, art: 'filters' },
    { name: 'Stoneware Mug', meta: 'Oat glaze · 300 ml', price: 16, art: 'mug' }
  ];
  $('#cards').innerHTML = items.map((it, i) => `
    <li class="card">
      <svg viewBox="0 0 200 200" role="img" aria-label="${it.name}">${art[it.art]}</svg>
      <div class="card-body">
        <h3>${it.name}</h3>
        <span class="meta">${it.meta}</span>
        <div class="row">
          <span class="p">${fmt(it.price)}</span>
          <button type="button" data-i="${i}" aria-label="Add ${it.name} to basket">Add</button>
        </div>
      </div>
    </li>`).join('');
  $('#cards').addEventListener('click', e => {
    const b = e.target.closest('button[data-i]');
    if (!b) return;
    const it = items[b.dataset.i];
    add(it.name, 1);
    say(`Added ${it.name} to your basket.`);
    b.textContent = 'Added ✓';
    setTimeout(() => (b.textContent = 'Add'), 1500);
  });
})();
