(function () {
  var form = document.getElementById('contact-form');
  var status = document.getElementById('status');
  document.getElementById('year').textContent = new Date().getFullYear();

  var rules = {
    name: function (v) { return v.trim() ? '' : 'Please enter your name.'; },
    email: function (v) {
      if (!v.trim()) return 'Please enter your email address.';
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter a valid email, like name@example.com.';
    },
    type: function (v) { return v ? '' : 'Please choose a project type.'; },
    budget: function (v) { return v ? '' : 'Please choose a budget range.'; },
    message: function (v) {
      return v.trim().length >= 10 ? '' : 'Please tell us a little more (at least 10 characters).';
    }
  };

  function check(id) {
    var input = form.elements[id];
    var msg = rules[id](input.value);
    var field = input.closest('.field');
    var err = document.getElementById(id + '-error');
    err.textContent = msg;
    field.classList.toggle('invalid', !!msg);
    if (msg) {
      input.setAttribute('aria-invalid', 'true');
      var ids = (input.getAttribute('aria-describedby') || '').split(' ').filter(Boolean);
      if (ids.indexOf(err.id) === -1) ids.push(err.id);
      input.setAttribute('aria-describedby', ids.join(' '));
    } else {
      input.removeAttribute('aria-invalid');
    }
    return !msg;
  }

  Object.keys(rules).forEach(function (id) {
    var input = form.elements[id];
    input.addEventListener('blur', function () { check(id); });
    input.addEventListener('input', function () {
      if (input.getAttribute('aria-invalid')) check(id);
    });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.textContent = '';
    var firstBad = null;
    Object.keys(rules).forEach(function (id) {
      if (!check(id) && !firstBad) firstBad = form.elements[id];
    });
    if (firstBad) { firstBad.focus(); return; }

    // No backend is wired up yet: replace this with a fetch() to your endpoint
    // (or a form service) and show the status based on the response.
    var data = Object.fromEntries(new FormData(form).entries());
    console.log('Contact enquiry', data);

    var first = data.name.trim().split(' ')[0];
    status.textContent = 'Thank you, ' + first + '. We’ve received your message and will reply within two working days.';
    form.reset();
  });
})();
