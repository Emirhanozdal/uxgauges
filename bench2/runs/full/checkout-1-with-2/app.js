(function () {
  var form = document.getElementById('checkout-form');
  var status = document.getElementById('status');
  var fields = ['name', 'street', 'city', 'postcode', 'country'];
  var labels = {
    name: 'full name', street: 'street address', city: 'city',
    postcode: 'postcode', country: 'country'
  };

  function validate(id) {
    var el = document.getElementById(id);
    var err = document.getElementById(id + '-error');
    var value = el.value.trim();
    var msg = '';
    if (!value) {
      msg = (id === 'country' ? 'Select your ' : 'Enter your ') + labels[id] + '.';
    } else if (id === 'postcode' && !/^[A-Za-z0-9][A-Za-z0-9 \-]{2,9}$/.test(value)) {
      msg = 'Enter a valid postcode.';
    }
    err.textContent = msg;
    err.hidden = !msg;
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) el.setAttribute('aria-describedby', id + '-error');
    else el.removeAttribute('aria-describedby');
    return !msg;
  }

  fields.forEach(function (id) {
    var el = document.getElementById(id);
    el.addEventListener('blur', function () { validate(id); });
    el.addEventListener('input', function () {
      if (el.getAttribute('aria-invalid') === 'true') validate(id);
    });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var firstBad = null;
    fields.forEach(function (id) {
      if (!validate(id) && !firstBad) firstBad = id;
    });
    if (firstBad) {
      document.getElementById(firstBad).focus();
      return;
    }
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Placing order…';
    // Demo only: no backend, simulate a short request.
    setTimeout(function () {
      status.textContent = 'Thank you! Your order has been placed. A confirmation will be sent shortly.';
      status.hidden = false;
      btn.textContent = 'Order placed';
      status.focus();
    }, 700);
  });
})();
