(function () {
  var buttons = {
    monthly: document.getElementById('btn-monthly'),
    yearly: document.getElementById('btn-yearly')
  };

  function format(n) {
    return '$' + (Number.isInteger(n) ? n : n.toFixed(2));
  }

  function setPeriod(period) {
    var yearly = period === 'yearly';
    buttons.monthly.setAttribute('aria-pressed', String(!yearly));
    buttons.yearly.setAttribute('aria-pressed', String(yearly));

    document.querySelectorAll('.plan').forEach(function (plan) {
      var price = plan.querySelector('.price[data-monthly]');
      if (!price) return;
      var amount = parseFloat(price.dataset[period]);
      price.querySelector('.amount').textContent = format(amount);
      var note = plan.querySelector('.billing-note');
      if (amount === 0) return;
      note.textContent = yearly
        ? 'Billed yearly (' + format(amount * 12) + ' / user)'
        : 'Billed monthly';
    });
  }

  buttons.monthly.addEventListener('click', function () { setPeriod('monthly'); });
  buttons.yearly.addEventListener('click', function () { setPeriod('yearly'); });
})();
