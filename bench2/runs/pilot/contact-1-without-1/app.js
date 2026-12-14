(function () {
  var form = document.getElementById('contact-form');
  var status = document.getElementById('status');
  document.getElementById('year').textContent = new Date().getFullYear();

  // Set to your form backend (e.g. Formspree, Netlify, your own API) to send for real.
  var ENDPOINT = '';

  var rules = {
    name: function (v) { return v.trim() ? '' : 'Please enter your name.'; },
    email: function (v) {
      if (!v.trim()) return 'Please enter your email address.';
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Please enter a valid email address.';
    },
    type: function (v) { return v ? '' : 'Please choose a project type.'; },
    budget: function (v) { return v ? '' : 'Please choose a budget range.'; },
    message: function (v) {
      return v.trim().length >= 20 ? '' : 'Please tell us a little more (at least 20 characters).';
    }
  };

  function check(field) {
    var el = form.elements[field];
    var msg = rules[field](el.value);
    var wrap = el.closest('.field');
    document.getElementById(field + '-error').textContent = msg;
    wrap.classList.toggle('invalid', !!msg);
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) el.setAttribute('aria-describedby', field + '-error');
    else el.removeAttribute('aria-describedby');
    return !msg;
  }

  Object.keys(rules).forEach(function (f) {
    var el = form.elements[f];
    el.addEventListener('blur', function () { check(f); });
    el.addEventListener('input', function () {
      if (el.closest('.field').classList.contains('invalid')) check(f);
    });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.textContent = '';
    status.className = 'status';

    var firstBad = null;
    Object.keys(rules).forEach(function (f) {
      if (!check(f) && !firstBad) firstBad = form.elements[f];
    });
    if (firstBad) { firstBad.focus(); return; }

    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    var data = {};
    Object.keys(rules).forEach(function (f) { data[f] = form.elements[f].value.trim(); });

    var send = ENDPOINT
      ? fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(data)
        }).then(function (r) { if (!r.ok) throw new Error('Request failed'); })
      : new Promise(function (res) { setTimeout(res, 600); }); // demo mode

    send.then(function () {
      form.reset();
      status.textContent = 'Thank you — your enquiry has been sent. We’ll be in touch within two working days.';
      status.classList.add('success');
    }).catch(function () {
      status.textContent = 'Sorry, something went wrong. Please try again or call us.';
      status.classList.add('fail');
    }).then(function () { btn.disabled = false; });
  });
})();
