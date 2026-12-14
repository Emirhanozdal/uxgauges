(function () {
  var form = document.getElementById('checkout-form');
  var status = document.getElementById('status');
  var button = document.querySelector('button[form="checkout-form"]');
  var labels = { name: 'full name', street: 'street address', city: 'city', postcode: 'postcode', country: 'country' };

  function check(field) {
    var err = document.getElementById(field.id + '-error');
    var msg = '';
    if (!field.value.trim()) {
      msg = 'Please enter your ' + labels[field.id] + '.';
      if (field.id === 'country') msg = 'Please select your country.';
    }
    err.textContent = msg;
    if (msg) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', err.id);
    } else {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
    return !msg;
  }

  var fields = Array.prototype.slice.call(form.elements).filter(function (f) { return f.id; });
  fields.forEach(function (f) {
    f.addEventListener('blur', function () { if (f.value || f.hasAttribute('aria-invalid')) check(f); });
    f.addEventListener('input', function () { if (f.hasAttribute('aria-invalid')) check(f); });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var firstBad = null;
    fields.forEach(function (f) { if (!check(f) && !firstBad) firstBad = f; });
    if (firstBad) { firstBad.focus(); status.textContent = ''; return; }
    button.disabled = true;
    status.textContent = 'Placing your order…';
    setTimeout(function () {
      status.textContent = 'Thank you, ' + form.name.value.trim() + '! Your order is placed.';
      button.disabled = false;
    }, 800);
  });
})();
