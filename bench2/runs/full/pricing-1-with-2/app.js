(function () {
  var buttons = document.querySelectorAll('.period');
  var targets = document.querySelectorAll('[data-monthly]');

  function setPeriod(period) {
    buttons.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.period === period));
    });
    targets.forEach(function (el) {
      el.textContent = el.dataset[period];
    });
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function () { setPeriod(b.dataset.period); });
  });
})();
