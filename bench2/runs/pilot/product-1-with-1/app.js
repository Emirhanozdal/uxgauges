(function () {
  var form = document.getElementById('product-form');
  var status = document.getElementById('status');
  var sizeError = document.getElementById('size-error');
  var countEl = document.getElementById('cart-count');
  var cartLink = document.querySelector('.cart-link');
  var count = 0;

  // Gallery thumbnails
  var main = document.getElementById('gallery-main');
  var label = document.getElementById('gallery-label');
  document.querySelectorAll('.thumb').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.thumb').forEach(function (b) {
        b.classList.remove('is-active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-pressed', 'true');
      label.textContent = btn.dataset.label;
      main.setAttribute('aria-label', 'Product photo placeholder: jacket, ' + btn.dataset.label.toLowerCase());
    });
  });

  // Colour name
  form.addEventListener('change', function (e) {
    if (e.target.name === 'colour') {
      document.getElementById('colour-name').textContent = e.target.value;
    }
    if (e.target.name === 'size') {
      sizeError.hidden = true;
      status.textContent = '';
    }
  });

  // Add to cart
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var size = form.querySelector('input[name="size"]:checked');
    var colour = form.querySelector('input[name="colour"]:checked').value;
    if (!size) {
      sizeError.hidden = false;
      status.textContent = '';
      form.querySelector('input[name="size"]:not(:disabled)').focus();
      return;
    }
    count++;
    countEl.textContent = count;
    cartLink.setAttribute('aria-label', 'Cart, ' + count + (count === 1 ? ' item' : ' items'));
    status.textContent = 'Added to cart: Storm Shell, ' + colour + ', size ' + size.value + '.';
  });
})();
