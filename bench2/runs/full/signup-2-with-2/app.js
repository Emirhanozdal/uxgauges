(function () {
  var form = document.getElementById('signup');
  var success = document.getElementById('success');
  var pw = document.getElementById('password');
  var toggle = document.getElementById('toggle-password');

  var validators = {
    name: function (v) {
      return v.trim().length >= 2 ? '' : 'Please enter your full name.';
    },
    email: function (v) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter a valid email address, like name@example.com.';
    },
    phone: function (v) {
      var digits = v.replace(/\D/g, '');
      var ok = /^[+\d\s().-]+$/.test(v) && digits.length >= 7 && digits.length <= 15;
      return ok ? '' : 'Enter a valid phone number (7–15 digits).';
    },
    password: function (v) {
      return v.length >= 8 ? '' : 'Password must be at least 8 characters.';
    }
  };

  function setError(id, msg) {
    var input = document.getElementById(id);
    document.getElementById(id + '-error').textContent = msg;
    if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }

  function checkField(id) {
    var msg = validators[id](document.getElementById(id).value);
    setError(id, msg);
    return !msg;
  }

  function checkTrack() {
    var chosen = form.querySelector('input[name="track"]:checked');
    document.getElementById('track-error').textContent = chosen ? '' : 'Please choose a track.';
    return !!chosen;
  }

  Object.keys(validators).forEach(function (id) {
    var el = document.getElementById(id);
    el.addEventListener('blur', function () { if (el.value) checkField(id); });
    el.addEventListener('input', function () {
      if (el.getAttribute('aria-invalid') === 'true') checkField(id);
    });
  });

  form.querySelectorAll('input[name="track"]').forEach(function (r) {
    r.addEventListener('change', checkTrack);
  });

  toggle.addEventListener('click', function () {
    var show = pw.type === 'password';
    pw.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var order = ['name', 'email', 'phone'];
    var firstBad = null;

    order.forEach(function (id) {
      if (!checkField(id) && !firstBad) firstBad = document.getElementById(id);
    });
    if (!checkTrack() && !firstBad) firstBad = form.querySelector('input[name="track"]');
    if (!checkField('password') && !firstBad) firstBad = pw;

    if (firstBad) { firstBad.focus(); return; }

    // No backend yet: replace this with a fetch() POST to your registration endpoint.
    var track = form.querySelector('input[name="track"]:checked').value;
    document.getElementById('success-name').textContent = form.name.value.trim().split(/\s+/)[0];
    document.getElementById('success-track').textContent = track.charAt(0).toUpperCase() + track.slice(1);
    document.getElementById('success-email').textContent = form.email.value.trim();
    form.hidden = true;
    success.hidden = false;
    success.focus();
  });
})();
