(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const money = n => '$' + n.toFixed(2);

  const MAX_QTY = 10;
  const MAIN = { id: 'main', name: 'Ceramic Pour-Over Coffee Set', price: 68 };
  const GLAZES = { white: 'Matte White', sand: 'Speckled Sand', slate: 'Slate Blue', clay: 'Terracotta' };

  const RELATED = [
    { id: 'kettle', name: 'Gooseneck Kettle', meta: '0.9 L · matte black', price: 54, icon: 'kettle', tint: '#e9e4dc' },
    { id: 'filters', name: 'Cone Filters, 100 pack', meta: 'Unbleached #2', price: 9, icon: 'filters', tint: '#f1e6d2' },
    { id: 'beans', name: 'Ethiopia Guji Beans', meta: '250 g · light roast', price: 16, icon: 'beans', tint: '#efe0c8' },
    { id: 'scale', name: 'Brew Scale with Timer', meta: '0.1 g precision', price: 39, icon: 'scale', tint: '#e3e6e8' },
  ];

  /* ---------- Basket state ---------- */
  let basket = [];
  try { basket = JSON.parse(localStorage.getItem('kk-basket')) || []; } catch (e) {}
  const save = () => { try { localStorage.setItem('kk-basket', JSON.stringify(basket)); } catch (e) {} };

  function addItem(item, qty) {
    const key = item.id + (item.variant || '');
    const line = basket.find(l => l.key === key);
    if (line) line.qty = Math.min(line.qty + qty, 99);
    else basket.push({ key, name: item.name, variant: item.variant, price: item.price, qty });
    save(); renderBasket();
    const c = $('#basketCount'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
  }

  function renderBasket() {
    const list = $('#basketList');
    list.innerHTML = '';
    basket.forEach(l => {
      const li = document.createElement('li');
      li.innerHTML = `<div>${l.qty} × ${l.name}${l.variant ? `<small>${l.variant}</small>` : ''}<button type="button" data-remove="${l.key}">Remove</button></div><span>${money(l.price * l.qty)}</span>`;
      list.appendChild(li);
    });
    $('#basketEmpty').hidden = basket.length > 0;
    $('#basketCount').textContent = basket.reduce((s, l) => s + l.qty, 0);
    $('#basketTotal').textContent = money(basket.reduce((s, l) => s + l.price * l.qty, 0));
  }

  $('#basketList').addEventListener('click', e => {
    const k = e.target.dataset.remove;
    if (!k) return;
    basket = basket.filter(l => l.key !== k); save(); renderBasket();
  });

  const panel = $('#basketPanel'), bbtn = $('#basketBtn');
  function togglePanel(open) {
    panel.hidden = !open; bbtn.setAttribute('aria-expanded', open);
  }
  bbtn.addEventListener('click', () => togglePanel(panel.hidden));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') togglePanel(false); });
  document.addEventListener('click', e => {
    if (!panel.hidden && !panel.contains(e.target) && !bbtn.contains(e.target)) togglePanel(false);
  });
  $('#checkoutBtn').addEventListener('click', () => toast(basket.length ? 'Checkout is not part of this demo.' : 'Your basket is empty.'));

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  /* ---------- Gallery ---------- */
  const shots = $$('.shot'), thumbs = $$('.thumbs button');
  function showShot(i) {
    shots.forEach((s, n) => s.hidden = n !== i);
    thumbs.forEach((t, n) => t.setAttribute('aria-selected', n === i));
    $('#caption').textContent = shots[i].dataset.label;
    $('#stage').setAttribute('aria-label', shots[i].dataset.label);
  }
  thumbs.forEach((t, i) => {
    t.addEventListener('click', () => showShot(i));
    t.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      const n = (i + d + thumbs.length) % thumbs.length;
      thumbs[n].focus(); showShot(n);
    });
  });
  showShot(0);

  /* ---------- Glaze ---------- */
  $$('input[name=glaze]').forEach(r => r.addEventListener('change', () => {
    $('#product').dataset.glaze = r.value;
    $('#glazeName').textContent = GLAZES[r.value];
  }));

  /* ---------- Quantity ---------- */
  const qty = $('#qty');
  function clampQty() {
    let v = parseInt(qty.value, 10);
    if (isNaN(v) || v < 1) v = 1;
    if (v > MAX_QTY) { v = MAX_QTY; toast(`Maximum ${MAX_QTY} per order.`); }
    qty.value = v;
    $('#minus').disabled = v <= 1;
    $('#plus').disabled = v >= MAX_QTY;
    $('#lineTotal').textContent = money(v * MAIN.price);
    return v;
  }
  $('#minus').addEventListener('click', () => { qty.value = +qty.value - 1; clampQty(); });
  $('#plus').addEventListener('click', () => { qty.value = +qty.value + 1; clampQty(); });
  qty.addEventListener('change', clampQty);
  qty.addEventListener('input', () => { if (qty.value !== '') clampQty(); });
  clampQty();

  /* ---------- Add to basket ---------- */
  $('#buyForm').addEventListener('submit', e => {
    e.preventDefault();
    const n = clampQty();
    const glaze = GLAZES[$('input[name=glaze]:checked').value];
    addItem({ ...MAIN, variant: glaze }, n);
    const btn = $('.add');
    btn.classList.add('added'); btn.firstChild.textContent = '✓ Added · ';
    setTimeout(() => { btn.classList.remove('added'); btn.firstChild.textContent = 'Add to basket · '; }, 1500);
    toast(`${n} × ${MAIN.name} (${glaze}) added to basket`);
  });

  /* ---------- Delivery estimate ---------- */
  function addBusinessDays(d, n) {
    const r = new Date(d);
    while (n > 0) { r.setDate(r.getDate() + 1); if (r.getDay() % 6) n--; }
    return r;
  }
  const fmt = d => d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const now = new Date();
  $('#eta').textContent = `${fmt(addBusinessDays(now, 3))} – ${fmt(addBusinessDays(now, 5))}`;

  /* ---------- Customers also bought ---------- */
  const row = $('#relatedRow');
  RELATED.forEach(p => {
    const li = document.createElement('li');
    li.innerHTML = `<article class="card">
      <a class="img" href="#" style="--tint:${p.tint}" aria-hidden="true" tabindex="-1"><svg viewBox="0 0 200 200"><use href="#${p.icon}"/></svg></a>
      <div class="body">
        <h3><a href="#">${p.name}</a></h3>
        <span class="meta">${p.meta}</span>
        <div class="bottom"><strong>${money(p.price)}</strong>
        <button class="btn" type="button" aria-label="Add ${p.name} to basket">Add</button></div>
      </div></article>`;
    $('button', li).addEventListener('click', () => { addItem(p, 1); toast(`${p.name} added to basket`); });
    row.appendChild(li);
  });

  renderBasket();
})();
