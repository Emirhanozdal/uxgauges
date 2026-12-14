(() => {
  const PRICE_CENTS = 4500;
  const MAX_QTY = 10;
  // Demo codes only. Real validation must happen on the server.
  const PROMOS = {
    SAVE10: { type: 'percent', value: 10 },
    EARLYBIRD: { type: 'percent', value: 20 },
    FIVEOFF: { type: 'flat', value: 500 }, // per order, in cents
  };

  const $ = (id) => document.getElementById(id);
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const fmt = (cents) => money.format(cents / 100);

  let applied = null; // { code, ...promo }

  function getQty() {
    const n = Number($('qty').value);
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
    const qty = getQty() ?? 0;
    const subtotal = qty * PRICE_CENTS;
    const discount = discountFor(subtotal);
    $('subtotal').textContent = fmt(subtotal);
    $('discount-row').hidden = discount === 0;
    $('discount').textContent = '−' + fmt(discount);
    $('total').textContent = fmt(subtotal - discount);
  }

  function setError(field, msg) {
    $(field + '-error').textContent = msg;
    $(field).setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) $(field).setAttribute('aria-describedby', field + '-error');
  }

  function validate() {
    let first = null;
    const check = (field, msg) => {
      setError(field, msg);
      if (msg && !first) first = field;
    };
    check('qty', getQty() ? '' : `Choose between 1 and ${MAX_QTY} tickets.`);
    check('name', $('name').value.trim() ? '' : 'Please enter the attendee name.');
    const email = $('email').value.trim();
    check('email', !email ? 'Please enter an email address.'
      : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : 'Enter a valid email address.');
    if (first) $(first).focus();
    return !first;
  }

  function promoMessage(text, kind) {
    const el = $('promo-msg');
    el.textContent = text;
    el.className = kind || '';
  }

  function applyPromo() {
    const code = $('promo').value.trim().toUpperCase();
    if (!code) {
      applied = null;
      promoMessage('Enter a promo code first.', 'bad');
    } else if (PROMOS[code]) {
      applied = { code, ...PROMOS[code] };
      $('promo').value = code;
      promoMessage(`Code ${code} applied.`, 'ok');
    } else {
      applied = null;
      promoMessage('That code isn’t valid.', 'bad');
    }
    render();
  }

  function stepQty(delta) {
    const n = Math.min(MAX_QTY, Math.max(1, (getQty() ?? 1) + delta));
    $('qty').value = n;
    setError('qty', '');
    render();
  }

  $('price-label').textContent = fmt(PRICE_CENTS);
  $('inc').addEventListener('click', () => stepQty(1));
  $('dec').addEventListener('click', () => stepQty(-1));
  $('qty').addEventListener('input', () => { setError('qty', ''); render(); });
  $('name').addEventListener('input', () => setError('name', ''));
  $('email').addEventListener('input', () => setError('email', ''));
  $('apply').addEventListener('click', applyPromo);
  $('promo').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); applyPromo(); }
  });
  // Editing the code invalidates a previously applied one.
  $('promo').addEventListener('input', () => {
    if (applied && $('promo').value.trim().toUpperCase() !== applied.code) {
      applied = null;
      promoMessage('');
      render();
    }
  });

  $('checkout').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validate()) return;
    const buy = $('buy');
    buy.disabled = true;
    $('status').textContent = 'Processing…';
    // Placeholder: replace with a real payment/order request.
    setTimeout(() => {
      $('status').textContent =
        `Thanks, ${$('name').value.trim()}! ${getQty()} ticket(s) confirmed. Receipt sent to ${$('email').value.trim()}.`;
      buy.disabled = false;
    }, 800);
  });

  render();
})();
