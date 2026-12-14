(function () {
  var form = document.getElementById('contact-form');
  var status = document.getElementById('status');
  document.getElementById('year').textContent = new Date().getFullYear();

  var rules = {
    name: function (v) { return v.trim() ? '' : 'Please enter your name.'; },
    email: function (v) {
      if (!v.trim()) return 'Please enter your email.';
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Please enter a valid email address.';
    },
    type: function (v) { return v ? '' : 'Please choose a project type.'; },
    budget: function (v) { return v ? '' : 'Please choose a budget range.'; },
    message: function (v) { return v.trim().length >= 10 ? '' : 'Please write at least a few words (10+ characters).'; }
  };

  function check(field) {
    var msg = rules[field.name](field.value);
    var err = document.getElementById(field.name + '-error');
    err.textContent = msg;
    if (msg) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', err.id);
    } else {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
    return !msg;
  }

  var fields = Array.prototype.map.call(Object.keys(rules), function (n) { return form.elements[n]; });

  fields.forEach(function (f) {
    f.addEventListener('blur', function () { check(f); });
    f.addEventListener('input', function () { if (f.getAttribute('aria-invalid')) check(f); });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.textContent = '';
    var firstBad = null;
    fields.forEach(function (f) { if (!check(f) && !firstBad) firstBad = f; });
    if (firstBad) { firstBad.focus(); return; }

    // No backend is wired up yet: replace this with a fetch() to your form endpoint.
    var btn = form.querySelector('button');
    btn.disabled = true;
    setTimeout(function () {
      btn.disabled = false;
      form.reset();
      status.textContent = 'Thank you — your message has been sent. We will reply within two working days.';
    }, 600);
  });
})();
