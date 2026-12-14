(() => {
  const form = document.getElementById('product-form');
  const status = document.getElementById('status');
  const cartCount = document.getElementById('cart-count');
  const sizeError = document.getElementById('size-error');
  let count = 0;

  // Gallery placeholder thumbnails
  const label = document.getElementById('gallery-label');
  const thumbs = document.querySelectorAll('.thumb');
  thumbs.forEach(t => t.addEventListener('click', () => {
    thumbs.forEach(o => { o.classList.remove('active'); o.setAttribute('aria-selected', 'false'); });
    t.classList.add('active');
    t.setAttribute('aria-selected', 'true');
    label.textContent = `Photo ${t.dataset.index} of 4`;
  }));

  // Colour / size labels
  form.addEventListener('change', e => {
    if (e.target.name === 'colour') document.getElementById('colour-name').textContent = e.target.value;
    if (e.target.name === 'size') {
      document.getElementById('size-name').textContent = e.target.value;
      sizeError.hidden = true;
    }
  });

  // Add to cart
  form.addEventListener('submit', e => {
    e.preventDefault();
    const colour = form.colour.value;
    const size = form.size.value;
    if (!size) {
      sizeError.hidden = false;
      status.textContent = '';
      return;
    }
    count++;
    cartCount.textContent = count;
    status.textContent = `Added: ${colour}, size ${size}.`;
  });

  // Tabs
  const tabs = document.querySelectorAll('.tab');
  tabs.forEach(tab => tab.addEventListener('click', () => {
    tabs.forEach(t => {
      const active = t === tab;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active);
      document.getElementById(t.getAttribute('aria-controls')).hidden = !active;
    });
  }));

  // "128 reviews" link opens the reviews tab
  document.querySelector('.rating-summary a').addEventListener('click', () => {
    document.getElementById('tab-reviews').click();
  });
})();
