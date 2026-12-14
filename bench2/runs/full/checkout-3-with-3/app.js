(() => {
  const PRICE_CENTS = 4500;
  const MAX_QTY = 10;
  // Demo promo codes (type: percent or flat cents off the subtotal)
  const PROMOS = {
    SAVE10: { type: 'percent', value: 10, label: '10% off' },
    EARLY20: { type: 'percent', value: 20, label: '20% off' },
    FIVEOFF: { type: 'flat', value: 500, label: '$5.00 off' },
  };

  const $ = (id) => document.getElementById(id);
  const form = $('checkout');
  const qty = $('qty'), nameEl = $('name'), email = $('email'), promo = $('promo');
  const promoMsg = $('promo-msg');
  let applied = null; // { code, ...promo }

  const money = (c) => (c / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

  function getQty() {
    const n = Number(qty.value);
    return Number.isInteger(n) && n >= 1 && n <= MAX_QTY ? n : null;
  }

  function discountFor(subtotal) {
    if (!applied) return 0;
    const d = applied.type === 'percent'
      ? Math.round(subtotal * applied.value / 100)
      : applied.value;
    return Math.min(d, subtotal);
  }

  function render() {
    const n = getQty() ?? 0;
    const subtotal = n * PRICE_CENTS;
    const discount = discountFor(subtotal);
    const total = subtotal - discount;
    $('subtotal').textContent = money(subtotal);
    $('discount-row').hidden = !discount;
    $('discount').textContent = '−' + money(discount);
    $('discount-label').textContent = applied ? `(${applied.code})` : '';
    $('total').textContent = money(total);
    $('buy-total').textContent = money(total);
  }

  function setError(input, errId, msg) {
    $(errId).textContent = msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }

  const validators = {
    qty: () => setError(qty, 'qty-error',
      getQty() ? '' : `Choose between 1 and ${MAX_QTY} tickets.`),
    name: () => setError(nameEl, 'name-error',
      nameEl.value.trim() ? '' : 'Enter the attendee’s name.'),
    email: () => setError(email, 'email-error',
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())
        ? '' : 'Enter a valid email address, e.g. name@example.com.'),
  };

  function step(delta) {
    const n = Math.min(MAX_QTY, Math.max(1, (getQty() ?? 1) + delta));
    qty.value = n;
    validators.qty();
    render();
  }
  $('qty-minus').addEventListener('click', () => step(-1));
  $('qty-plus').addEventListener('click', () => step(1));
  qty.addEventListener('input', () => { validators.qty(); render(); });

  nameEl.addEventListener('blur', validators.name);
  email.addEventListener('blur', validators.email);
  nameEl.addEventListener('input', () => nameEl.getAttribute('aria-invalid') === 'true' && validators.name());
  email.addEventListener('input', () => email.getAttribute('aria-invalid') === 'true' && validators.email());

  function applyPromo() {
    const code = promo.value.trim().toUpperCase();
    promoMsg.className = 'promo-msg';
    if (!code) {
      applied = null;
      promoMsg.textContent = 'Enter a promo code first.';
      promoMsg.classList.add('bad');
    } else if (PROMOS[code]) {
      applied = { code, ...PROMOS[code] };
      promo.value = code;
      promoMsg.textContent = `Code ${code} applied: ${applied.label}.`;
      promoMsg.classList.add('ok');
    } else {
      applied = null;
      promoMsg.textContent = `“${code}” isn’t a valid code.`;
      promoMsg.classList.add('bad');
    }
    render();
  }
  $('apply').addEventListener('click', applyPromo);
  // Enter in the promo field applies the code rather than submitting the order
  promo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); applyPromo(); }
  });
  promo.addEventListener('input', () => {
    if (applied && promo.value.trim().toUpperCase() !== applied.code) {
      applied = null;
      promoMsg.textContent = '';
      render();
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    // Apply a typed-but-unapplied code so the user isn't charged the wrong total
    if (promo.value.trim() && !applied) applyPromo();
    const results = [validators.qty(), validators.name(), validators.email()];
    if (results.includes(false)) {
      form.querySelector('[aria-invalid="true"]').focus();
      return;
    }
    const buy = $('buy');
    buy.disabled = true;
    buy.firstChild.textContent = 'Processing… ';
    setTimeout(() => {
      const n = getQty();
      const total = n * PRICE_CENTS - discountFor(n * PRICE_CENTS);
      $('confirm-text').textContent =
        `${n} ticket${n > 1 ? 's' : ''} for ${nameEl.value.trim()} · ${money(total)} paid. ` +
        `A confirmation was sent to ${email.value.trim()}.`;
      form.hidden = true;
      const c = $('confirmation');
      c.hidden = false;
      c.focus();
      buy.disabled = false;
      buy.firstChild.textContent = 'Buy tickets · ';
    }, 800);
  });

  $('again').addEventListener('click', () => {
    form.reset();
    applied = null;
    promoMsg.textContent = '';
    form.querySelectorAll('[aria-invalid]').forEach((i) => i.removeAttribute('aria-invalid'));
    $('confirmation').hidden = true;
    form.hidden = false;
    render();
    qty.focus();
  });

  render();
})();
