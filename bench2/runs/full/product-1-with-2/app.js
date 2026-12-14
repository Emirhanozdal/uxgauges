(function () {
  var form = document.getElementById('product-form');
  var status = document.getElementById('status');
  var sizeError = document.getElementById('size-error');
  var count = document.getElementById('cart-count');
  var colourName = document.getElementById('colour-name');
  var galleryLabel = document.getElementById('gallery-label');
  var galleryMain = document.getElementById('gallery-main');
  var thumbs = document.querySelectorAll('.thumb');
  var cart = 0;

  thumbs.forEach(function (t) {
    t.addEventListener('click', function () {
      thumbs.forEach(function (o) {
        o.classList.remove('is-active');
        o.setAttribute('aria-pressed', 'false');
      });
      t.classList.add('is-active');
      t.setAttribute('aria-pressed', 'true');
      galleryLabel.textContent = t.dataset.label;
      galleryMain.setAttribute('aria-label', 'Product photo placeholder: Stormline jacket, ' + t.dataset.label.toLowerCase());
    });
  });

  form.addEventListener('change', function (e) {
    if (e.target.name === 'colour') colourName.textContent = e.target.value;
    if (e.target.name === 'size') {
      sizeError.hidden = true;
      e.target.closest('fieldset').classList.remove('invalid');
    }
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var size = form.querySelector('input[name="size"]:checked');
    var colour = form.querySelector('input[name="colour"]:checked').value;
    if (!size) {
      sizeError.hidden = false;
      sizeError.closest('fieldset').classList.add('invalid');
      status.textContent = '';
      form.querySelector('input[name="size"]:not(:disabled)').focus();
      return;
    }
    cart += 1;
    count.textContent = cart;
    status.textContent = 'Added to cart: ' + colour + ', size ' + size.value + '.';
  });
})();
