(() => {
  const $ = (id) => document.getElementById(id);
  const form = $('payment-form');
  const number = $('card-number');
  const expiry = $('expiry');
  const cvc = $('cvc');
  const nameEl = $('card-name');
  const same = $('billing-same');
  const billing = $('billing-fields');
  const payBtn = $('pay-btn');
  const status = $('status');

  const AMOUNT = 32.0; // would come from the cart/server in a real shop
  $('pay-amount').textContent = new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD'
  }).format(AMOUNT);

  const digits = (s) => s.replace(/\D/g, '');

  const luhn = (n) => {
    let sum = 0, alt = false;
    for (let i = n.length - 1; i >= 0; i--) {
      let d = +n[i];
      if (alt) { d *= 2; if (d > 9) d -= 9; }
      sum += d; alt = !alt;
    }
    return sum % 10 === 0;
  };

  // Formatting
  number.addEventListener('input', () => {
    const d = digits(number.value).slice(0, 19);
    number.value = d.replace(/(.{4})/g, '$1 ').trim();
  });
  expiry.addEventListener('input', (e) => {
    let d = digits(expiry.value).slice(0, 4);
    if (d.length === 1 && +d > 1) d = '0' + d;
    const deleting = e.inputType && e.inputType.startsWith('delete');
    expiry.value = d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}`
      : d.length === 2 && !deleting ? `${d} / ` : d;
  });
  cvc.addEventListener('input', () => { cvc.value = digits(cvc.value).slice(0, 4); });

  // Validation
  const setError = (input, msg) => {
    const err = $(input.id + '-error');
    err.textContent = msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  };

  const validators = {
    'card-number': () => {
      const d = digits(number.value);
      if (!d) return 'Enter your card number.';
      if (d.length < 13 || d.length > 19 || !luhn(d)) return 'Check your card number — it doesn’t look valid.';
      return '';
    },
    expiry: () => {
      const d = digits(expiry.value);
      if (!d) return 'Enter the expiry date.';
      if (d.length < 4) return 'Use the format MM / YY.';
      const m = +d.slice(0, 2), y = 2000 + +d.slice(2);
      if (m < 1 || m > 12) return 'Month must be between 01 and 12.';
      const now = new Date();
      if (y < now.getFullYear() || (y === now.getFullYear() && m < now.getMonth() + 1)) return 'This card has expired.';
      return '';
    },
    cvc: () => {
      const d = cvc.value;
      if (!d) return 'Enter the security code.';
      if (d.length < 3) return 'CVC is 3 or 4 digits.';
      return '';
    },
    'card-name': () => (nameEl.value.trim() ? '' : 'Enter the name as shown on the card.')
  };
  const fields = { 'card-number': number, expiry, cvc, 'card-name': nameEl };

  const billingFields = ['billing-street', 'billing-city', 'billing-zip'].map($);
  const billingMsgs = {
    'billing-street': 'Enter the billing street address.',
    'billing-city': 'Enter the billing city.',
    'billing-zip': 'Enter the billing postal code.'
  };

  Object.entries(fields).forEach(([key, el]) => {
    el.addEventListener('blur', () => { if (el.value) setError(el, validators[key]()); });
    el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') setError(el, validators[key]()); });
  });

  same.addEventListener('change', () => {
    billing.hidden = same.checked;
    if (same.checked) billingFields.forEach((f) => setError(f, ''));
    else billingFields[0].focus();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let firstInvalid = null;
    Object.entries(fields).forEach(([key, el]) => {
      const msg = validators[key]();
      setError(el, msg);
      if (msg && !firstInvalid) firstInvalid = el;
    });
    if (!same.checked) {
      billingFields.forEach((f) => {
        const msg = f.value.trim() ? '' : billingMsgs[f.id];
        setError(f, msg);
        if (msg && !firstInvalid) firstInvalid = f;
      });
    }
    if (firstInvalid) { firstInvalid.focus(); return; }

    // Demo only: real card data must go through a PCI-compliant provider
    // (e.g. hosted fields / tokenization), never be handled by your own server.
    payBtn.disabled = true;
    const label = payBtn.innerHTML;
    payBtn.textContent = 'Processing…';
    status.textContent = '';
    setTimeout(() => {
      payBtn.innerHTML = label;
      status.textContent = 'Payment successful. Your first bag is on its way!';
      form.querySelectorAll('input').forEach((i) => (i.disabled = true));
    }, 1200);
  });
})();
