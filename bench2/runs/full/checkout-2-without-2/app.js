(() => {
  'use strict';

  // Amount in cents: $32.00 subscription + $2.56 tax, free shipping.
  const AMOUNT_CENTS = 3456;
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

  const $ = (id) => document.getElementById(id);
  const form = $('payment-form');
  const number = $('card-number');
  const expiry = $('card-expiry');
  const cvc = $('card-cvc');
  const nameEl = $('card-name');
  const same = $('billing-same');
  const billing = $('billing-fields');
  const payBtn = $('pay-button');
  const status = $('status');
  const brandEl = $('card-brand');

  $('pay-amount').textContent = money.format(AMOUNT_CENTS / 100);

  const digits = (s) => s.replace(/\D/g, '');

  function detectBrand(n) {
    if (/^4/.test(n)) return { name: 'VISA', cvc: 3, lengths: [13, 16, 19], gaps: [4, 8, 12, 16] };
    if (/^(5[1-5]|2(2[2-9]|[3-6]|7[01]|720))/.test(n)) return { name: 'MASTERCARD', cvc: 3, lengths: [16], gaps: [4, 8, 12] };
    if (/^3[47]/.test(n)) return { name: 'AMEX', cvc: 4, lengths: [15], gaps: [4, 10] };
    if (/^(6011|65|64[4-9])/.test(n)) return { name: 'DISCOVER', cvc: 3, lengths: [16, 19], gaps: [4, 8, 12, 16] };
    return { name: '', cvc: 3, lengths: [12, 13, 14, 15, 16, 17, 18, 19], gaps: [4, 8, 12, 16] };
  }

  function luhn(n) {
    let sum = 0, alt = false;
    for (let i = n.length - 1; i >= 0; i--) {
      let d = +n[i];
      if (alt) { d *= 2; if (d > 9) d -= 9; }
      sum += d; alt = !alt;
    }
    return sum % 10 === 0;
  }

  function setError(input, msg) {
    const field = input.closest('.field');
    field.classList.toggle('invalid', !!msg);
    field.querySelector('.error').textContent = msg || '';
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }

  // ---- Validators (return error string or '') ----
  const checks = {
    number() {
      const n = digits(number.value);
      const b = detectBrand(n);
      if (!n) return 'Enter your card number.';
      if (!b.lengths.includes(n.length) || !luhn(n)) return 'That card number doesn’t look right.';
      return '';
    },
    expiry() {
      const v = digits(expiry.value);
      if (v.length < 4) return 'Enter expiry as MM / YY.';
      const mm = +v.slice(0, 2), yy = +v.slice(2, 4);
      if (mm < 1 || mm > 12) return 'Month must be 01–12.';
      const now = new Date();
      const curYY = now.getFullYear() % 100, curMM = now.getMonth() + 1;
      if (yy < curYY || (yy === curYY && mm < curMM)) return 'This card has expired.';
      if (yy > curYY + 20) return 'Check the expiry year.';
      return '';
    },
    cvc() {
      const need = detectBrand(digits(number.value)).cvc;
      const v = digits(cvc.value);
      if (!v) return 'Enter the security code.';
      if (v.length !== need) return `CVC is ${need} digits.`;
      return '';
    },
    name() {
      return nameEl.value.trim().length < 2 ? 'Enter the name on your card.' : '';
    },
  };

  // ---- Input formatting ----
  number.addEventListener('input', () => {
    const n = digits(number.value).slice(0, 19);
    const b = detectBrand(n);
    let out = '';
    for (let i = 0; i < n.length; i++) {
      if (b.gaps.includes(i)) out += ' ';
      out += n[i];
    }
    number.value = out;
    brandEl.textContent = b.name;
    cvc.maxLength = b.cvc;
    cvc.placeholder = b.cvc === 4 ? '1234' : '123';
    if (number.closest('.field').classList.contains('invalid')) setError(number, checks.number());
  });

  expiry.addEventListener('input', (e) => {
    let v = digits(expiry.value).slice(0, 4);
    // Typing "4" → "04 / "; avoids invalid months like 5x → keeps first digit prefixed.
    if (v.length === 1 && +v > 1 && e.inputType !== 'deleteContentBackward') v = '0' + v;
    expiry.value = v.length > 2 || (v.length === 2 && e.inputType !== 'deleteContentBackward')
      ? v.slice(0, 2) + ' / ' + v.slice(2)
      : v;
    if (expiry.closest('.field').classList.contains('invalid')) setError(expiry, checks.expiry());
  });

  cvc.addEventListener('input', () => { cvc.value = digits(cvc.value); });

  // Validate on blur, once the user has left the field.
  [['number', number], ['expiry', expiry], ['cvc', cvc], ['name', nameEl]].forEach(([k, el]) => {
    el.addEventListener('blur', () => { if (el.value) setError(el, checks[k]()); });
  });

  // ---- Billing address toggle ----
  const billingInputs = [...billing.querySelectorAll('input')];
  same.addEventListener('change', () => {
    billing.hidden = same.checked;
    billingInputs.forEach((i) => { i.required = !same.checked; });
    if (!same.checked) billingInputs[0].focus();
  });

  // ---- Submit ----
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = '';
    status.className = 'status';

    const results = [
      setError(number, checks.number()),
      setError(expiry, checks.expiry()),
      setError(cvc, checks.cvc()),
      setError(nameEl, checks.name()),
    ];
    if (!same.checked) {
      billingInputs.forEach((i) => results.push(setError(i, i.value.trim() ? '' : 'Required.')));
    }
    if (results.includes(false)) {
      form.querySelector('.invalid input').focus();
      return;
    }

    payBtn.disabled = true;
    payBtn.classList.add('loading');
    try {
      // Placeholder: send card details to your payment provider's hosted fields /
      // tokenization SDK (Stripe, Adyen, …) here — never to your own server in raw form.
      await new Promise((r) => setTimeout(r, 1200));
      status.textContent = 'Payment successful — your first box is on its way!';
      status.classList.add('success');
      payBtn.querySelector('.label').textContent = 'Paid ✓';
    } catch (err) {
      status.textContent = 'Something went wrong. Your card was not charged — please try again.';
      payBtn.disabled = false;
    } finally {
      payBtn.classList.remove('loading');
    }
  });
})();
