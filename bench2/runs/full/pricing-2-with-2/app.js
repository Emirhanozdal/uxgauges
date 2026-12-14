// Monthly / yearly billing toggle for the Pro plan price.
(function () {
  var buttons = document.querySelectorAll('.toggle-btn');
  var amount = document.querySelector('.amount[data-monthly]');
  var billed = document.querySelector('.billed[data-monthly]');

  function setPeriod(period) {
    buttons.forEach(function (btn) {
      var active = btn.dataset.period === period;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    amount.textContent = amount.dataset[period];
    billed.textContent = billed.dataset[period];
  }

  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () { setPeriod(btn.dataset.period); });
  });
})();
