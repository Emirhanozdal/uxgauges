(() => {
  const PRICE_CENTS = 4500;
  const MAX_QTY = 10;
  // Demo codes: percent off. Replace with a server-side check in production.
  const PROMOS = { SAVE10: 10, EARLYBIRD: 20 };

  const $ = (id) => document.getElementById(id);
  const qty = $('qty'), name = $('name'), email = $('email'), promo = $('promo');
  let applied = null; // { code, pct }

  const money = (c) => '$' + (c / 100).toFixed(2);
  const getQty = () => {
    const n = Number(qty.value);
    return Number.isInteger(n) && n >= 1 && n <= MAX_QTY ? n : null;
  };

  function render() {
    const n = getQty() || 0;
    const subtotal = n * PRICE_CENTS;
    const discount = applied ? Math.round(subtotal * applied.pct / 100) : 0;
    $('subtotal').textContent = money(subtotal);
    $('discount-row').hidden = !applied;
    $('discount').textContent = '−' + money(discount);
    $('total').textContent = money(subtotal - discount);
  }

  function setError(input, msg) {
    $(input.id + '-error').textContent = msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }

  const validators = {
    qty: () => setError(qty, getQty() ? '' : `Enter a quantity from 1 to ${MAX_QTY}.`),
    name: () => setError(name, name.value.trim() ? '' : 'Please enter the attendee name.'),
    email: () => setError(email,
      !email.value.trim() ? 'Please enter your email.' :
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? 'Enter a valid email, like name@example.com.' : ''),
  };

  function step(d) {
    const n = Math.min(MAX_QTY, Math.max(1, (getQty() || 1) + d));
    qty.value = n;
    validators.qty();
    render();
  }
  $('inc').addEventListener('click', () => step(1));
  $('dec').addEventListener('click', () => step(-1));
  qty.addEventListener('input', () => { validators.qty(); render(); });
  name.addEventListener('blur', validators.name);
  email.addEventListener('blur', validators.email);

  function applyPromo() {
    const code = promo.value.trim().toUpperCase();
    const msg = $('promo-msg');
    if (!code) {
      msg.className = 'promo-msg bad';
      msg.textContent = 'Enter a promo code first.';
      return;
    }
    if (PROMOS[code]) {
      applied = { code, pct: PROMOS[code] };
      msg.className = 'promo-msg ok';
      msg.textContent = `Code ${code} applied: ${applied.pct}% off.`;
    } else {
      applied = null;
      msg.className = 'promo-msg bad';
      msg.textContent = 'That code isn’t valid. Check it and try again.';
    }
    render();
  }
  $('apply').addEventListener('click', applyPromo);
  promo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); applyPromo(); }
  });
  promo.addEventListener('input', () => {
    if (applied && promo.value.trim().toUpperCase() !== applied.code) {
      applied = null;
      $('promo-msg').className = 'promo-msg';
      $('promo-msg').textContent = '';
      render();
    }
  });

  $('checkout').addEventListener('submit', (e) => {
    e.preventDefault();
    const results = [validators.qty(), validators.name(), validators.email()];
    if (results.includes(false)) {
      const firstBad = [qty, name, email].find((i) => i.getAttribute('aria-invalid') === 'true');
      firstBad.focus();
      return;
    }
    const buy = $('buy');
    buy.disabled = true;
    buy.textContent = 'Processing…';
    // Placeholder for a real payment request.
    setTimeout(() => {
      $('status').textContent =
        `Thanks, ${name.value.trim()}! ${getQty()} ticket(s) booked for ${$('total').textContent}. Confirmation sent to ${email.value.trim()}.`;
      buy.textContent = 'Purchased';
    }, 800);
  });

  render();
})();
