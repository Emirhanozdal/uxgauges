(function () {
  var form = document.getElementById('buy-form');
  var colourName = document.getElementById('colour-name');
  var sizeError = document.getElementById('size-error');
  var status = document.getElementById('status');
  var count = document.getElementById('cart-count');
  var label = document.getElementById('gallery-label');
  var thumbs = document.querySelectorAll('.thumb');
  var cart = 0;

  thumbs.forEach(function (t, i) {
    t.addEventListener('click', function () {
      thumbs.forEach(function (x) { x.classList.remove('active'); x.setAttribute('aria-pressed', 'false'); });
      t.classList.add('active');
      t.setAttribute('aria-pressed', 'true');
      label.textContent = 'Photo ' + (i + 1) + ' of ' + thumbs.length;
    });
  });

  form.addEventListener('change', function (e) {
    if (e.target.name === 'colour') colourName.textContent = e.target.value;
    if (e.target.name === 'size') { sizeError.hidden = true; status.textContent = ''; }
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var size = form.querySelector('input[name=size]:checked');
    var colour = form.querySelector('input[name=colour]:checked').value;
    if (!size) {
      sizeError.hidden = false;
      status.textContent = '';
      form.querySelector('input[name=size]:not(:disabled)').focus();
      return;
    }
    cart += 1;
    count.textContent = cart;
    status.textContent = 'Added to cart: ' + colour + ', size ' + size.value + '.';
  });
})();
