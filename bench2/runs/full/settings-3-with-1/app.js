(function () {
  'use strict';

  // Demo data; replace with API calls.
  var invoices = [
    { id: 'INV-1042', date: '2026-12-03', amount: 29, status: 'Paid' },
    { id: 'INV-1031', date: '2026-11-03', amount: 29, status: 'Paid' },
    { id: 'INV-1019', date: '2026-10-03', amount: 29, status: 'Paid' },
    { id: 'INV-1004', date: '2026-09-03', amount: 29, status: 'Failed' },
    { id: 'INV-0990', date: '2026-08-03', amount: 29, status: 'Paid' }
  ];

  var $ = function (id) { return document.getElementById(id); };
  var fmtDate = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
  var fmtMoney = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

  function el(tag, text, cls) {
    var n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }

  var PREVIEW = 3, showAll = false;
  $('toggle-inv').addEventListener('click', function () { showAll = !showAll; renderInvoices(); });

  function renderInvoices() {
    var body = $('invoices');
    body.textContent = '';
    if (!invoices.length) {
      var tr = el('tr'), td = el('td', 'No invoices yet.');
      td.colSpan = 5;
      tr.appendChild(td);
      body.appendChild(tr);
      return;
    }
    var toggle = $('toggle-inv');
    toggle.hidden = invoices.length <= PREVIEW;
    toggle.textContent = showAll ? 'Show fewer invoices' : 'Show all invoices';
    toggle.setAttribute('aria-expanded', String(showAll));
    (showAll ? invoices : invoices.slice(0, PREVIEW)).forEach(function (inv) {
      var tr = el('tr');
      tr.appendChild(el('td', fmtDate.format(new Date(inv.date))));
      tr.appendChild(el('td', inv.id));
      tr.appendChild(el('td', fmtMoney.format(inv.amount), 'num'));
      tr.appendChild(el('td', inv.status, 'status ' + inv.status.toLowerCase()));
      var act = el('td');
      var b = el('button', 'Download PDF', 'link');
      b.type = 'button';
      b.setAttribute('aria-label', 'Download PDF for invoice ' + inv.id);
      b.addEventListener('click', function () { notify('Downloading ' + inv.id + '.pdf (demo)'); });
      act.appendChild(b);
      tr.appendChild(act);
      body.appendChild(tr);
    });
  }

  function notify(msg, warn) {
    var s = $('status');
    s.textContent = msg;
    s.className = 'banner' + (warn ? ' warn' : '');
    s.hidden = false;
  }

  // Dialog helpers
  function wireClose(dlg) {
    dlg.querySelectorAll('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () { dlg.close(); });
    });
  }
  var pmDlg = $('pm-dialog'), cancelDlg = $('cancel-dialog');
  wireClose(pmDlg); wireClose(cancelDlg);

  // Update payment method
  var pmForm = $('pm-form'), pmErr = $('pm-error');
  $('update-pm').addEventListener('click', function () {
    pmForm.reset();
    pmErr.hidden = true;
    pmDlg.showModal();
  });
  pmForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = pmForm.elements;
    var num = f.number.value.replace(/\s+/g, '');
    var m = /^(\d{2})\s*\/\s*(\d{2}|\d{4})$/.exec(f.exp.value.trim());
    var msg = '';
    if (!f.name.value.trim()) msg = 'Enter the name on the card.';
    else if (!/^\d{13,19}$/.test(num)) msg = 'Enter a valid card number.';
    else if (!m || +m[1] < 1 || +m[1] > 12) msg = 'Enter the expiry as MM/YY.';
    else if (!/^\d{3,4}$/.test(f.cvc.value)) msg = 'Enter the 3 or 4 digit CVC.';
    if (msg) { pmErr.textContent = msg; pmErr.hidden = false; return; }

    var year = m[2].length === 2 ? '20' + m[2] : m[2];
    $('pm-brand').textContent = num[0] === '4' ? 'Visa' : num[0] === '5' ? 'Mastercard' : num[0] === '3' ? 'Amex' : 'Card';
    $('pm-last4').textContent = num.slice(-4);
    $('pm-exp').textContent = m[1] + '/' + year;
    pmDlg.close();
    notify('Payment method updated.');
  });

  // Cancel subscription
  $('cancel-btn').addEventListener('click', function () { cancelDlg.showModal(); });
  $('confirm-cancel').addEventListener('click', function () {
    cancelDlg.close();
    var badge = $('plan-badge');
    badge.textContent = 'Canceling';
    badge.classList.add('canceled');
    $('plan-note').textContent = 'Your plan is canceled and ends on January 3, 2027.';
    $('cancel-text').textContent = 'Your subscription is canceled. You keep Pro access until January 3, 2027.';
    var btn = $('cancel-btn');
    btn.textContent = 'Resume subscription';
    btn.classList.remove('btn-danger');
    btn.onclick = function () { location.reload(); }; // demo: restores initial state
    notify('Subscription canceled. You have access until January 3, 2027.', true);
  });

  renderInvoices();
})();
