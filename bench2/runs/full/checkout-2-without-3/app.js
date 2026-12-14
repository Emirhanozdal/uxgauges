(() => {
  const $ = (id) => document.getElementById(id);
  const form = $('payment-form');
  const f = {
    name: $('card-name'),
    number: $('card-number'),
    expiry: $('card-expiry'),
    cvc: $('card-cvc'),
  };

  const digits = (s) => s.replace(/\D/g, '');

  // Luhn checksum
  function luhn(num) {
    let sum = 0, alt = false;
    for (let i = num.length - 1; i >= 0; i--) {
      let d = +num[i];
      if (alt) { d *= 2; if (d > 9) d -= 9; }
      sum += d;
      alt = !alt;
    }
    return sum % 10 === 0;
  }

  const isAmex = (n) => /^3[47]/.test(n);

  // Formatting
  f.number.addEventListener('input', () => {
    const d = digits(f.number.value).slice(0, isAmex(digits(f.number.value)) ? 15 : 19);
    const groups = isAmex(d) ? [4, 6, 5] : [4, 4, 4, 4, 3];
    const parts = [];
    let i = 0;
    for (const g of groups) { if (i < d.length) parts.push(d.slice(i, i + g)); i += g; }
    f.number.value = parts.join(' ');
  });

  f.expiry.addEventListener('input', (e) => {
    let d = digits(f.expiry.value).slice(0, 4);
    if (d.length === 1 && +d > 1) d = '0' + d;
    const deleting = e.inputType && e.inputType.startsWith('delete');
    f.expiry.value = d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}`
      : d.length === 2 && !deleting ? `${d} / ` : d;
  });

  f.cvc.addEventListener('input', () => {
    f.cvc.value = digits(f.cvc.value).slice(0, 4);
  });

  // Validation
  const validators = {
    name: (v) => (v.trim().length < 2 ? 'Enter the name as shown on your card.' : ''),
    number: (v) => {
      const d = digits(v);
      if (d.length < 13 || d.length > 19 || !luhn(d)) return 'Enter a valid card number.';
      return '';
    },
    expiry: (v) => {
      const d = digits(v);
      if (d.length !== 4) return 'Use the format MM / YY.';
      const mm = +d.slice(0, 2), yy = 2000 + +d.slice(2);
      if (mm < 1 || mm > 12) return 'Month must be 01–12.';
      const now = new Date();
      if (yy < now.getFullYear() || (yy === now.getFullYear() && mm < now.getMonth() + 1))
        return 'This card has expired.';
      return '';
    },
    cvc: (v) => {
      const need = isAmex(digits(f.number.value)) ? 4 : 3;
      return digits(v).length === need ? '' : `Enter the ${need}-digit security code.`;
    },
  };

  const ids = { name: 'card-name', number: 'card-number', expiry: 'card-expiry', cvc: 'card-cvc' };

  function check(key) {
    const msg = validators[key](f[key].value);
    $(ids[key] + '-error').textContent = msg;
    f[key].classList.toggle('invalid', !!msg);
    f[key].setAttribute('aria-invalid', msg ? 'true' : 'false');
    f[key].setAttribute('aria-describedby', ids[key] + '-error');
    return !msg;
  }

  Object.keys(f).forEach((k) => {
    f[k].addEventListener('blur', () => check(k));
    f[k].addEventListener('input', () => { if (f[k].classList.contains('invalid')) check(k); });
  });

  // Billing checkbox
  const same = $('billing-same');
  const billing = $('billing-fields');
  same.addEventListener('change', () => {
    billing.hidden = same.checked;
    if (!same.checked) $('bill-street').focus();
  });

  // Submit
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const results = Object.keys(f).map(check);
    if (results.includes(false)) {
      const first = Object.keys(f).find((k) => f[k].classList.contains('invalid'));
      f[first].focus();
      return;
    }
    const btn = $('pay-btn');
    const label = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = 'Processing…';
    $('status').textContent = '';

    // Placeholder: send to your payment provider (e.g. Stripe Elements / hosted fields).
    // Never send raw card data to your own server.
    await new Promise((r) => setTimeout(r, 1200));

    btn.disabled = false;
    btn.innerHTML = label;
    $('status').textContent = 'Payment successful. Your first bags are on the way!';
  });
})();
