const BASE_PRICE = 129;

const SWITCHES = [
  { id: 'linear',   name: 'Linear Red',     add: 0,  desc: 'Smooth, quiet keystroke. 45g actuation force.',        spec: 'Linear · 45g' },
  { id: 'tactile',  name: 'Tactile Brown',  add: 8,  desc: 'Subtle bump on actuation. 55g actuation force.',       spec: 'Tactile · 55g' },
  { id: 'clicky',   name: 'Clicky Blue',    add: 8,  desc: 'Audible click and sharp bump. 60g actuation force.',   spec: 'Clicky · 60g' },
  { id: 'silent',   name: 'Silent Tactile', add: 18, desc: 'Dampened tactile switch for quiet offices. 52g.',      spec: 'Silent tactile · 52g' },
];

const LAYOUTS = [
  { id: '65', name: '65%', add: 0,  keys: 68,  cols: 16, ratio: 3.4,  note: 'Compact with arrows' },
  { id: '75', name: '75%', add: 10, keys: 82,  cols: 17, ratio: 3.0,  note: 'F-row + arrows' },
  { id: 'tkl', name: 'TKL', add: 20, keys: 87,  cols: 18, ratio: 2.7,  note: 'Tenkeyless' },
  { id: 'full', name: 'Full-size', add: 35, keys: 104, cols: 22, ratio: 2.3, note: 'With numpad' },
];

const state = { sw: SWITCHES[0], layout: LAYOUTS[1], qty: 1, cart: 0 };
const $ = id => document.getElementById(id);
const fmt = n => '$' + n.toFixed(2).replace(/\.00$/, '');

function renderChoices(el, items, name, selected, label) {
  el.innerHTML = items.map(i => `
    <label class="choice">
      <input type="radio" name="${name}" value="${i.id}" ${i === selected ? 'checked' : ''}>
      <span>${i.name}<em>${label(i)}</em></span>
    </label>`).join('');
}

function renderPreview() {
  const { cols, keys, ratio } = state.layout;
  const kb = $('kb-preview');
  const rows = Math.ceil(keys / cols);
  kb.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  kb.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
  kb.style.setProperty('--ratio', ratio / (rows > 5 ? 1 : 1.1));
  const swColor = { linear: '#d94b4b', tactile: '#a9714b', clicky: '#4b7fd9', silent: '#8a8f9c' }[state.sw.id];
  kb.style.setProperty('--accent', swColor);
  let html = '';
  for (let i = 0; i < cols * rows; i++) {
    const cls = i % 7 === 0 ? 'key mod' : i === cols - 1 ? 'key accent' : 'key';
    html += `<div class="${cls}"></div>`;
  }
  kb.innerHTML = html;
  $('preview-caption').textContent = `${state.layout.name} layout · ${state.sw.name} switches`;
}

function renderPrice() {
  const unit = BASE_PRICE + state.sw.add + state.layout.add;
  const total = unit * state.qty;
  $('price').textContent = fmt(total);
  $('price-note').textContent = state.qty > 1 ? `(${fmt(unit)} each)` : '';
}

function renderSpecs() {
  const rows = [
    ['Layout', `${state.layout.name} · ${state.layout.keys} keys`],
    ['Switches', `${state.sw.name} (${state.sw.spec})`],
    ['Case', 'CNC 6063 aluminum'],
    ['Mounting', 'Gasket mount with PORON foam'],
    ['Keycaps', 'Double-shot PBT, Cherry profile'],
    ['Connectivity', 'USB-C, Bluetooth 5.1, 2.4 GHz'],
    ['Polling rate', '1000 Hz (wired / 2.4 GHz)'],
    ['Battery', '4000 mAh, up to 200 hours'],
    ['Hot-swap', '5-pin MX-compatible sockets'],
    ['Firmware', 'QMK / VIA compatible'],
    ['Weight', { '65': '1.6 kg', '75': '1.8 kg', tkl: '2.0 kg', full: '2.4 kg' }[state.layout.id]],
  ];
  $('specs').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
}

function update() {
  $('switch-hint').textContent = state.sw.desc;
  renderPrice();
  renderSpecs();
  renderPreview();
}

renderChoices($('switches'), SWITCHES, 'switch', state.sw, s => s.add ? `+${fmt(s.add)}` : 'Included');
renderChoices($('layouts'), LAYOUTS, 'layout', state.layout, l => `${l.note}${l.add ? ' · +' + fmt(l.add) : ''}`);

$('switches').addEventListener('change', e => {
  state.sw = SWITCHES.find(s => s.id === e.target.value);
  update();
});
$('layouts').addEventListener('change', e => {
  state.layout = LAYOUTS.find(l => l.id === e.target.value);
  update();
});
$('qty').addEventListener('input', e => {
  const n = parseInt(e.target.value, 10);
  state.qty = Math.min(10, Math.max(1, isNaN(n) ? 1 : n));
  renderPrice();
});
$('qty').addEventListener('blur', e => { e.target.value = state.qty; });

$('add').addEventListener('click', () => {
  state.cart += state.qty;
  $('cart-count').textContent = state.cart;
  const unit = BASE_PRICE + state.sw.add + state.layout.add;
  $('status').textContent =
    `Added ${state.qty} × Volt75 (${state.layout.name}, ${state.sw.name}) — ${fmt(unit * state.qty)}`;
});

update();
