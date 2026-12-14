// Monthly / yearly billing toggle
const buttons = document.querySelectorAll('.billing-btn');
const amounts = document.querySelectorAll('.amount');
const billed = document.querySelectorAll('.billed');

function setPeriod(period) {
  buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.period === period)));
  amounts.forEach((el) => {
    el.textContent = '$' + el.dataset[period];
  });
  billed.forEach((el) => {
    el.textContent = el.dataset[period];
  });
}

buttons.forEach((b) => b.addEventListener('click', () => setPeriod(b.dataset.period)));
