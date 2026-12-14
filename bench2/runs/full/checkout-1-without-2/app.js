(function () {
  const items = [
    { title: "The Remains of the Day", author: "Kazuo Ishiguro", price: 9.99, qty: 1, color: "#3b5b73" },
    { title: "Piranesi", author: "Susanna Clarke", price: 12.5, qty: 1, color: "#8a6a3d" }
  ];
  const SHIPPING = 3.95;
  const FREE_SHIPPING_OVER = 40;

  const fmt = n => "£" + n.toFixed(2);
  const $ = id => document.getElementById(id);

  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const shipping = subtotal >= FREE_SHIPPING_OVER ? 0 : SHIPPING;
  const total = subtotal + shipping;

  $("items").innerHTML = items.map(i => `
    <li>
      <div class="cover" style="background:${i.color}" aria-hidden="true"></div>
      <div class="item-info">
        <div class="item-title">${i.title}</div>
        <div class="item-meta">${i.author} · Qty ${i.qty}</div>
      </div>
      <div class="item-price">${fmt(i.price * i.qty)}</div>
    </li>`).join("");

  $("subtotal").textContent = fmt(subtotal);
  $("shipping").textContent = shipping ? fmt(shipping) : "Free";
  $("total").textContent = fmt(total);
  $("btn-total").textContent = fmt(total);

  const form = $("checkout-form");
  const fields = ["name", "street", "city", "postcode", "country"];
  const labels = {
    name: "full name", street: "street address", city: "city",
    postcode: "postcode", country: "country"
  };

  function validate(id) {
    const el = $(id);
    const err = $(id + "-error");
    let msg = "";
    if (!el.value.trim()) msg = "Please enter your " + labels[id] + ".";
    else if (id === "postcode" && !/^[A-Za-z0-9][A-Za-z0-9 -]{2,9}$/.test(el.value.trim()))
      msg = "Please enter a valid postcode.";
    err.textContent = msg;
    el.classList.toggle("invalid", !!msg);
    el.setAttribute("aria-invalid", msg ? "true" : "false");
    if (msg) el.setAttribute("aria-describedby", id + "-error");
    else el.removeAttribute("aria-describedby");
    return !msg;
  }

  fields.forEach(id => {
    $(id).addEventListener("blur", () => validate(id));
    $(id).addEventListener("input", () => {
      if ($(id).classList.contains("invalid")) validate(id);
    });
  });

  form.addEventListener("submit", e => {
    e.preventDefault();
    const results = fields.map(validate);
    const firstBad = fields.find((id, i) => !results[i]);
    if (firstBad) { $(firstBad).focus(); return; }

    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    const note = $("confirmation");
    note.textContent = "Thank you, " + $("name").value.trim().split(" ")[0] +
      "! Your order of " + fmt(total) + " has been placed.";
    note.hidden = false;
  });
})();
