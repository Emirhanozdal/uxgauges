const buttons = document.querySelectorAll('.toggle-btn');

function fmt(n) {
  const v = Number(n);
  return '$' + (Number.isInteger(v) ? v : v.toFixed(2));
}

function setPeriod(period) {
  buttons.forEach(b => {
    const on = b.dataset.period === period;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on);
  });
  document.querySelectorAll('.amount[data-monthly]').forEach(el => {
    el.textContent = fmt(el.dataset[period]);
  });
  document.querySelectorAll('.billing-note[data-monthly]').forEach(el => {
    el.textContent = el.dataset[period];
  });
}

buttons.forEach(b => b.addEventListener('click', () => setPeriod(b.dataset.period)));
