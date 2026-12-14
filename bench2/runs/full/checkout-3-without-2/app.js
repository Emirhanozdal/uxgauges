(() => {
  const PRICE_CENTS = 4500;
  const MAX_QTY = 10;
  // Demo codes: type 'percent' or 'flat' (flat is in cents, off the order)
  const PROMOS = {
    SAVE10: { type: 'percent', value: 10, label: '10% off' },
    EARLYBIRD: { type: 'percent', value: 20, label: '20% off' },
    FIVEOFF: { type: 'flat', value: 500, label: '$5.00 off' },
  };

  const $ = (id) => document.getElementById(id);
  const form = $('checkout'), qty = $('qty'), name = $('name'), email = $('email');
  const promo = $('promo'), promoMsg = $('promo-msg');
  let applied = null; // { code, ...promo }

  const fmt = (cents) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

  function getQty() {
    const n = Number(qty.value);
    return Number.isInteger(n) && n >= 1 && n <= MAX_QTY ? n : null;
  }

  function render() {
    const n = getQty() ?? 0;
    const subtotal = n * PRICE_CENTS;
    let discount = 0;
    if (applied) {
      discount = applied.type === 'percent'
        ? Math.round(subtotal * applied.value / 100)
        : Math.min(applied.value, subtotal);
    }
    $('subtotal').textContent = fmt(subtotal);
    $('discount-row').hidden = !discount;
    $('discount').textContent = '−' + fmt(discount);
    $('total').textContent = fmt(subtotal - discount);
  }

  function setError(input, msg) {
    $(input.id + '-error').textContent = msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }

  function validate() {
    const okQty = setError(qty, getQty() ? '' : `Choose between 1 and ${MAX_QTY} tickets.`);
    const okName = setError(name, name.value.trim() ? '' : 'Please enter the attendee name.');
    const okEmail = setError(email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? '' : 'Please enter a valid email address.');
    return [okQty, okName, okEmail].every(Boolean) ||
      (form.querySelector('[aria-invalid="true"]').focus(), false);
  }

  function step(d) {
    const n = Math.min(MAX_QTY, Math.max(1, (getQty() ?? 1) + d));
    qty.value = n;
    setError(qty, '');
    render();
  }

  function setPromoMsg(text, kind) {
    promoMsg.textContent = text;
    promoMsg.className = kind || '';
  }

  function applyPromo() {
    const code = promo.value.trim().toUpperCase();
    if (!code) { applied = null; setPromoMsg('Enter a promo code first.', 'bad'); render(); return; }
    const p = PROMOS[code];
    if (!p) { applied = null; setPromoMsg('Sorry, that code isn’t valid.', 'bad'); }
    else { applied = { code, ...p }; setPromoMsg(`Code ${code} applied: ${p.label}.`, 'ok'); }
    render();
  }

  $('minus').addEventListener('click', () => step(-1));
  $('plus').addEventListener('click', () => step(1));
  qty.addEventListener('input', () => { setError(qty, ''); render(); });
  $('apply').addEventListener('click', applyPromo);
  promo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applyPromo(); } });
  promo.addEventListener('input', () => { if (applied) { applied = null; setPromoMsg(''); render(); } });
  name.addEventListener('input', () => setError(name, ''));
  email.addEventListener('input', () => setError(email, ''));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validate()) return;
    const buy = $('buy');
    buy.disabled = true;
    buy.textContent = 'Processing…';
    // Placeholder for a real payment call.
    setTimeout(() => {
      const c = $('confirmation');
      c.textContent = `Thanks, ${name.value.trim()}! ${getQty()} ticket(s) purchased for ${$('total').textContent}. Confirmation sent to ${email.value.trim()}.`;
      c.hidden = false;
      buy.textContent = 'Purchased ✓';
    }, 700);
  });

  render();
})();
