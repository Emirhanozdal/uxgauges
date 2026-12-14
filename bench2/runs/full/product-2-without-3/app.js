(() => {
  const UNIT = 48;
  const MAX = 10;
  const fmt = n => '£' + n.toFixed(2);
  const $ = id => document.getElementById(id);

  const GLAZES = [
    { name: 'Oat', body: '#e9dcc3', rim: '#d6c4a2', bg: '#efe7da' },
    { name: 'Slate', body: '#6d7479', rim: '#555c61', bg: '#dfe3e3' },
    { name: 'Terracotta', body: '#c0714d', rim: '#a05a3a', bg: '#f1ddd0' },
  ];
  let glaze = GLAZES[0];

  /* ---------- Illustrations (inline SVG, no external assets) ---------- */
  const dripper = g => `
    <path d="M60 70h80l-22 44h-36z" fill="${g.body}" stroke="${g.rim}" stroke-width="3"/>
    <ellipse cx="100" cy="70" rx="40" ry="8" fill="${g.rim}"/>
    <path d="M78 80l8 30M92 80l4 32M108 80l-4 32M122 80l-8 30" stroke="${g.rim}" stroke-width="2" opacity=".6"/>`;
  const carafe = g => `
    <path d="M70 120h60l12 70q0 12-12 12H70q-12 0-12-12z" fill="${g.body}" stroke="${g.rim}" stroke-width="3"/>
    <rect x="80" y="112" width="40" height="10" rx="3" fill="${g.rim}"/>
    <path d="M142 140q26 4 20 30" fill="none" stroke="${g.rim}" stroke-width="8" stroke-linecap="round"/>`;
  const cup = (g, x, y, s = 1) => `
    <g transform="translate(${x} ${y}) scale(${s})">
      <path d="M0 0h54l-6 40q-1 8-9 8H15q-8 0-9-8z" fill="${g.body}" stroke="${g.rim}" stroke-width="3"/>
      <path d="M54 8q18 2 12 20-3 8-14 8" fill="none" stroke="${g.rim}" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="27" cy="2" rx="27" ry="4" fill="${g.rim}"/>
    </g>`;

  const scenes = {
    set: g => `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="200" height="200" fill="${g.bg}"/><ellipse cx="100" cy="196" rx="90" ry="8" fill="#0001"/>
      <g transform="translate(0 -22)">${carafe(g)}${dripper(g).replace(/translate/g, 'translate')}</g>
      ${cup(g, 14, 160, .6)}${cup(g, 150, 168, .5)}</svg>`,
    dripper: g => `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="200" height="200" fill="${g.bg}"/><g transform="translate(0 20) scale(1)">${dripper(g)}</g>
      <rect x="70" y="140" width="60" height="6" rx="3" fill="#0002"/></svg>`,
    cups: g => `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="200" height="200" fill="${g.bg}"/>${cup(g, 20, 90, 1.3)}${cup(g, 100, 110, 1.3)}</svg>`,
    carafe: g => `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="200" height="200" fill="${g.bg}"/><g transform="translate(0 -30)">${carafe(g)}</g></svg>`,
  };

  const mini = (kind, color) => {
    const g = { body: color[0], rim: color[1], bg: color[2] };
    return scenes[kind](g);
  };

  /* ---------- Gallery ---------- */
  const views = [
    ['set', 'Full set'], ['dripper', 'Dripper'], ['carafe', 'Carafe'], ['cups', 'Cups'],
  ];
  let view = 0;
  const stage = $('stage'), thumbs = $('thumbs');

  function renderGallery() {
    stage.innerHTML = scenes[views[view][0]](glaze);
    stage.setAttribute('aria-label', `${views[view][1]} in ${glaze.name} glaze`);
    thumbs.innerHTML = '';
    views.forEach(([k, label], i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-label', label);
      b.setAttribute('aria-selected', i === view);
      b.innerHTML = scenes[k](glaze);
      b.onclick = () => { view = i; renderGallery(); };
      thumbs.appendChild(b);
    });
  }

  /* ---------- Glaze swatches ---------- */
  const sw = $('swatches');
  const legend = document.querySelector('.options legend');
  function renderSwatches() {
    legend.innerHTML = `Glaze: <b>${glaze.name}</b>`;
    sw.innerHTML = '';
    GLAZES.forEach(g => {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.background = g.body;
      b.setAttribute('aria-label', g.name);
      b.setAttribute('aria-pressed', g === glaze);
      b.onclick = () => { glaze = g; renderSwatches(); renderGallery(); };
      sw.appendChild(b);
    });
  }

  /* ---------- Quantity ---------- */
  const qty = $('qty'), minus = $('minus'), plus = $('plus');
  const getQty = () => Math.min(MAX, Math.max(1, parseInt(qty.value, 10) || 1));
  function syncQty() {
    const q = getQty();
    qty.value = q;
    minus.disabled = q <= 1;
    plus.disabled = q >= MAX;
    $('lineTotal').textContent = fmt(q * UNIT);
  }
  minus.onclick = () => { qty.value = getQty() - 1; syncQty(); };
  plus.onclick = () => { qty.value = getQty() + 1; syncQty(); };
  qty.addEventListener('change', syncQty);
  qty.addEventListener('input', () => {
    if (qty.value !== '') syncQty();
  });

  /* ---------- Basket ---------- */
  const basket = [];
  const panel = $('basketPanel'), toggle = $('basketToggle');

  function addItem(name, price, n) {
    const found = basket.find(i => i.name === name);
    if (found) found.qty += n; else basket.push({ name, price, qty: n });
    renderBasket();
  }
  function renderBasket() {
    const list = $('basketList');
    list.innerHTML = '';
    basket.forEach((it, idx) => {
      const li = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = `${it.qty} × ${it.name}`;
      const right = document.createElement('span');
      right.textContent = fmt(it.qty * it.price) + ' ';
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.textContent = 'Remove';
      rm.setAttribute('aria-label', `Remove ${it.name}`);
      rm.onclick = () => { basket.splice(idx, 1); renderBasket(); };
      right.appendChild(rm);
      li.append(label, right);
      list.appendChild(li);
    });
    $('basketEmpty').hidden = basket.length > 0;
    $('basketCount').textContent = basket.reduce((s, i) => s + i.qty, 0);
    $('basketTotal').textContent = fmt(basket.reduce((s, i) => s + i.qty * i.price, 0));
  }
  toggle.onclick = () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', !panel.hidden);
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !panel.hidden) { panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); toggle.focus(); }
  });

  let statusTimer;
  function say(msg) {
    const s = $('status');
    s.textContent = msg;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => (s.textContent = ''), 4000);
  }

  $('buyForm').addEventListener('submit', e => {
    e.preventDefault();
    const q = getQty();
    addItem(`Pour-Over Set (${glaze.name})`, UNIT, q);
    say(`Added ${q} × Pour-Over Set (${glaze.name}) to your basket.`);
  });

  /* ---------- Also bought ---------- */
  const PRODUCTS = [
    { name: 'Gooseneck Kettle', price: 39, kind: 'carafe', c: ['#2f2f2f', '#1c1c1c', '#e3e3e0'] },
    { name: 'Cone Filters (100)', price: 6.5, kind: 'dripper', c: ['#f4efe6', '#d9cfbc', '#efe7da'] },
    { name: 'Stoneware Mug', price: 16, kind: 'cups', c: ['#8aa39a', '#6d8a80', '#e0e8e4'] },
    { name: 'Single-Origin Beans 250g', price: 11.5, kind: 'carafe', c: ['#6b4a35', '#4e3425', '#eadccf'] },
  ];
  const cards = $('cards');
  PRODUCTS.forEach(p => {
    const li = document.createElement('li');
    li.className = 'card';
    li.innerHTML = `<div class="img">${mini(p.kind, p.c)}</div>
      <div class="body"><h3></h3><p class="p">${fmt(p.price)}</p>
      <button type="button">Add to basket</button></div>`;
    li.querySelector('h3').textContent = p.name;
    const btn = li.querySelector('button');
    btn.setAttribute('aria-label', `Add ${p.name} to basket`);
    btn.onclick = () => { addItem(p.name, p.price, 1); say(`Added ${p.name} to your basket.`); };
    cards.appendChild(li);
  });

  renderSwatches();
  renderGallery();
  syncQty();
  renderBasket();
})();
