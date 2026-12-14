const buttons = document.querySelectorAll('.toggle-btn');

function format(n) {
  const v = Number(n);
  return '$' + (Number.isInteger(v) ? v : v.toFixed(2));
}

function setPeriod(period) {
  buttons.forEach(b => {
    const on = b.dataset.period === period;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  document.querySelectorAll('.amount').forEach(el => {
    el.textContent = format(el.dataset[period]);
  });
  document.querySelectorAll('.billing-note').forEach(el => {
    el.textContent = el.dataset[period];
  });
}

buttons.forEach(b => b.addEventListener('click', () => setPeriod(b.dataset.period)));

document.querySelectorAll('.cta').forEach(btn => {
  btn.addEventListener('click', () => {
    const plan = btn.closest('.plan').querySelector('h2').textContent;
    const period = document.querySelector('.toggle-btn.active').dataset.period;
    console.log(`Selected ${plan} (${period})`);
  });
});
