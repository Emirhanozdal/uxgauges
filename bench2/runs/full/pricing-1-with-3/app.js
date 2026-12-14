(function () {
  var monthlyBtn = document.getElementById('btn-monthly');
  var yearlyBtn = document.getElementById('btn-yearly');
  var items = document.querySelectorAll('[data-monthly]');

  function setPeriod(period) {
    var yearly = period === 'yearly';
    monthlyBtn.setAttribute('aria-pressed', String(!yearly));
    yearlyBtn.setAttribute('aria-pressed', String(yearly));
    items.forEach(function (el) {
      el.textContent = el.getAttribute(yearly ? 'data-yearly' : 'data-monthly');
    });
  }

  monthlyBtn.addEventListener('click', function () { setPeriod('monthly'); });
  yearlyBtn.addEventListener('click', function () { setPeriod('yearly'); });
})();
