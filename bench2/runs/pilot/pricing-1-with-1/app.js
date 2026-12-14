(function () {
  var buttons = { monthly: document.getElementById('monthly'), yearly: document.getElementById('yearly') };

  function format(n) {
    return '$' + (Number.isInteger(+n) ? n : (+n).toFixed(2));
  }

  function setPeriod(period) {
    Object.keys(buttons).forEach(function (k) {
      buttons[k].setAttribute('aria-pressed', String(k === period));
    });
    document.querySelectorAll('.amount[data-monthly]').forEach(function (el) {
      el.textContent = format(el.dataset[period]);
    });
    document.querySelectorAll('.billing-note[data-monthly]').forEach(function (el) {
      el.textContent = el.dataset[period];
    });
  }

  buttons.monthly.addEventListener('click', function () { setPeriod('monthly'); });
  buttons.yearly.addEventListener('click', function () { setPeriod('yearly'); });
})();
