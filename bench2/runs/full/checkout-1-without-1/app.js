(function () {
  var items = [9.99, 14.50];
  var shipping = 3.50;
  var fmt = function (n) { return '£' + n.toFixed(2); };

  var subtotal = items.reduce(function (a, b) { return a + b; }, 0);
  var total = subtotal + shipping;

  document.getElementById('subtotal').textContent = fmt(subtotal);
  document.getElementById('shipping').textContent = fmt(shipping);
  document.getElementById('total').textContent = fmt(total);
  document.getElementById('btn-total').textContent = fmt(total);

  var form = document.getElementById('checkout-form');
  var messages = {
    name: 'Please enter your full name.',
    street: 'Please enter your street address.',
    city: 'Please enter your city.',
    postcode: 'Please enter your postcode.',
    country: 'Please select your country.'
  };

  function validate(input) {
    var ok = input.value.trim() !== '';
    var field = input.closest('.field');
    field.classList.toggle('invalid', !ok);
    input.setAttribute('aria-invalid', String(!ok));
    document.getElementById(input.id + '-error').textContent = ok ? '' : messages[input.id];
    return ok;
  }

  Array.prototype.forEach.call(form.elements, function (el) {
    if (!el.name) return;
    el.addEventListener('blur', function () { validate(el); });
    el.addEventListener('input', function () {
      if (el.closest('.field').classList.contains('invalid')) validate(el);
    });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var firstBad = null;
    Array.prototype.forEach.call(form.elements, function (el) {
      if (el.name && !validate(el) && !firstBad) firstBad = el;
    });
    if (firstBad) { firstBad.focus(); return; }

    var btn = form.querySelector('.place-order');
    btn.disabled = true;
    var msg = document.getElementById('confirmation');
    msg.textContent = 'Thank you, ' + document.getElementById('name').value.trim() + '! Your order of ' +
      fmt(total) + ' has been placed.';
    msg.hidden = false;
  });
})();
