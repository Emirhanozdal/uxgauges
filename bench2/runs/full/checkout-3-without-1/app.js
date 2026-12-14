(() => {
  const PRICE_CENTS = 4500;
  const MAX_QTY = 10;
  // Demo codes: percent off, or fixed cents off.
  const PROMOS = {
    SAVE10: { type: 'percent', value: 10 },
    EARLYBIRD: { type: 'percent', value: 20 },
    FIVEOFF: { type: 'fixed', value: 500 },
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
    const d = applied.type === 'percent' ? Math.round(subtotal * applied.value / 100) : applied.value;
    return Math.min(d, subtotal);
  }

  function render() {
    const n = getQty() ?? 0;
    const subtotal = n * PRICE_CENTS;
    const discount = discountFor(subtotal);
    $('subtotal').textContent = money(subtotal);
    $('discount-row').hidden = !discount;
    $('discount').textContent = '−' + money(discount);
    $('total').textContent = money(subtotal - discount);
  }

  function setError(input, msg) {
    $(input.id + '-error').textContent = msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }

  function validate() {
    const okQty = setError(qty, getQty() ? '' : `Choose between 1 and ${MAX_QTY} tickets.`);
    const okName = setError(nameEl, nameEl.value.trim() ? '' : 'Please enter the attendee name.');
    const okEmail = setError(email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? '' : 'Enter a valid email address.');
    return [okQty, okName, okEmail].every(Boolean) || [qty, nameEl, email].find((i) => i.getAttribute('aria-invalid') === 'true').focus();
  }

  function setPromoMsg(text, ok) {
    promoMsg.textContent = text;
    promoMsg.className = ok ? 'ok' : 'bad';
  }

  function applyPromo() {
    const code = promo.value.trim().toUpperCase();
    if (!code) { applied = null; setPromoMsg('Enter a promo code.', false); }
    else if (PROMOS[code]) { applied = { code, ...PROMOS[code] }; setPromoMsg(`Code ${code} applied.`, true); }
    else { applied = null; setPromoMsg('Invalid promo code.', false); }
    render();
  }

  $('inc').addEventListener('click', () => { qty.value = Math.min(MAX_QTY, (getQty() ?? 0) + 1); setError(qty, ''); render(); });
  $('dec').addEventListener('click', () => { qty.value = Math.max(1, (getQty() ?? 2) - 1); setError(qty, ''); render(); });
  qty.addEventListener('input', render);
  $('apply').addEventListener('click', applyPromo);
  promo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applyPromo(); } });
  promo.addEventListener('input', () => {
    if (applied && promo.value.trim().toUpperCase() !== applied.code) {
      applied = null; promoMsg.textContent = ''; render();
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (validate() !== true) return;
    const n = getQty();
    const total = n * PRICE_CENTS - discountFor(n * PRICE_CENTS);
    // Replace with a real payment/API call.
    const conf = $('confirmation');
    conf.textContent = `Thanks, ${nameEl.value.trim()}! ${n} ticket${n > 1 ? 's' : ''} (${money(total)}) — confirmation sent to ${email.value.trim()}.`;
    conf.hidden = false;
    $('buy').disabled = true;
  });

  render();
})();
