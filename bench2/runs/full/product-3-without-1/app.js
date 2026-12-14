const BASE_PRICE = 129;

const SWITCHES = [
  { id: 'linear',  name: 'Linear Red',     feel: 'Smooth, quiet',     price: 0,  force: '45 g', travel: '4.0 mm', color: '#e5484d', hint: 'Smooth keystroke with no bump. Great for gaming and fast typing.' },
  { id: 'tactile', name: 'Tactile Brown',  feel: 'Subtle bump',       price: 0,  force: '55 g', travel: '4.0 mm', color: '#b5835a', hint: 'A light bump at the actuation point. A good all-rounder.' },
  { id: 'clicky',  name: 'Clicky Blue',    feel: 'Loud click',        price: 5,  force: '60 g', travel: '4.0 mm', color: '#3e8ef7', hint: 'Audible click and pronounced tactile bump. Not office-friendly.' },
  { id: 'silent',  name: 'Silent Tactile', feel: 'Dampened bump',     price: 15, force: '62 g', travel: '3.8 mm', color: '#8b7fd6', hint: 'Dampened housings reduce bottom-out and return noise.' },
  { id: 'magnetic',name: 'Magnetic Hall',  feel: 'Adjustable, rapid', price: 40, force: '40 g', travel: '3.4 mm', color: '#2fbf9b', hint: 'Hall-effect sensors with adjustable actuation and rapid trigger.' },
];

const LAYOUTS = [
  { id: '60', name: '60%', detail: '61 keys',  price: -20, cols: 15, keys: 61, size: '295 × 104 × 38 mm', weight: '1.1 kg' },
  { id: '75', name: '75%', detail: '82 keys',  price: 0,   cols: 16, keys: 82, size: '328 × 140 × 39 mm', weight: '1.6 kg' },
  { id: 'tkl', name: 'TKL', detail: '87 keys',  price: 10,  cols: 18, keys: 87, size: '360 × 140 × 39 mm', weight: '1.8 kg' },
  { id: '100', name: 'Full-size', detail: '104 keys', price: 25, cols: 22, keys: 104, size: '435 × 140 × 39 mm', weight: '2.2 kg' },
];

const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const signed = (n) => (n === 0 ? 'included' : (n > 0 ? '+' : '−') + fmt(Math.abs(n)));

const state = { sw: 'linear', layout: '75', qty: 1, cart: 0 };

function renderRadios(container, name, items, sub) {
  container.innerHTML = items.map((it, i) => `
    <div class="opt">
      <input type="radio" name="${name}" id="${name}-${it.id}" value="${it.id}" ${it.id === state[name === 'switch' ? 'sw' : 'layout'] ? 'checked' : ''}>
      <label for="${name}-${it.id}">
        <b>${it.color ? `<span class="swatch" style="background:${it.color}"></span>` : ''}${it.name}</b>
        <small>${sub(it)}</small>
      </label>
    </div>`).join('');
}

function drawKeys(layout, color) {
  const keys = $('keys');
  keys.style.setProperty('--cols', layout.cols);
  keys.style.setProperty('--keyc', color);
  const n = layout.keys - 5; // spacebar counts as one cell group
  let html = '';
  for (let i = 0; i < n; i++) {
    const cls = i < layout.cols ? 'key mod' : (i % 7 === 0 ? 'key acc' : 'key');
    html += `<div class="${cls}"></div>`;
  }
  html += '<div class="key space"></div>';
  keys.innerHTML = html;
}

function update() {
  const sw = SWITCHES.find((s) => s.id === state.sw);
  const lay = LAYOUTS.find((l) => l.id === state.layout);
  const unit = BASE_PRICE + sw.price + lay.price;
  const total = unit * state.qty;

  $('price').textContent = fmt(total);
  $('breakdown').textContent =
    `Base ${fmt(BASE_PRICE)} · switches ${signed(sw.price)} · layout ${signed(lay.price)}` +
    (state.qty > 1 ? ` · ×${state.qty}` : '');
  $('switchHint').textContent = sw.hint;
  $('caption').textContent = `${lay.name} layout with ${sw.name} switches`;
  drawKeys(lay, sw.color);

  const specs = [
    ['Layout', `${lay.name} (${lay.keys} keys)`],
    ['Switches', `${sw.name} — ${sw.force}, ${sw.travel} travel`],
    ['Case', 'CNC 6063 aluminum, anodized'],
    ['Mount', 'Gasket mount, PE foam + silicone dampening'],
    ['Keycaps', 'Double-shot PBT, Cherry profile'],
    ['Hot-swap', '5-pin MX-compatible sockets'],
    ['Connectivity', 'USB-C, Bluetooth 5.1, 2.4 GHz'],
    ['Battery', lay.id === '60' ? '4,000 mAh' : '8,000 mAh'],
    ['Polling rate', '1000 Hz (8000 Hz wired)'],
    ['Lighting', 'Per-key RGB, south-facing'],
    ['Firmware', 'QMK / VIA compatible'],
    ['Dimensions', lay.size],
    ['Weight', lay.weight],
  ];
  $('specs').innerHTML = specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
}

function init() {
  renderRadios($('switches'), 'switch', SWITCHES, (s) => `${s.feel}${s.price ? ' · +' + fmt(s.price) : ''}`);
  renderRadios($('layouts'), 'layout', LAYOUTS, (l) => `${l.detail}${l.price ? ' · ' + signed(l.price) : ''}`);

  $('switches').addEventListener('change', (e) => { state.sw = e.target.value; update(); });
  $('layouts').addEventListener('change', (e) => { state.layout = e.target.value; update(); });
  $('qty').addEventListener('input', (e) => {
    const v = Math.max(1, Math.min(10, parseInt(e.target.value, 10) || 1));
    state.qty = v;
    update();
  });
  $('qty').addEventListener('blur', (e) => { e.target.value = state.qty; });

  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const sw = SWITCHES.find((s) => s.id === state.sw);
    const lay = LAYOUTS.find((l) => l.id === state.layout);
    state.cart += state.qty;
    $('cartCount').textContent = state.cart;
    $('status').textContent = `Added ${state.qty} × Forge75 (${lay.name}, ${sw.name}) — ${fmt((BASE_PRICE + sw.price + lay.price) * state.qty)}`;
  });

  update();
}

init();
