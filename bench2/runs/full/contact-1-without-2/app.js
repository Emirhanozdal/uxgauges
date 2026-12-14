(function () {
  var form = document.getElementById('contact-form');
  var status = document.getElementById('status');
  document.getElementById('year').textContent = new Date().getFullYear();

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
    document.getElementById(field + '-error').textContent = msg;
    el.classList.toggle('invalid', !!msg);
    if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    return !msg;
  }

  Object.keys(rules).forEach(function (f) {
    var el = form.elements[f];
    el.setAttribute('aria-describedby', f + '-error');
    el.addEventListener('blur', function () { check(f); });
    el.addEventListener('input', function () { if (el.classList.contains('invalid')) check(f); });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.className = 'status';
    status.textContent = '';

    var firstBad = null;
    Object.keys(rules).forEach(function (f) {
      if (!check(f) && !firstBad) firstBad = form.elements[f];
    });
    if (firstBad) { firstBad.focus(); return; }

    var data = {};
    Object.keys(rules).forEach(function (f) { data[f] = form.elements[f].value.trim(); });

    var btn = form.querySelector('button');
    btn.disabled = true;
    status.textContent = 'Sending…';

    // Replace this with a real endpoint (e.g. fetch('/api/contact', {method:'POST', ...})).
    new Promise(function (resolve) { setTimeout(resolve, 600); }).then(function () {
      console.log('Enquiry', data);
      form.reset();
      status.className = 'status ok';
      status.textContent = 'Thank you, ' + data.name.split(' ')[0] + ' — we\'ll be in touch within two working days.';
    }).catch(function () {
      status.className = 'status fail';
      status.textContent = 'Something went wrong. Please try again or call us.';
    }).then(function () { btn.disabled = false; });
  });
})();
