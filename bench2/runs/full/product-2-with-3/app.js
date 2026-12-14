(() => {
  'use strict';

  const UNIT = 68;
  const MAX = 10;
  const money = n => '$' + n.toFixed(2);
  const $ = id => document.getElementById(id);

  /* ---------- Illustrations (inline SVG, no external assets) ---------- */
  const open = '<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">';
  const glaze = '#e8d9bf', glazeDk = '#c9b28c', rim = '#8a6a44';

  const dripper = (x, y, s = 1) => `
    <g transform="translate(${x} ${y}) scale(${s})">
      <path d="M-70 -40h140l-35 80h-70z" fill="${glaze}" stroke="${rim}" stroke-width="3"/>
      <path d="M-50 -30l30 60M-20 -34l12 66M10 -34l-6 66M40 -30l-20 60" stroke="${glazeDk}" stroke-width="3" fill="none"/>
      <rect x="-78" y="-50" width="156" height="14" rx="7" fill="${glaze}" stroke="${rim}" stroke-width="3"/>
      <rect x="-40" y="40" width="80" height="12" rx="4" fill="${glazeDk}" stroke="${rim}" stroke-width="3"/>
    </g>`;
  const carafe = (x, y, s = 1) => `
    <g transform="translate(${x} ${y}) scale(${s})">
      <path d="M-40 -90h80l24 150a14 14 0 01-14 16h-100a14 14 0 01-14-16z" fill="${glaze}" stroke="${rim}" stroke-width="3"/>
      <path d="M-34 -10h68l8 56h-84z" fill="#5a3a24" opacity=".85"/>
      <path d="M-44 -90h-14l10 12h48" fill="none" stroke="${rim}" stroke-width="3"/>
      <path d="M62 -60q46 10 36 70" fill="none" stroke="${rim}" stroke-width="12" stroke-linecap="round"/>
    </g>`;
  const cup = (x, y, s = 1, color = glaze) => `
    <g transform="translate(${x} ${y}) scale(${s})">
      <path d="M-42 -30h84l-8 60a14 14 0 01-14 12h-40a14 14 0 01-14-12z" fill="${color}" stroke="${rim}" stroke-width="3"/>
      <ellipse cx="0" cy="-30" rx="42" ry="8" fill="#5a3a24" stroke="${rim}" stroke-width="3"/>
      <path d="M40 -14q30 0 24 22t-34 18" fill="none" stroke="${rim}" stroke-width="8" stroke-linecap="round"/>
    </g>`;
  const ground = '<ellipse cx="200" cy="350" rx="150" ry="14" fill="#000" opacity=".08"/>';

  const views = [
    { alt: 'Full set: dripper on carafe with two cups', svg: open + ground +
        carafe(150, 250, 1.1) + dripper(150, 120, .95) + cup(300, 305, .9) + cup(345, 335, .6) + '</svg>' },
    { alt: 'Ribbed ceramic dripper, close view', svg: open + ground + dripper(200, 190, 2.1) + '</svg>' },
    { alt: '600 millilitre carafe, close view', svg: open + ground + carafe(190, 210, 1.9) + '</svg>' },
    { alt: 'Pair of 180 millilitre cups', svg: open + ground + cup(145, 240, 1.7) + cup(285, 270, 1.3) + '</svg>' },
  ];

  const stage = $('stage'), thumbs = $('thumbs');
  function show(i) {
    stage.innerHTML = views[i].svg;
    stage.setAttribute('aria-label', views[i].alt);
    [...thumbs.children].forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
  }
  views.forEach((v, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', `View image ${i + 1} of ${views.length}: ${v.alt}`);
    b.innerHTML = v.svg;
    b.addEventListener('click', () => show(i));
    thumbs.appendChild(b);
  });
  show(0);

  /* ---------- Quantity + basket ---------- */
  const qty = $('qty'), minus = $('minus'), plus = $('plus'), hint = $('qty-hint');
  const total = $('total'), status = $('basket-status'), count = $('basket-count');
  const basketLink = document.querySelector('.basket-link');
  let basket = 0;

  function setQty(n) {
    n = Math.min(MAX, Math.max(1, n));
    qty.value = n;
    minus.disabled = n <= 1;
    plus.disabled = n >= MAX;
    total.textContent = money(UNIT * n);
    hint.textContent = 'Maximum 10 per order.';
    hint.classList.remove('error');
  }
  const parse = () => parseInt(qty.value, 10);

  minus.addEventListener('click', () => setQty((parse() || 1) - 1));
  plus.addEventListener('click', () => setQty((parse() || 0) + 1));
  qty.addEventListener('input', () => {
    qty.value = qty.value.replace(/\D/g, '');
    const n = parse();
    if (!n) return;
    if (n > MAX) { setQty(MAX); hint.textContent = 'Maximum is 10 per order.'; hint.classList.add('error'); }
    else setQty(n);
  });
  qty.addEventListener('blur', () => setQty(parse() || 1));

  function addToBasket(n, name) {
    basket += n;
    count.textContent = basket;
    basketLink.setAttribute('aria-label', `Basket, ${basket} item${basket === 1 ? '' : 's'}`);
    status.textContent = `Added ${n} × ${name} to your basket. Basket has ${basket} item${basket === 1 ? '' : 's'}.`;
  }

  $('buy').addEventListener('submit', e => {
    e.preventDefault();
    const n = parse();
    if (!n || n < 1) {
      setQty(1);
      hint.textContent = 'Enter a quantity of 1 or more.';
      hint.classList.add('error');
      qty.focus();
      return;
    }
    addToBasket(n, 'Ceramic Pour-Over Set');
  });
  setQty(1);

  /* ---------- Customers also bought ---------- */
  const filter = open + ground + `
    <path d="M110 120h180l-90 150z" fill="#fff" stroke="#bbb" stroke-width="3"/>
    <path d="M130 130h140" stroke="#ddd" stroke-width="3"/></svg>`;
  const items = [
    { name: 'Size 02 Paper Filters (100)', price: 7, svg: filter },
    { name: 'Gooseneck Kettle, Matte Black', price: 54, svg: open + ground + `
        <path d="M120 150h120l20 160a12 12 0 01-12 14H112a12 12 0 01-12-14z" fill="#2f2f2f"/>
        <path d="M240 170q60-60 90-70" fill="none" stroke="#2f2f2f" stroke-width="12" stroke-linecap="round"/>
        <path d="M110 160q-60 20-30 100" fill="none" stroke="#2f2f2f" stroke-width="12" stroke-linecap="round"/>
        <rect x="150" y="128" width="60" height="22" rx="8" fill="#444"/></svg>` },
    { name: 'Stoneware Cup, Set of 2', price: 26, svg: open + ground + cup(140, 250, 1.5, '#d8c2a0') + cup(280, 275, 1.15, '#d8c2a0') + '</svg>' },
    { name: 'Single-Origin Beans, 250 g', price: 15, svg: open + ground + `
        <path d="M130 120h140l12 210a10 10 0 01-10 10H128a10 10 0 01-10-10z" fill="#6b4a2f"/>
        <rect x="150" y="190" width="100" height="90" rx="6" fill="#f3e8d6"/>
        <circle cx="200" cy="235" r="22" fill="none" stroke="#6b4a2f" stroke-width="5"/>
        <path d="M130 120h140l-6-24H136z" fill="#523823"/></svg>` },
  ];

  const cards = $('cards');
  items.forEach((it, i) => {
    const li = document.createElement('li');
    li.className = 'card';
    li.innerHTML = `
      <div class="pic">${it.svg}</div>
      <div class="body">
        <h3><a href="#">${it.name}</a></h3>
        <span class="p">${money(it.price)}</span>
        <button type="button" class="mini">Add to basket<span class="sr">: ${it.name}</span></button>
      </div>`;
    li.querySelector('button').addEventListener('click', () => addToBasket(1, it.name));
    cards.appendChild(li);
  });
})();
