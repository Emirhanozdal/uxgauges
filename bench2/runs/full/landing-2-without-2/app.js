(function () {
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
      toggle.setAttribute('aria-expanded', false);
    }
  });

  // Schedule filter
  var rows = document.querySelectorAll('#schedule-body tr');
  var chips = document.querySelectorAll('.chip');
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      chips.forEach(function (c) { c.classList.remove('active'); });
      chip.classList.add('active');
      var day = chip.dataset.day;
      rows.forEach(function (r) { r.hidden = day !== 'all' && r.dataset.day !== day; });
    });
  });

  // Populate class dropdown from schedule
  var select = document.getElementById('class');
  var seen = {};
  rows.forEach(function (r) {
    var c = r.cells;
    var label = c[2].textContent + ' — ' + c[0].textContent + ' ' + c[1].textContent;
    if (!seen[label]) {
      seen[label] = true;
      var o = document.createElement('option');
      o.value = label;
      o.textContent = label;
      select.appendChild(o);
    }
  });

  // Sign-up form (front-end only; connect to your booking/email service)
  var form = document.getElementById('signup');
  var msg = document.getElementById('form-msg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = form.name, email = form.email;
    var okName = name.value.trim().length > 0;
    var okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value);
    name.classList.toggle('invalid', !okName);
    email.classList.toggle('invalid', !okEmail);
    if (!okName || !okEmail) {
      msg.textContent = 'Please enter your name and a valid email.';
      (okName ? email : name).focus();
      return;
    }
    msg.textContent = 'Thanks, ' + name.value.trim().split(' ')[0] + '! Your free class is reserved. Check your email.';
    form.reset();
  });

  // Highlight today in hours + open/closed badge
  var hours = {
    1: [6.5, 20.5], 2: [11.5, 20.5], 3: [6.5, 20.5], 4: [9, 20.5],
    5: [6.5, 18.5], 6: [8.5, 12.5], 0: [9.5, 12]
  };
  var now = new Date();
  var day = now.getDay();
  var li = document.querySelector('#hours li[data-d="' + day + '"]');
  if (li) li.classList.add('today');
  var t = now.getHours() + now.getMinutes() / 60;
  var isOpen = t >= hours[day][0] && t < hours[day][1];
  var badge = document.createElement('span');
  badge.className = 'open-badge ' + (isOpen ? 'open' : 'closed');
  badge.textContent = isOpen ? 'Open now' : 'Closed now';
  document.getElementById('hours').before(badge);

  document.getElementById('year').textContent = now.getFullYear();
})();
