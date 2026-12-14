(function () {
  var thumbs = document.querySelectorAll('.thumb');
  var label = document.getElementById('gallery-label');
  thumbs.forEach(function (t) {
    t.addEventListener('click', function () {
      thumbs.forEach(function (o) {
        o.classList.remove('is-active');
        o.setAttribute('aria-pressed', 'false');
      });
      t.classList.add('is-active');
      t.setAttribute('aria-pressed', 'true');
      label.textContent = 'Photo ' + t.dataset.index + ' of 4';
    });
  });

  var colourName = document.getElementById('colour-name');
  document.querySelectorAll('input[name="colour"]').forEach(function (r) {
    r.addEventListener('change', function () { colourName.textContent = r.value; });
  });

  var form = document.getElementById('product-form');
  var err = document.getElementById('size-error');
  var status = document.getElementById('cart-status');
  var count = document.getElementById('cart-count');
  var total = 0;

  form.querySelectorAll('input[name="size"]').forEach(function (r) {
    r.addEventListener('change', function () { err.hidden = true; });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var size = form.querySelector('input[name="size"]:checked');
    if (!size) {
      err.hidden = false;
      status.textContent = '';
      form.querySelector('input[name="size"]:not(:disabled)').focus();
      return;
    }
    var colour = form.querySelector('input[name="colour"]:checked').value;
    total += 1;
    count.textContent = total;
    status.textContent = 'Added to cart: Storm Shell Jacket, ' + colour + ', size ' + size.value + '.';
  });
})();
