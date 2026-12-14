const BASE = 129;

const SWITCHES = [
  { id: 'red', name: 'Linear Red', note: 'Smooth linear', extra: 0, hint: 'Smooth, light 45g linear travel. Great for fast typing and gaming.', actuation: '45 g' },
  { id: 'brown', name: 'Tactile Brown', note: 'Subtle bump', extra: 8, hint: 'A gentle tactile bump with quiet operation. The all-rounder.', actuation: '55 g' },
  { id: 'blue', name: 'Clicky Blue', note: 'Audible click', extra: 8, hint: 'Sharp tactile bump and a loud click. Very satisfying, not office-friendly.', actuation: '60 g' },
  { id: 'silent', name: 'Silent Tactile', note: 'Dampened', extra: 15, hint: 'Internal dampers cut bottom-out and return noise by around 60%.', actuation: '52 g' },
];

const LAYOUTS = [
  { id: '60', name: '60%', note: '61 keys', extra: -20, cols: 15, keys: 61, size: '29.4 × 10.2 cm', weight: '0.95 kg' },
  { id: '75', name: '75%', note: '84 keys', extra: 0, cols: 17, keys: 84, size: '32.8 × 13.6 cm', weight: '1.45 kg' },
  { id: 'tkl', name: 'TKL', note: '87 keys', extra: 15, cols: 18, keys: 87, size: '36.0 × 14.0 cm', weight: '1.70 kg' },
  { id: 'full', name: 'Full size', note: '104 keys', extra: 35, cols: 22, keys: 104, size: '43.5 × 14.0 cm', weight: '2.10 kg' },
];

const $ = (id) => document.getElementById(id);
const fmt = (n) => '$' + n.toFixed(2);
const state = { sw: 'red', layout: '75', qty: 1, cart: [] };

const find = (list, id) => list.find((x) => x.id === id);

function buildOptions(el, list, key, group) {
  el.innerHTML = list.map((o) => `
    <div class="opt">
      <input type="radio" name="${group}" id="${group}-${o.id}" value="${o.id}" ${state[key] === o.id ? 'checked' : ''}>
      <label for="${group}-${o.id}">${o.name}<small>${o.note}${o.extra ? ` · ${o.extra > 0 ? '+' : '−'}$${Math.abs(o.extra)}` : ''}</small></label>
    </div>`).join('');
  el.addEventListener('change', (e) => {
    state[key] = e.target.value;
    render();
  });
}

function unitPrice() {
  return BASE + find(SWITCHES, state.sw).extra + find(LAYOUTS, state.layout).extra;
}

function renderKeyboard(layout) {
  const kb = $('kb-keys');
  kb.style.gridTemplateColumns = `repeat(${layout.cols}, 1fr)`;
  const keys = [];
  for (let i = 0; i < layout.keys; i++) {
    const cls = i % 7 === 0 ? 'k mod' : i === layout.keys - 1 ? 'k acc' : 'k';
    keys.push(`<div class="${cls}"></div>`);
  }
  kb.innerHTML = keys.join('');
}

function renderSpecs() {
  const sw = find(SWITCHES, state.sw), ly = find(LAYOUTS, state.layout);
  const rows = [
    ['Layout', `${ly.name} (${ly.keys} keys)`],
    ['Switches', `${sw.name}, hot-swappable 5-pin`],
    ['Actuation force', sw.actuation],
    ['Case', 'CNC 6063 aluminium'],
    ['Mounting', 'Gasket mount with PORON foam'],
    ['Keycaps', 'Double-shot PBT, cherry profile'],
    ['Connectivity', 'USB-C, Bluetooth 5.1, 2.4 GHz'],
    ['Battery', '4000 mAh, up to 200 hours'],
    ['Polling rate', '1000 Hz (wired)'],
    ['Dimensions', ly.size],
    ['Weight', ly.weight],
    ['Software', 'VIA / QMK compatible'],
    ['Warranty', '2 years'],
  ];
  $('specs').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
}

let lastLayout;
function render() {
  const sw = find(SWITCHES, state.sw), ly = find(LAYOUTS, state.layout);
  $('kb').dataset.sw = sw.id;
  if (lastLayout !== ly.id) { renderKeyboard(ly); lastLayout = ly.id; }
  $('caption').textContent = `${ly.name} layout with ${sw.name} switches`;
  $('switch-hint').textContent = sw.hint;
  const unit = unitPrice();
  $('price').textContent = fmt(unit * state.qty);
  const sign = (n) => (n < 0 ? '−' : '+') + fmt(Math.abs(n));
  $('breakdown').innerHTML =
    `<li>Base ${fmt(BASE)}</li>` +
    (ly.extra ? `<li>${ly.name} layout ${sign(ly.extra)}</li>` : '') +
    (sw.extra ? `<li>${sw.name} ${sign(sw.extra)}</li>` : '') +
    (state.qty > 1 ? `<li>${fmt(unit)} × ${state.qty}</li>` : '');
  $('qty').textContent = state.qty;
  renderSpecs();
}

function renderCart() {
  const count = state.cart.reduce((s, i) => s + i.qty, 0);
  $('cart-count').textContent = count;
  $('cart-list').innerHTML = state.cart.length
    ? state.cart.map((i) => `<li><span>Forge75 — ${i.layout}, ${i.sw}<br>× ${i.qty}</span><span>${fmt(i.price * i.qty)}</span></li>`).join('')
    : '<li>Your cart is empty.</li>';
  $('cart-total').textContent = fmt(state.cart.reduce((s, i) => s + i.price * i.qty, 0));
}

function setDrawer(open) {
  $('drawer').classList.toggle('open', open);
  $('drawer').setAttribute('aria-hidden', String(!open));
}

buildOptions($('switches'), SWITCHES, 'sw', 'switch');
buildOptions($('layouts'), LAYOUTS, 'layout', 'layout');

$('minus').addEventListener('click', () => { state.qty = Math.max(1, state.qty - 1); render(); });
$('plus').addEventListener('click', () => { state.qty = Math.min(10, state.qty + 1); render(); });

$('add').addEventListener('click', () => {
  const sw = find(SWITCHES, state.sw), ly = find(LAYOUTS, state.layout);
  const existing = state.cart.find((i) => i.sw === sw.name && i.layout === ly.name);
  if (existing) existing.qty += state.qty;
  else state.cart.push({ sw: sw.name, layout: ly.name, price: unitPrice(), qty: state.qty });
  renderCart();
  $('status').textContent = `Added ${state.qty} × ${ly.name} / ${sw.name} to cart.`;
});

$('cart-toggle').addEventListener('click', () => setDrawer(true));
$('cart-close').addEventListener('click', () => setDrawer(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setDrawer(false); });

render();
renderCart();
