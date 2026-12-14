(() => {
  const BASE_PRICE = 129;

  const SWITCHES = [
    { id: 'linear',  name: 'Linear',  detail: 'Smooth, quiet',  add: 0,  color: '#d9534f',
      desc: 'Linear Red: smooth keystroke with no bump, 45g actuation. Great for fast typing and gaming.' },
    { id: 'tactile', name: 'Tactile', detail: 'Subtle bump',    add: 10, color: '#a8723c',
      desc: 'Tactile Brown: a soft bump at the actuation point, 55g. Good all-rounder for typing.' },
    { id: 'clicky',  name: 'Clicky',  detail: 'Audible click',  add: 15, color: '#3b82c4',
      desc: 'Clicky Blue: crisp bump with an audible click, 60g. Loud, so not ideal for shared spaces.' },
    { id: 'silent',  name: 'Silent',  detail: 'Dampened',       add: 20, color: '#5b6b7a',
      desc: 'Silent Tactile: dampened bump and bottom-out, 55g. Built for offices and late nights.' },
  ];

  const LAYOUTS = [
    { id: '65', name: '65%',  detail: '68 keys',        add: -20, cols: 15, keys: 68,
      desc: 'Compact with arrow keys and a small navigation column. No function row.' },
    { id: '75', name: '75%',  detail: '82 keys',        add: 0,   cols: 16, keys: 82,
      desc: 'Our most popular layout: function row and arrows in a compact footprint.' },
    { id: 'tkl', name: 'TKL', detail: '87 keys',        add: 15,  cols: 17, keys: 87,
      desc: 'Tenkeyless: full-size spacing, navigation cluster, no numpad.' },
    { id: 'full', name: 'Full-size', detail: '108 keys', add: 35,  cols: 22, keys: 108,
      desc: 'Everything, including the numpad. Best for spreadsheets and data entry.' },
  ];

  const SPECS = [
    ['Case', 'CNC 6063 aluminum, anodized'],
    ['Mount', 'Gasket mount with PE foam and IXPE sheet'],
    ['Keycaps', 'Double-shot PBT, Cherry profile'],
    ['Hot-swap', '5-pin sockets, compatible with MX-style switches'],
    ['Connectivity', 'USB-C wired, Bluetooth 5.1, 2.4 GHz wireless'],
    ['Battery', '4000 mAh, up to 200 hours (backlight off)'],
    ['Polling rate', '1000 Hz wired / 1000 Hz 2.4 GHz'],
    ['Backlight', 'South-facing per-key RGB'],
    ['Firmware', 'QMK / VIA compatible'],
    ['Weight', '1.6 kg (75% layout)'],
    ['Compatibility', 'Windows, macOS, Linux, Android'],
    ['Warranty', '2 years'],
  ];

  const $ = (id) => document.getElementById(id);
  const fmt = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
  const signed = (n) => (n === 0 ? 'Included' : (n > 0 ? '+' : '−') + fmt(Math.abs(n)));

  const state = { sw: SWITCHES[0], layout: LAYOUTS[1], qty: 1, cart: 0 };

  function buildRadios(container, name, items, key) {
    items.forEach((item, i) => {
      const wrap = document.createElement('div');
      wrap.className = 'option';
      const id = `${name}-${item.id}`;
      wrap.innerHTML = `
        <input type="radio" name="${name}" id="${id}" value="${item.id}" ${i === (key === 'sw' ? 0 : 1) ? 'checked' : ''}>
        <label for="${id}">
          <span class="name">${item.name}</span>
          <span class="extra">${item.detail} · ${signed(item.add)}</span>
        </label>`;
      wrap.querySelector('input').addEventListener('change', () => {
        state[key] = item;
        render();
      });
      container.appendChild(wrap);
    });
  }

  function renderKeyboard() {
    const { cols, keys } = state.layout;
    const el = $('keys');
    el.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    el.innerHTML = '';
    for (let i = 0; i < keys; i++) {
      const k = document.createElement('div');
      k.className = 'key' + (i % 9 === 0 ? ' accent' : '');
      el.appendChild(k);
    }
    $('keyboard-visual').style.setProperty('--key-accent', state.sw.color);
  }

  function unitPrice() { return BASE_PRICE + state.sw.add + state.layout.add; }

  function render() {
    const unit = unitPrice();
    $('price').textContent = fmt(unit * state.qty);
    $('price-breakdown').textContent =
      `${fmt(BASE_PRICE)} base ${state.sw.add ? (state.sw.add > 0 ? '+ ' : '− ') + fmt(Math.abs(state.sw.add)) + ' switches ' : ''}` +
      `${state.layout.add ? (state.layout.add > 0 ? '+ ' : '− ') + fmt(Math.abs(state.layout.add)) + ' layout' : ''}` +
      (state.qty > 1 ? ` · ${fmt(unit)} each` : '');
    $('switch-current').textContent = `— ${state.sw.name}`;
    $('layout-current').textContent = `— ${state.layout.name}`;
    $('switch-desc').textContent = state.sw.desc;
    $('layout-desc').textContent = state.layout.desc;
    $('status').textContent = '';
    renderKeyboard();
  }

  function init() {
    buildRadios($('switch-options'), 'switch', SWITCHES, 'sw');
    buildRadios($('layout-options'), 'layout', LAYOUTS, 'layout');

    $('specs-list').innerHTML = SPECS
      .map(([k, v]) => `<div class="row"><dt>${k}</dt><dd>${v}</dd></div>`).join('');

    $('qty').addEventListener('input', (e) => {
      const n = parseInt(e.target.value, 10);
      state.qty = Number.isFinite(n) ? Math.min(10, Math.max(1, n)) : 1;
      render();
    });
    $('qty').addEventListener('blur', (e) => { e.target.value = state.qty; });

    $('product-form').addEventListener('submit', (e) => {
      e.preventDefault();
      state.cart += state.qty;
      $('cart-count').textContent = state.cart;
      $('cart-label').textContent = state.cart === 1 ? 'item' : 'items';
      $('status').textContent =
        `Added ${state.qty} × Forge 75 (${state.sw.name}, ${state.layout.name}) to your cart.`;
    });

    render();
  }

  init();
})();
