const buttons = document.querySelectorAll('.toggle-btn');
const amounts = document.querySelectorAll('.amount[data-monthly]');
const notes = document.querySelectorAll('.billing-note[data-monthly]');

const fmt = n => '$' + (Number.isInteger(+n) ? n : (+n).toFixed(2));

function setPeriod(period) {
  buttons.forEach(b => {
    const on = b.dataset.period === period;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on);
  });
  amounts.forEach(el => { el.textContent = fmt(el.dataset[period]); });
  notes.forEach(el => { el.textContent = el.dataset[period]; });
}

buttons.forEach(b => b.addEventListener('click', () => setPeriod(b.dataset.period)));

document.querySelectorAll('.cta').forEach(btn => {
  btn.addEventListener('click', () => {
    const plan = btn.closest('.plan').querySelector('h2').textContent;
    console.log('Selected plan:', plan);
  });
});
