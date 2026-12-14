// Monthly / yearly billing toggle
const buttons = document.querySelectorAll('.toggle button');
const amounts = document.querySelectorAll('.amount');
const billed = document.querySelector('.billed[data-monthly]');

buttons.forEach(btn => {
  btn.addEventListener('click', () => {
    const period = btn.dataset.period;
    buttons.forEach(b => {
      const on = b === btn;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on);
    });
    amounts.forEach(el => { el.textContent = '$' + el.dataset[period]; });
    if (billed) billed.textContent = billed.dataset[period];
  });
});
