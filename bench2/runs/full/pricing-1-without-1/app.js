const buttons = document.querySelectorAll('.opt');

function setPeriod(period) {
  buttons.forEach(b => {
    const on = b.dataset.period === period;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on);
  });

  document.querySelectorAll('.amount[data-monthly]').forEach(el => {
    const v = parseFloat(el.dataset[period]);
    el.textContent = '$' + (Number.isInteger(v) ? v : v.toFixed(2));
  });

  document.querySelectorAll('.billed[data-monthly]').forEach(el => {
    el.textContent = el.dataset[period];
  });
}

buttons.forEach(b => b.addEventListener('click', () => setPeriod(b.dataset.period)));
