(function () {
  var items = [
    { title: 'The Quiet Orchard', price: 12.99 },
    { title: 'Atlas of Small Rivers', price: 18.5 }
  ];
  var SHIPPING = 3.5;
  var fmt = function (n) { return '£' + n.toFixed(2); };

  var subtotal = items.reduce(function (s, i) { return s + i.price; }, 0);
  var total = subtotal + SHIPPING;

  document.getElementById('subtotal').textContent = fmt(subtotal);
  document.getElementById('shipping').textContent = fmt(SHIPPING);
  document.getElementById('total').textContent = fmt(total);
  document.querySelectorAll('[data-total]').forEach(function (el) { el.textContent = fmt(total); });

  var form = document.getElementById('checkout-form');
  var status = document.getElementById('status');
  var fields = ['name', 'street', 'city', 'postcode', 'country'];
  var labels = { name: 'your name', street: 'your street address', city: 'your city', postcode: 'your postcode', country: 'a country' };

  function validate(id) {
    var el = document.getElementById(id);
    var err = document.getElementById(id + '-error');
    var ok = el.value.trim() !== '';
    el.setAttribute('aria-invalid', ok ? 'false' : 'true');
    if (!ok) el.setAttribute('aria-describedby', id + '-error'); else el.removeAttribute('aria-describedby');
    err.textContent = ok ? '' : 'Please enter ' + labels[id] + '.';
    return ok;
  }

  fields.forEach(function (id) {
    var el = document.getElementById(id);
    el.addEventListener('blur', function () { if (el.value || el.getAttribute('aria-invalid')) validate(id); });
    el.addEventListener('input', function () { if (el.getAttribute('aria-invalid') === 'true') validate(id); });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.textContent = '';
    var firstBad = null;
    fields.forEach(function (id) {
      if (!validate(id) && !firstBad) firstBad = id;
    });
    if (firstBad) { document.getElementById(firstBad).focus(); return; }

    var btn = form.querySelector('.place-order');
    btn.disabled = true;
    // Demo only: no backend; simulate order placement.
    setTimeout(function () {
      status.textContent = 'Thank you, ' + document.getElementById('name').value.trim() + '! Your order has been placed.';
      btn.disabled = false;
    }, 600);
  });
})();
