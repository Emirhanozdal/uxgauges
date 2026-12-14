(function () {
  // Footer year
  document.getElementById('year').textContent = new Date().getFullYear();

  // Mobile nav
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('nav');
  toggle.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  });
  nav.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') {
      nav.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    }
  });

  // Schedule filter
  var tabs = document.querySelectorAll('.tab');
  var rows = document.querySelectorAll('.schedule tbody tr');
  var empty = document.getElementById('empty');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      var day = tab.dataset.day;
      tabs.forEach(function (t) {
        var on = t === tab;
        t.classList.toggle('active', on);
        t.setAttribute('aria-pressed', on);
      });
      var shown = 0;
      rows.forEach(function (r) {
        var show = day === 'all' || r.dataset.day === day;
        r.hidden = !show;
        if (show) shown++;
      });
      empty.hidden = shown > 0;
    });
  });

  // Populate class dropdown from the schedule (unique class names)
  var select = document.getElementById('class');
  var seen = {};
  rows.forEach(function (r) {
    var name = r.cells[2].textContent;
    if (!seen[name]) {
      seen[name] = true;
      var opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      select.appendChild(opt);
    }
  });

  // Highlight today in opening hours
  var today = document.querySelector('.hours tr[data-hours="' + new Date().getDay() + '"]');
  if (today) today.classList.add('today');

  // Sign-up form (front-end only; connect to your booking system / backend)
  var form = document.getElementById('signup');
  var msg = document.getElementById('form-msg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var nameInput = document.getElementById('name');
    var fields = [nameInput, document.getElementById('email'), select];
    var ok = true;
    fields.forEach(function (f) {
      var valid = f.value.trim() !== '' && (f.type !== 'email' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value));
      f.classList.toggle('invalid', !valid);
      if (!valid) ok = false;
    });
    msg.className = 'form-msg ' + (ok ? 'ok' : 'error');
    if (!ok) {
      msg.textContent = 'Please fill in all fields with a valid email.';
      return;
    }
    // TODO: send to your backend, e.g. fetch('/api/free-class', {method:'POST', body: new FormData(form)})
    msg.textContent = 'Thanks, ' + nameInput.value.trim() + '! Check your inbox — we\'ll confirm your free class shortly.';
    form.reset();
  });
})();
