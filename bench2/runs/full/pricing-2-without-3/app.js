const buttons = document.querySelectorAll('.toggle button');

function setPeriod(period) {
  buttons.forEach(b => {
    const on = b.dataset.period === period;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on);
  });
  document.querySelectorAll('.amount').forEach(el => {
    el.textContent = '$' + el.dataset[period];
  });
  document.querySelectorAll('.billed').forEach(el => {
    el.textContent = el.dataset[period];
  });
}

buttons.forEach(b => b.addEventListener('click', () => setPeriod(b.dataset.period)));
