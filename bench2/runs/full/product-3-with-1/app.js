const BASE_PRICE = 129;

const SWITCHES = [
  { id: "red", name: "Linear Red", extra: 0, color: "#c0392b", meta: "Linear · 45g · Smooth", hint: "Smooth, quiet keystrokes with no bump. Great for gaming." },
  { id: "brown", name: "Tactile Brown", extra: 0, color: "#8b5a2b", meta: "Tactile · 55g · Bump", hint: "A light tactile bump on every press. A good all-rounder." },
  { id: "blue", name: "Clicky Blue", extra: 10, color: "#2a5db0", meta: "Clicky · 60g · Loud", hint: "Audible click and tactile bump. Satisfying, but loud." },
  { id: "silent", name: "Silent Tactile", extra: 15, color: "#5b6270", meta: "Tactile · 62g · Silent", hint: "Dampened bump and near-silent bottom-out. Ideal for offices." },
];

const LAYOUTS = [
  { id: "60", name: "60%", extra: -30, meta: "61 keys · Compact", cols: 15, keys: 61, weight: "0.62 kg", size: "293 × 103 × 38 mm", battery: "3,000 mAh" },
  { id: "75", name: "75%", extra: 0, meta: "84 keys · Arrows + F-row", cols: 16, keys: 84, weight: "0.95 kg", size: "330 × 140 × 40 mm", battery: "4,000 mAh" },
  { id: "tkl", name: "TKL", extra: 20, meta: "87 keys · Full cluster", cols: 18, keys: 87, weight: "1.05 kg", size: "360 × 140 × 40 mm", battery: "4,000 mAh" },
  { id: "full", name: "Full size", extra: 40, meta: "104 keys · Numpad", cols: 22, keys: 104, weight: "1.3 kg", size: "435 × 140 × 40 mm", battery: "5,000 mAh" },
];

const state = { sw: "red", layout: "75", qty: 1, cart: 0 };
const $ = (id) => document.getElementById(id);
const money = (n) => "$" + n.toFixed(2).replace(/\.00$/, "");
const find = (list, id) => list.find((x) => x.id === id);

function renderOptions(container, list, name, key, showExtra) {
  container.innerHTML = list.map((o) => {
    const extra = o.extra === 0 ? "Included" : (o.extra > 0 ? "+" : "−") + money(Math.abs(o.extra));
    return `<div class="option">
      <input type="radio" name="${name}" id="${name}-${o.id}" value="${o.id}" ${state[key] === o.id ? "checked" : ""}>
      <label for="${name}-${o.id}">
        <span class="opt-name">${o.name}</span>
        <span class="opt-meta">${o.meta}</span>
        <span class="opt-meta">${extra}</span>
      </label></div>`;
  }).join("");
  container.addEventListener("change", (e) => {
    state[key] = e.target.value;
    update();
  });
}

function drawKeys(layout, sw) {
  const keys = $("keys");
  keys.style.gridTemplateColumns = `repeat(${layout.cols}, 1fr)`;
  keys.style.setProperty("--sw", sw.color);
  const html = [];
  for (let i = 0; i < layout.keys; i++) {
    const cls = i % 7 === 0 ? "mod" : i % 11 === 0 ? "accent" : "";
    html.push(`<div class="key ${cls}"></div>`);
  }
  keys.innerHTML = html.join("");
}

function specs() {
  const sw = find(SWITCHES, state.sw), l = find(LAYOUTS, state.layout);
  return [
    ["Layout", `${l.name} (${l.keys} keys)`],
    ["Switches", `${sw.name} — ${sw.meta}`],
    ["Case", "CNC 6063 aluminum"],
    ["Mount", "Gasket mount, hot-swappable 5-pin"],
    ["Keycaps", "Double-shot PBT, Cherry profile"],
    ["Connectivity", "USB-C, Bluetooth 5.1, 2.4 GHz"],
    ["Battery", l.battery],
    ["Polling rate", "1000 Hz wired / wireless"],
    ["Backlight", "Per-key RGB"],
    ["Dimensions", l.size],
    ["Weight", l.weight],
    ["Compatibility", "Windows, macOS, Linux"],
  ];
}

function update() {
  const sw = find(SWITCHES, state.sw), l = find(LAYOUTS, state.layout);
  const unit = BASE_PRICE + sw.extra + l.extra;
  const total = unit * state.qty;
  $("price").textContent = money(total);
  $("price-note").textContent = state.qty > 1 ? `${money(unit)} each × ${state.qty}` : "Free shipping over $100";
  $("switch-hint").textContent = sw.hint;
  $("specs").innerHTML = specs().map(([k, v]) => `<div class="spec-row"><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  drawKeys(l, sw);
  $("status").textContent = "";
}

renderOptions($("switch-options"), SWITCHES, "switch", "sw");
renderOptions($("layout-options"), LAYOUTS, "layout", "layout");

$("qty").addEventListener("input", (e) => {
  const n = parseInt(e.target.value, 10);
  if (n >= 1 && n <= 10) { state.qty = n; update(); }
});

$("product-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const status = $("status");
  const n = parseInt($("qty").value, 10);
  if (!(n >= 1 && n <= 10)) {
    status.className = "status error";
    status.textContent = "Enter a quantity between 1 and 10.";
    return;
  }
  state.qty = n;
  state.cart += n;
  $("cart-count").textContent = state.cart;
  $("cart-plural").textContent = state.cart === 1 ? "" : "s";
  const sw = find(SWITCHES, state.sw), l = find(LAYOUTS, state.layout);
  status.className = "status";
  status.textContent = `Added ${n} × Forge75 ${l.name} with ${sw.name} switches to your cart.`;
});

update();
