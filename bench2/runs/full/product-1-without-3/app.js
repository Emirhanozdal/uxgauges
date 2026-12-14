(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  // Gallery placeholder
  const main = $('#gallery-main');
  const label = $('#gallery-label');
  $$('.thumb').forEach((t) =>
    t.addEventListener('click', () => {
      $$('.thumb').forEach((x) => x.classList.remove('active'));
      t.classList.add('active');
      label.textContent = `Photo ${+t.dataset.i + 1} of 4`;
    })
  );

  // Colour label + tint the placeholder
  $$('input[name="colour"]').forEach((r) =>
    r.addEventListener('change', () => {
      $('#colour-name').textContent = r.value;
    })
  );

  // Add to cart
  let count = 0;
  const status = $('#status');
  $('#product-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const size = document.querySelector('input[name="size"]:checked');
    const colour = document.querySelector('input[name="colour"]:checked').value;
    const err = $('#size-error');
    if (!size) {
      err.hidden = false;
      status.textContent = '';
      return;
    }
    err.hidden = true;
    count += 1;
    $('#cart-count').textContent = count;
    status.textContent = `Added: Ridgeline Storm Shell – ${colour}, size ${size.value}`;
  });
  $$('input[name="size"]').forEach((r) =>
    r.addEventListener('change', () => ($('#size-error').hidden = true))
  );

  // Tabs
  const tabs = $$('[role="tab"]');
  function select(tab) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
  }
  tabs.forEach((t) => t.addEventListener('click', () => select(t)));
  $('#rating-link').addEventListener('click', () => select($('#tab-reviews')));

  // Reviews
  const list = $('#review-list');
  $('#review-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#r-name').value.trim();
    const text = $('#r-text').value.trim();
    const rating = +$('#r-rating').value;
    if (!name || !text) return;
    const art = document.createElement('article');
    art.className = 'review';
    const head = document.createElement('div');
    head.className = 'review-head';
    const stars = document.createElement('span');
    stars.className = 'stars';
    stars.textContent = '★'.repeat(rating) + '☆'.repeat(5 - rating);
    stars.setAttribute('aria-label', `${rating} out of 5`);
    head.append(stars);
    const p = document.createElement('p');
    p.textContent = text;
    const by = document.createElement('p');
    by.className = 'muted';
    by.textContent = `${name} · Just now`;
    art.append(head, p, by);
    list.prepend(art);
    e.target.reset();
  });
})();
