(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Gallery
  $('#gallery-thumbs').addEventListener('click', e => {
    const t = e.target.closest('.thumb');
    if (!t) return;
    $$('.thumb').forEach(b => b.classList.toggle('active', b === t));
    $('#gallery-label').textContent = t.dataset.label;
  });

  // Colour label
  $('#swatches').addEventListener('change', e => {
    $('#colour-name').textContent = e.target.value;
  });

  // Quantity
  const qty = $('#qty');
  const clampQty = v => Math.min(10, Math.max(1, parseInt(v, 10) || 1));
  $('#qty-minus').onclick = () => (qty.value = clampQty(qty.value - 1));
  $('#qty-plus').onclick = () => (qty.value = clampQty(+qty.value + 1));
  qty.addEventListener('change', () => (qty.value = clampQty(qty.value)));

  // Add to cart
  let cartCount = 0;
  $('#product-form').addEventListener('submit', e => {
    e.preventDefault();
    const size = $('input[name=size]:checked');
    const err = $('#size-error');
    const status = $('#status');
    if (!size) {
      err.hidden = false;
      status.textContent = '';
      return;
    }
    err.hidden = true;
    const colour = $('input[name=colour]:checked').value;
    const n = clampQty(qty.value);
    cartCount += n;
    $('#cart-count').textContent = cartCount;
    status.textContent = `Added ${n} × Ridgeline Storm Shell (${colour}, ${size}) to your cart.`;
  });
  $('#sizes').addEventListener('change', () => ($('#size-error').hidden = true));

  // Tabs: scroll to sections and reflect selection
  const tabs = $$('[role=tab]');
  tabs.forEach(tab => tab.addEventListener('click', () => {
    tabs.forEach(t => t.setAttribute('aria-selected', t === tab));
    document.getElementById(tab.getAttribute('aria-controls')).scrollIntoView({ behavior: 'smooth' });
  }));

  // Reviews
  const reviews = [
    { name: 'Dana K.', rating: 5, date: '2026-10-02', text: 'Walked six hours through steady rain in the Lakes and stayed completely dry. Hood fits over a helmet.', verified: true },
    { name: 'Marcus T.', rating: 5, date: '2026-09-18', text: 'Light, packs small, and the pit zips actually work. Sleeves are a touch long for me.', verified: true },
    { name: 'Priya S.', rating: 4, date: '2026-08-30', text: 'Great shell. Runs slightly roomy so size down if you want a closer fit.', verified: false },
  ];

  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);

  function renderReviews() {
    const avg = reviews.reduce((a, r) => a + r.rating, 0) / reviews.length;
    const count = reviews.length;
    $('#big-rating').textContent = avg.toFixed(1);
    $('#review-count').textContent = `Based on ${count} review${count === 1 ? '' : 's'}`;
    $('#rating-summary').textContent = `${avg.toFixed(1)} (${count} review${count === 1 ? '' : 's'})`;
    $('#review-list').innerHTML = reviews.map(r => `
      <article class="review">
        <div class="review-head">
          <h4>${esc(r.name)} ${r.verified ? '<span class="verified">Verified buyer</span>' : ''}</h4>
          <time datetime="${r.date}">${r.date}</time>
        </div>
        <div class="stars" role="img" aria-label="${r.rating} out of 5 stars">${stars(r.rating)}</div>
        <p>${esc(r.text)}</p>
      </article>`).join('');
  }

  $('#review-form').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#rv-name').value.trim();
    const text = $('#rv-text').value.trim();
    if (!name || !text) return;
    reviews.unshift({
      name, text,
      rating: +$('#rv-rating').value,
      date: new Date().toISOString().slice(0, 10),
      verified: false,
    });
    e.target.reset();
    renderReviews();
  });

  renderReviews();
})();
