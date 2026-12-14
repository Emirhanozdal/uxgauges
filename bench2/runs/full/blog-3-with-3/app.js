(function () {
  'use strict';

  var PAGE_SIZE = 6;

  var POSTS = [
    { title: 'A Slow Weekend in Lisbon: Tiles, Trams and Custard Tarts', cat: 'City Guides', date: '2026-12-02', read: 8, seed: 'lisbon', excerpt: 'Skip the queues and explore the hilltop miradouros, hidden tascas and the best pastéis de nata in the city.' },
    { title: 'Street Food Pilgrimage: Eating Your Way Through Bangkok', cat: 'Food', date: '2026-11-27', read: 10, seed: 'bangkok', excerpt: 'From boat noodles to mango sticky rice, the stalls, markets and night carts that locals actually queue for.' },
    { title: 'Backpacking Southeast Asia on $40 a Day', cat: 'Budget', date: '2026-11-21', read: 9, seed: 'sea-backpack', excerpt: 'Real numbers for hostels, buses and meals across Thailand, Vietnam and Laos, plus where we splurged.' },
    { title: 'The Hidden Beaches of Sardinia You Can Only Reach on Foot', cat: 'Beaches', date: '2026-11-15', read: 7, seed: 'sardinia', excerpt: 'Turquoise coves, juniper-scented trails and a few practical tips for avoiding the August crowds.' },
    { title: 'Hiking the Dolomites: Hut-to-Hut for Beginners', cat: 'Adventure', date: '2026-11-08', read: 11, seed: 'dolomites', excerpt: 'How to plan a first multi-day trek with comfortable beds, hot dinners and jaw-dropping alpine views.' },
    { title: 'Three Perfect Days in Kyoto Without the Crowds', cat: 'City Guides', date: '2026-10-30', read: 8, seed: 'kyoto', excerpt: 'Dawn temples, quiet canal walks and a tea house that feels a century away from the tourist trail.' },
    { title: 'Oaxaca on a Plate: Mole, Mezcal and Market Mornings', cat: 'Food', date: '2026-10-22', read: 9, seed: 'oaxaca', excerpt: 'A food lover’s guide to the seven moles, the best tlayudas and how to taste mezcal like a local.' },
    { title: 'How to Fly Cheaper: Seven Tricks That Actually Work', cat: 'Budget', date: '2026-10-14', read: 6, seed: 'flights', excerpt: 'Flexible dates, nearby airports and fare alerts. The habits that saved us thousands over the past year.' },
    { title: 'Island Hopping in the Greek Cyclades', cat: 'Beaches', date: '2026-10-05', read: 12, seed: 'cyclades', excerpt: 'Ferries, whitewashed villages and sunsets: a two-week route that balances famous names and quiet gems.' },
    { title: 'Kayaking the Fjords of Patagonia', cat: 'Adventure', date: '2026-09-27', read: 10, seed: 'patagonia', excerpt: 'Glacier-fed waters, wild camping and what to pack when the weather changes every twenty minutes.' },
    { title: 'Istanbul’s Best Breakfasts, Neighborhood by Neighborhood', cat: 'Food', date: '2026-09-18', read: 7, seed: 'istanbul', excerpt: 'Simit, kaymak, menemen and endless tea: where to start the day in the city that straddles two continents.' },
    { title: 'Marrakech Medina Survival Guide', cat: 'City Guides', date: '2026-09-09', read: 8, seed: 'marrakech', excerpt: 'Getting lost is half the fun, but these tips on haggling, riads and quiet corners will help.' }
  ];

  var state = { category: 'all', query: '', shown: PAGE_SIZE };

  var grid = document.getElementById('grid');
  var empty = document.getElementById('empty');
  var status = document.getElementById('status');
  var moreBtn = document.getElementById('load-more');
  var search = document.getElementById('search');
  var filters = document.getElementById('filters');

  function esc(s) {
    return s.replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function highlight(text, q) {
    var safe = esc(text);
    if (!q) return safe;
    var re = new RegExp('(' + esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
    return safe.replace(re, '<mark>$1</mark>');
  }

  function fmtDate(iso) {
    return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function matches(p) {
    if (state.category !== 'all' && p.cat !== state.category) return false;
    if (!state.query) return true;
    var hay = (p.title + ' ' + p.excerpt + ' ' + p.cat).toLowerCase();
    return state.query.toLowerCase().split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }

  function cardHTML(p) {
    var q = state.query.trim();
    return '<article class="card">' +
      '<div class="card-media"><img src="https://picsum.photos/seed/' + p.seed + '/600/400" alt="" loading="lazy" width="600" height="400"></div>' +
      '<div class="card-body">' +
        '<p class="meta"><span class="meta-cat">' + esc(p.cat) + '</span></p>' +
        '<h3><a href="#">' + highlight(p.title, q) + '</a></h3>' +
        '<p>' + highlight(p.excerpt, q) + '</p>' +
        '<p class="meta"><time datetime="' + p.date + '">' + fmtDate(p.date) + '</time> · ' + p.read + ' min read</p>' +
      '</div></article>';
  }

  function render(keepCount) {
    var results = POSTS.filter(matches);
    var visible = results.slice(0, state.shown);

    grid.innerHTML = visible.map(cardHTML).join('');
    empty.hidden = results.length > 0;
    moreBtn.parentElement.hidden = results.length <= state.shown;

    status.textContent = results.length
      ? 'Showing ' + visible.length + ' of ' + results.length + ' post' + (results.length === 1 ? '' : 's')
      : '';
  }

  function resetShown() { state.shown = PAGE_SIZE; }

  filters.addEventListener('click', function (e) {
    var btn = e.target.closest('.chip');
    if (!btn) return;
    state.category = btn.dataset.category;
    filters.querySelectorAll('.chip').forEach(function (c) {
      var on = c === btn;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-pressed', on);
    });
    resetShown();
    render();
  });

  var timer;
  search.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      state.query = search.value.trim();
      resetShown();
      render();
    }, 150);
  });

  document.getElementById('search-form').addEventListener('submit', function (e) { e.preventDefault(); });

  moreBtn.addEventListener('click', function () {
    state.shown += PAGE_SIZE;
    render();
  });

  document.getElementById('reset').addEventListener('click', function () {
    state.category = 'all';
    state.query = '';
    search.value = '';
    filters.querySelectorAll('.chip').forEach(function (c) {
      var on = c.dataset.category === 'all';
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-pressed', on);
    });
    resetShown();
    render();
  });

  render();
})();
