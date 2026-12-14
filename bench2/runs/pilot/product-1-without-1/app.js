(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const colours = {
    "Forest Green": "#2f5d46",
    "Midnight Navy": "#1d2b4a",
    "Signal Orange": "#e0592a",
    "Stone Grey": "#8c8f93",
  };

  // Gallery placeholder: thumbnails switch the "photo"; colour choice tints it.
  const main = $("#gallery-main");
  const label = $("#gallery-label");
  const thumbs = $$(".thumb");
  function setPhoto(i) {
    thumbs.forEach((t, n) => {
      t.classList.toggle("active", n === i);
      t.setAttribute("aria-selected", n === i);
    });
    label.textContent = `Photo ${i + 1} of ${thumbs.length}`;
  }
  thumbs.forEach((t, i) => t.addEventListener("click", () => setPhoto(i)));

  const form = $("#buy-form");
  function applyColour() {
    const name = form.colour.value;
    $("#colour-name").textContent = name;
    $(".gallery").style.setProperty("--g", colours[name]);
  }
  $$('input[name="colour"]').forEach((r) => r.addEventListener("change", applyColour));
  applyColour();

  // Size validation
  const sizeError = $("#size-error");
  $$('input[name="size"]').forEach((r) =>
    r.addEventListener("change", () => (sizeError.hidden = true))
  );

  // Quantity
  const qty = $("#qty");
  const clamp = () => {
    const v = parseInt(qty.value, 10);
    qty.value = Math.min(10, Math.max(1, isNaN(v) ? 1 : v));
  };
  $("#qty-minus").addEventListener("click", () => { qty.value = +qty.value - 1; clamp(); });
  $("#qty-plus").addEventListener("click", () => { qty.value = +qty.value + 1; clamp(); });
  qty.addEventListener("change", clamp);

  // Add to cart
  let count = 0;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    clamp();
    const size = form.size.value;
    if (!size) {
      sizeError.hidden = false;
      $('input[name="size"]:not(:disabled)').focus();
      $("#confirm").textContent = "";
      return;
    }
    const n = +qty.value;
    count += n;
    $("#cart-count").textContent = count;
    $("#confirm").textContent =
      `Added ${n} × Ridgeline Storm Shell (${form.colour.value}, ${size}) to your cart.`;
  });

  // Reviews
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  $("#review-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    const r = +f.rating.value;
    const stars = "★".repeat(r) + "☆".repeat(5 - r);
    const el = document.createElement("article");
    el.className = "review";
    el.innerHTML = `<header><span class="stars" aria-label="${r} out of 5">${stars}</span> <strong>${esc(f.title.value)}</strong></header>
      <p>${esc(f.body.value)}</p><footer>${esc(f.name.value)} · Just now</footer>`;
    $("#review-list").prepend(el);
    f.reset();
    f.closest("details").open = false;
  });
})();
