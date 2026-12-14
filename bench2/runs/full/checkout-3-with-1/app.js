(() => {
  const PRICE_CENTS = 4500;
  const MAX_QTY = 10;
  // Demo codes: percent off the subtotal
  const PROMOS = { SAVE10: 10, EARLY20: 20 };

  const $ = (id) => document.getElementById(id);
  const form = $('checkout');
  const qty = $('qty');
  const promo = $('promo');
  const promoMsg = $('promo-msg');
  let appliedCode = null;

  const money = (cents) => '$' + (cents / 100).toFixed(2);

  function getQty() {
    const n = Number(qty.value);
    return Number.isInteger(n) && n >= 1 && n <= MAX_QTY ? n : null;
  }

  function render() {
    const n = getQty() ?? 0;
    const subtotal = n * PRICE_CENTS;
    const pct = appliedCode ? PROMOS[appliedCode] : 0;
    const discount = Math.round((subtotal * pct) / 100);
    $('subtotal').textContent = money(subtotal);
    $('discount-row').hidden = !appliedCode;
    if (appliedCode) {
      $('discount-label').textContent = `(${appliedCode}, ${pct}% off)`;
      $('discount').textContent = '−' + money(discount);
    }
    $('total').textContent = money(subtotal - discount);
  }

  function setError(input, msg) {
    const el = $(input.id + '-error');
    el.textContent = msg;
    if (msg) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    return !msg;
  }

  function validateQty() {
    return setError(qty, getQty() ? '' : `Enter a quantity between 1 and ${MAX_QTY}.`);
  }
  function validateName() {
    const el = $('name');
    return setError(el, el.value.trim() ? '' : 'Enter the attendee’s full name.');
  }
  function validateEmail() {
    const el = $('email');
    const v = el.value.trim();
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    return setError(el, !v ? 'Enter an email address.' : ok ? '' : 'Enter a valid email, like name@example.com.');
  }

  function step(delta) {
    const n = Math.min(MAX_QTY, Math.max(1, (getQty() ?? 1) + delta));
    qty.value = n;
    validateQty();
    render();
  }

  function applyPromo() {
    const code = promo.value.trim().toUpperCase();
    promoMsg.className = 'promo-msg';
    if (!code) {
      appliedCode = null;
      promoMsg.textContent = 'Enter a promo code first.';
      promoMsg.classList.add('bad');
    } else if (PROMOS[code]) {
      appliedCode = code;
      promo.value = code;
      promoMsg.textContent = `Code ${code} applied: ${PROMOS[code]}% off.`;
      promoMsg.classList.add('ok');
    } else {
      appliedCode = null;
      promoMsg.textContent = 'That code isn’t valid or has expired.';
      promoMsg.classList.add('bad');
    }
    render();
  }

  $('dec').addEventListener('click', () => step(-1));
  $('inc').addEventListener('click', () => step(1));
  qty.addEventListener('input', () => { validateQty(); render(); });
  $('name').addEventListener('blur', validateName);
  $('email').addEventListener('blur', validateEmail);
  $('apply').addEventListener('click', applyPromo);
  // Enter in the promo field applies the code instead of submitting the order
  promo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); applyPromo(); }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const checks = [validateQty(), validateName(), validateEmail()];
    if (!checks.every(Boolean)) {
      form.querySelector('[aria-invalid="true"]').focus();
      return;
    }
    // Typed but un-applied code: don't silently drop it
    if (promo.value.trim() && promo.value.trim().toUpperCase() !== appliedCode) {
      applyPromo();
      if (!appliedCode) { promo.focus(); return; }
    }
    const buy = $('buy');
    buy.disabled = true;
    const n = getQty();
    const conf = $('confirmation');
    conf.textContent =
      `Thanks, ${$('name').value.trim()}! ${n} ticket${n > 1 ? 's' : ''} purchased for ${$('total').textContent}. ` +
      `A confirmation was sent to ${$('email').value.trim()}.`;
    conf.hidden = false;
    conf.focus();
  });

  render();
})();
