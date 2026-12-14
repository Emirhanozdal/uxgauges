(() => {
  const $ = (id) => document.getElementById(id);
  const form = $('payment-form');
  const number = $('card-number');
  const expiry = $('expiry');
  const cvc = $('cvc');
  const nameEl = $('name');
  const same = $('billing-same');
  const billing = $('billing-fields');
  const payBtn = $('pay-btn');
  const status = $('status');

  const digits = (s) => s.replace(/\D/g, '');

  // Card number: group digits (Amex 4-6-5, others 4-4-4-4)
  const isAmex = (d) => /^3[47]/.test(d);
  number.addEventListener('input', () => {
    const d = digits(number.value).slice(0, isAmex(digits(number.value)) ? 15 : 16);
    const groups = isAmex(d) ? [4, 6, 5] : [4, 4, 4, 4];
    const parts = [];
    let i = 0;
    for (const g of groups) {
      if (i >= d.length) break;
      parts.push(d.slice(i, i + g));
      i += g;
    }
    number.value = parts.join(' ');
    cvc.maxLength = isAmex(d) ? 4 : 3;
  });

  // Expiry: MM / YY
  expiry.addEventListener('input', (e) => {
    let d = digits(expiry.value).slice(0, 4);
    if (d.length === 1 && +d > 1) d = '0' + d;
    const backspacing = e.inputType === 'deleteContentBackward';
    expiry.value = d.length > 2 || (d.length === 2 && !backspacing)
      ? d.slice(0, 2) + ' / ' + d.slice(2)
      : d;
  });

  cvc.addEventListener('input', () => { cvc.value = digits(cvc.value); });

  // Billing toggle
  const billingInputs = billing.querySelectorAll('input');
  function syncBilling() {
    billing.hidden = same.checked;
    billingInputs.forEach((i) => { i.required = !same.checked; });
  }
  same.addEventListener('change', syncBilling);
  syncBilling();

  // Validation
  const luhn = (d) => {
    let sum = 0, alt = false;
    for (let i = d.length - 1; i >= 0; i--) {
      let n = +d[i];
      if (alt) { n *= 2; if (n > 9) n -= 9; }
      sum += n;
      alt = !alt;
    }
    return sum % 10 === 0;
  };

  const rules = {
    'card-number': (v) => {
      const d = digits(v);
      if (!d) return 'Enter your card number.';
      if (d.length < 13 || !luhn(d)) return 'Check your card number.';
    },
    expiry: (v) => {
      const m = v.match(/^(\d{2}) \/ (\d{2})$/);
      if (!m) return 'Use MM / YY.';
      const mo = +m[1], yr = 2000 + +m[2];
      if (mo < 1 || mo > 12) return 'Month must be 01–12.';
      const now = new Date();
      if (yr < now.getFullYear() || (yr === now.getFullYear() && mo < now.getMonth() + 1)) {
        return 'This card has expired.';
      }
    },
    cvc: (v) => {
      const need = isAmex(digits(number.value)) ? 4 : 3;
      if (digits(v).length !== need) return `Enter the ${need}-digit code.`;
    },
    name: (v) => (v.trim().length < 2 ? 'Enter the name on your card.' : undefined),
    'bill-street': (v) => (v.trim() ? undefined : 'Enter a street address.'),
    'bill-city': (v) => (v.trim() ? undefined : 'Enter a city.'),
    'bill-zip': (v) => (v.trim() ? undefined : 'Enter a postal code.'),
  };

  function validate(id) {
    const el = $(id);
    const msg = rules[id](el.value);
    $(id + '-err').textContent = msg || '';
    el.classList.toggle('invalid', !!msg);
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }

  Object.keys(rules).forEach((id) => {
    const el = $(id);
    el.addEventListener('blur', () => { if (el.value || el.classList.contains('invalid')) validate(id); });
    el.addEventListener('input', () => { if (el.classList.contains('invalid')) validate(id); });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = '';
    status.classList.remove('fail');

    const ids = Object.keys(rules).filter((id) => same.checked ? !id.startsWith('bill-') : true);
    const results = ids.map(validate);
    const firstBad = ids[results.indexOf(false)];
    if (firstBad) { $(firstBad).focus(); return; }

    const label = payBtn.textContent;
    payBtn.disabled = true;
    payBtn.textContent = 'Processing…';
    try {
      // Placeholder: send to your payment provider (e.g. Stripe Elements / hosted fields).
      // Never post raw card data to your own server.
      await new Promise((r) => setTimeout(r, 1200));
      status.textContent = 'Payment successful. Welcome to the club!';
      payBtn.textContent = 'Paid ✓';
    } catch (err) {
      status.textContent = 'Payment failed. Please try again.';
      status.classList.add('fail');
      payBtn.disabled = false;
      payBtn.textContent = label;
    }
  });
})();
