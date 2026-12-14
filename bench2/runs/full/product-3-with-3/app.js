(function () {
  'use strict';

  var BASE_PRICE = 129;

  var SWITCHES = [
    { id: 'red', name: 'Linear Red', type: 'Linear', force: '45 g', travel: '4.0 mm', color: '#c0392b', add: 0, hint: 'Smooth and quiet keystroke with no bump. Great for gaming.' },
    { id: 'brown', name: 'Tactile Brown', type: 'Tactile', force: '55 g', travel: '4.0 mm', color: '#8a5a2b', add: 0, hint: 'A soft bump on every press. A good all-rounder for typing.' },
    { id: 'blue', name: 'Clicky Blue', type: 'Clicky', force: '60 g', travel: '3.8 mm', color: '#1f5fbf', add: 8, hint: 'Crisp bump with an audible click. Loud — not for shared offices.' },
    { id: 'silent', name: 'Silent Tactile', type: 'Silent tactile', force: '52 g', travel: '4.0 mm', color: '#4b5563', add: 15, hint: 'Dampened tactile switch that stays whisper quiet.' }
  ];

  var LAYOUTS = [
    { id: '60', name: '60%', keys: 61, add: -20, cols: 15, rows: 5, width: '295 mm', hint: 'Compact with no arrows, function row or numpad.' },
    { id: '75', name: '75%', keys: 84, add: 0, cols: 16, rows: 6, width: '330 mm', hint: 'Compact but keeps arrow keys and the function row.' },
    { id: 'tkl', name: 'TKL (80%)', keys: 87, add: 10, cols: 18, rows: 6, width: '360 mm', hint: 'Full-size typing area without the numpad.' },
    { id: 'full', name: 'Full size', keys: 104, add: 25, cols: 22, rows: 6, width: '440 mm', hint: 'Every key, including the numeric keypad.' }
  ];

  var state = { sw: 'brown', layout: '75', qty: 1 };

  var $ = function (id) { return document.getElementById(id); };
  var money = function (n) { return '$' + n.toFixed(2).replace(/\.00$/, ''); };
  var find = function (list, id) { return list.filter(function (x) { return x.id === id; })[0]; };

  function buildOptions(containerId, name, list, current, meta) {
    var box = $(containerId);
    list.forEach(function (o) {
      var wrap = document.createElement('div');
      wrap.className = 'option';
      var input = document.createElement('input');
      input.type = 'radio';
      input.name = name;
      input.id = name + '-' + o.id;
      input.value = o.id;
      input.checked = o.id === current;
      var label = document.createElement('label');
      label.htmlFor = input.id;
      var priceTxt = o.add === 0 ? 'Included' : (o.add > 0 ? '+' : '−') + money(Math.abs(o.add));
      label.innerHTML = '<span class="opt-name">' + (o.color ? '<span class="swatch" style="background:' + o.color + '"></span>' : '') + o.name + '</span>' +
        '<span class="opt-meta">' + meta(o) + '</span><span class="opt-price">' + priceTxt + '</span>';
      wrap.appendChild(input);
      wrap.appendChild(label);
      box.appendChild(wrap);
    });
  }

  function unitPrice() {
    return BASE_PRICE + find(SWITCHES, state.sw).add + find(LAYOUTS, state.layout).add;
  }

  function signed(n) { return n === 0 ? 'Included' : (n > 0 ? '+' : '−') + money(Math.abs(n)); }

  function renderArt() {
    var l = find(LAYOUTS, state.layout), s = find(SWITCHES, state.sw);
    var keys = $('keys');
    keys.style.gridTemplateColumns = 'repeat(' + l.cols + ', 1fr)';
    keys.style.setProperty('--key-accent', s.color);
    var html = '';
    var total = l.cols * l.rows;
    for (var i = 0; i < total; i++) {
      html += '<div class="key' + (i % 7 === 0 && i < l.cols * 2 ? ' accent' : '') + '"></div>';
    }
    keys.innerHTML = html;
    $('keyboard-art').setAttribute('aria-label', 'Illustration of a ' + l.name + ' keyboard with ' + s.name + ' switches');
    $('art-caption').textContent = l.name + ' layout · ' + s.name + ' switches';
  }

  var lastSpecs = {};
  function renderSpecs() {
    var l = find(LAYOUTS, state.layout), s = find(SWITCHES, state.sw);
    var rows = [
      ['Layout', l.name + ' (' + l.keys + ' keys)'],
      ['Switch', s.name + ' — ' + s.type],
      ['Actuation force', s.force],
      ['Total travel', s.travel],
      ['Case width', l.width],
      ['Case', 'CNC anodized aluminum'],
      ['Mounting', 'Gasket mount with PE plate foam'],
      ['Keycaps', 'Double-shot PBT, cherry profile'],
      ['Hot-swap', '5-pin MX-compatible sockets'],
      ['Connectivity', 'USB-C wired, Bluetooth 5.1, 2.4 GHz wireless'],
      ['Polling rate', 'Up to 1000 Hz'],
      ['Battery', '4000 mAh, up to 200 hours (backlight off)'],
      ['Firmware', 'QMK / VIA compatible'],
      ['Warranty', '2 years']
    ];
    var dl = $('spec-list');
    dl.innerHTML = '';
    rows.forEach(function (r) {
      var dt = document.createElement('dt'); dt.textContent = r[0];
      var dd = document.createElement('dd'); dd.textContent = r[1];
      if (lastSpecs[r[0]] !== undefined && lastSpecs[r[0]] !== r[1]) dd.className = 'changed';
      lastSpecs[r[0]] = r[1];
      dl.appendChild(dt); dl.appendChild(dd);
    });
  }

  function render() {
    var s = find(SWITCHES, state.sw), l = find(LAYOUTS, state.layout);
    var unit = unitPrice(), total = unit * state.qty;
    $('price').textContent = money(total);
    $('price-note').textContent = state.qty > 1 ? '(' + money(unit) + ' each)' : '';
    $('switch-hint').textContent = s.hint;
    $('layout-hint').textContent = l.hint;
    $('breakdown').innerHTML =
      '<li><span>Base keyboard</span><span>' + money(BASE_PRICE) + '</span></li>' +
      '<li><span>' + s.name + ' switches</span><span>' + signed(s.add) + '</span></li>' +
      '<li><span>' + l.name + ' layout</span><span>' + signed(l.add) + '</span></li>' +
      '<li><span>Quantity</span><span>× ' + state.qty + '</span></li>' +
      '<li class="total"><span>Total</span><span>' + money(total) + '</span></li>';
    renderArt();
    renderSpecs();
  }

  function setQty(v) {
    v = parseInt(v, 10);
    if (isNaN(v) || v < 1) v = 1;
    if (v > 10) v = 10;
    state.qty = v;
    $('qty').value = v;
    render();
  }

  var cart = [];
  function addToCart(e) {
    e.preventDefault();
    var s = find(SWITCHES, state.sw), l = find(LAYOUTS, state.layout);
    var existing = cart.filter(function (c) { return c.sw === state.sw && c.layout === state.layout; })[0];
    if (existing) existing.qty += state.qty;
    else cart.push({ sw: state.sw, layout: state.layout, qty: state.qty });
    var count = cart.reduce(function (n, c) { return n + c.qty; }, 0);
    $('cart-count').textContent = count;
    $('status').textContent = 'Added ' + state.qty + ' × Forge75 (' + l.name + ', ' + s.name + ') to your cart for ' + money(unitPrice() * state.qty) + '.';
  }

  function init() {
    buildOptions('switch-options', 'switch', SWITCHES, state.sw, function (o) { return o.type + ' · ' + o.force; });
    buildOptions('layout-options', 'layout', LAYOUTS, state.layout, function (o) { return o.keys + ' keys'; });

    document.addEventListener('change', function (e) {
      if (e.target.name === 'switch') { state.sw = e.target.value; render(); }
      else if (e.target.name === 'layout') { state.layout = e.target.value; render(); }
    });
    $('qty').addEventListener('change', function (e) { setQty(e.target.value); });
    $('qty-minus').addEventListener('click', function () { setQty(state.qty - 1); });
    $('qty-plus').addEventListener('click', function () { setQty(state.qty + 1); });
    $('config').addEventListener('submit', addToCart);
    render();
  }

  init();
})();
