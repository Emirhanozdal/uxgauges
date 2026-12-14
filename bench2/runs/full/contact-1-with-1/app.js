(function () {
  var form = document.getElementById('contact-form');
  var status = document.getElementById('status');

  var rules = {
    name: function (v) { return v.trim() ? '' : 'Please enter your name.'; },
    email: function (v) {
      if (!v.trim()) return 'Please enter your email address.';
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Please enter a valid email, e.g. name@example.com.';
    },
    type: function (v) { return v ? '' : 'Please choose a project type.'; },
    message: function (v) { return v.trim().length >= 10 ? '' : 'Please tell us a little about your project (at least 10 characters).'; }
  };

  function check(id) {
    var field = form.elements[id];
    var msg = rules[id](field.value);
    var err = document.getElementById(id + '-error');
    err.textContent = msg;
    err.hidden = !msg;
    if (msg) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    return !msg;
  }

  Object.keys(rules).forEach(function (id) {
    var f = form.elements[id];
    f.addEventListener('blur', function () { check(id); });
    f.addEventListener('input', function () {
      if (f.getAttribute('aria-invalid')) check(id);
    });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.textContent = '';
    var firstBad = null;
    Object.keys(rules).forEach(function (id) {
      if (!check(id) && !firstBad) firstBad = form.elements[id];
    });
    if (firstBad) {
      firstBad.focus();
      status.textContent = 'Please correct the highlighted fields.';
      return;
    }
    // Replace with a real endpoint, e.g. fetch('/api/contact', { method: 'POST', body: new FormData(form) })
    form.reset();
    status.textContent = 'Thank you — your enquiry has been sent. We’ll reply within two working days.';
  });
})();
