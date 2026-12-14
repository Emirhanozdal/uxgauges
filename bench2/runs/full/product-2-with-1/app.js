(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const gbp = n => '£' + n.toFixed(2);
  const MAX = 10, FREE_SHIP = 50, SHIP_FEE = 4.95;

  const product = { id: 'set', name: 'Ceramic Pour-Over Coffee Set', price: 68 };
  const related = [
    { id: 'filters', name: 'Size 02 paper filters (100)', price: 6, color: '#e8dfd0', art: 'art-dripper' },
    { id: 'kettle', name: 'Gooseneck kettle, 0.9 L', price: 42, color: '#4b5560', art: 'art-server' },
    { id: 'grinder', name: 'Hand burr grinder', price: 55, color: '#97a78b', art: 'art-set' },
    { id: 'beans', name: 'Single-origin beans, 250 g', price: 11.5, color: '#b98b64', art: 'art-mugs' },
    { id: 'scale', name: 'Brew scale with timer', price: 29, color: '#d9c7a8', art: 'art-dripper' },
  ];

  // ---------- Gallery ----------
  const views = [
    ['art-set', 'The full set: dripper, server and mugs'],
    ['art-dripper', 'Dripper close-up'],
    ['art-server', 'Glass-line server filled with coffee'],
    ['art-mugs', 'Two 250 ml mugs'],
  ];
  const stage = $('#stage'), thumbs = $('#thumbs');
  const art = id => $('#' + id).content.firstElementChild.cloneNode(true);

  function show(i) {
    stage.replaceChildren(art(views[i][0]));
    stage.setAttribute('aria-label', views[i][1]);
    [...thumbs.children].forEach((b, j) => b.setAttribute('aria-pressed', j === i));
  }
  views.forEach(([id, label], i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', 'View ' + (i + 1) + ': ' + label);
    b.append(art(id));
    b.onclick = () => show(i);
    thumbs.append(b);
  });
  show(0);

  // ---------- Glaze ----------
  const finishName = $('#finish-name');
  const glazes = { Oat: '#d9c7a8', Slate: '#4b5560', Sage: '#97a78b' };
  document.querySelectorAll('input[name=finish]').forEach(r => r.addEventListener('change', () => {
    document.documentElement.style.setProperty('--g', glazes[r.value]);
    finishName.textContent = r.value;
  }));

  // ---------- Quantity ----------
  const qty = $('#qty'), dec = $('#dec'), inc = $('#inc'), status = $('#status');
  const getQty = () => Math.min(MAX, Math.max(1, parseInt(qty.value, 10) || 1));
  function syncQty() {
    const q = getQty();
    qty.value = q;
    dec.disabled = q <= 1;
    inc.disabled = q >= MAX;
    $('#line-total').textContent = gbp(q * product.price);
  }
  dec.onclick = () => { qty.value = getQty() - 1; syncQty(); };
  inc.onclick = () => { qty.value = getQty() + 1; syncQty(); };
  qty.addEventListener('change', syncQty);
  qty.addEventListener('input', () => { if (qty.value !== '') syncQty(); });
  syncQty();

  // ---------- Basket ----------
  let basket = [];
  try { basket = JSON.parse(localStorage.getItem('basket') || '[]'); } catch (e) {}
  const dlg = $('#basket');

  function save() { try { localStorage.setItem('basket', JSON.stringify(basket)); } catch (e) {} }

  function add(item, n, variant) {
    const key = item.id + (variant || '');
    const line = basket.find(l => l.key === key);
    if (line) line.qty = Math.min(MAX, line.qty + n);
    else basket.push({ key, name: item.name, variant, price: item.price, qty: n });
    save(); render();
  }

  function render() {
    const count = basket.reduce((s, l) => s + l.qty, 0);
    const sub = basket.reduce((s, l) => s + l.qty * l.price, 0);
    const badge = $('#basket-count');
    badge.textContent = count;
    badge.setAttribute('aria-label', count + (count === 1 ? ' item' : ' items'));
    $('#basket-empty').hidden = count > 0;
    $('#basket-foot').hidden = count === 0;
    $('#subtotal').textContent = gbp(sub);
    $('#ship-note').textContent = sub >= FREE_SHIP
      ? 'You qualify for free standard delivery.'
      : 'Add ' + gbp(FREE_SHIP - sub) + ' more for free delivery (otherwise ' + gbp(SHIP_FEE) + ').';
    const ul = $('#basket-items');
    ul.replaceChildren(...basket.map(l => {
      const li = document.createElement('li');
      const left = document.createElement('span');
      left.textContent = l.name;
      if (l.variant) { const s = document.createElement('small'); s.textContent = ' · ' + l.variant; left.append(s); }
      const right = document.createElement('span');
      right.textContent = l.qty + ' × ' + gbp(l.price);
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.textContent = 'Remove';
      rm.setAttribute('aria-label', 'Remove ' + l.name + (l.variant ? ' (' + l.variant + ')' : ''));
      rm.onclick = () => { basket = basket.filter(x => x !== l); save(); render(); };
      li.append(left, right, rm);
      return li;
    }));
  }

  function say(msg, err) {
    status.textContent = '';
    status.className = 'status' + (err ? ' err' : '');
    setTimeout(() => (status.textContent = msg), 30); // re-trigger live region
  }

  $('#buy').addEventListener('submit', e => {
    e.preventDefault();
    const raw = parseInt(qty.value, 10);
    if (!raw || raw < 1 || raw > MAX) { syncQty(); say('Choose a quantity between 1 and ' + MAX + '.', true); return; }
    const finish = document.querySelector('input[name=finish]:checked').value;
    add(product, raw, finish + ' glaze');
    say('Added ' + raw + ' × ' + product.name + ' (' + finish + ') to your basket.');
  });

  $('#basket-open').onclick = () => dlg.showModal();
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  $('#checkout').onclick = () => alert('Demo only: checkout is not implemented.');

  // ---------- Customers also bought ----------
  const row = $('#also-row');
  related.forEach(r => {
    const li = document.createElement('li');
    li.className = 'card';
    const a = document.createElement('div');
    a.className = 'art';
    a.style.setProperty('--g', r.color);
    a.append(art(r.art));
    const h = document.createElement('h3'); h.textContent = r.name;
    const p = document.createElement('p'); p.className = 'p'; p.textContent = gbp(r.price);
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Add to basket';
    b.setAttribute('aria-label', 'Add to basket, ' + r.name);
    b.onclick = () => {
      add(r, 1);
      b.textContent = 'Added ✓';
      setTimeout(() => (b.textContent = 'Add to basket'), 1500);
    };
    li.append(a, h, p, b);
    row.append(li);
  });

  // ---------- Delivery estimates ----------
  function addWorkdays(d, n) {
    const x = new Date(d);
    while (n > 0) { x.setDate(x.getDate() + 1); if (x.getDay() % 6) n--; }
    return x;
  }
  const fmt = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const now = new Date();
  $('#eta-std').textContent = fmt(addWorkdays(now, 3)) + ' – ' + fmt(addWorkdays(now, 5));
  $('#eta-exp').textContent = fmt(addWorkdays(now, 1));

  render();
})();
