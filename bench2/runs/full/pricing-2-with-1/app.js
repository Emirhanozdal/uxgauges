const buttons = { monthly: document.getElementById('monthly'), yearly: document.getElementById('yearly') };

function setPeriod(period) {
  for (const [key, btn] of Object.entries(buttons)) {
    btn.setAttribute('aria-pressed', String(key === period));
  }
  document.querySelectorAll('.amount').forEach(el => {
    el.textContent = '$' + el.dataset[period];
  });
  document.querySelectorAll('.billed').forEach(el => {
    el.textContent = el.dataset[period];
  });
}

buttons.monthly.addEventListener('click', () => setPeriod('monthly'));
buttons.yearly.addEventListener('click', () => setPeriod('yearly'));
