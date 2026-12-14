(function () {
  'use strict';

  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  // Display order starts on Monday
  var ORDER = [1, 2, 3, 4, 5, 6, 0];

  var CLASSES = {
    1: [
      ['07:00', 'Morning Vinyasa', 'Maya Robinson', 'All levels', 60],
      ['12:15', 'Lunchtime Mobility', 'Daniel Okafor', 'All levels', 45],
      ['18:30', 'Yin Yoga', 'Lena Castillo', 'All levels', 75]
    ],
    2: [
      ['07:00', 'Power Flow', 'Daniel Okafor', 'Intermediate', 60],
      ['17:45', 'Yoga for Beginners', 'Maya Robinson', 'Beginner', 60],
      ['19:15', 'Restorative', 'Lena Castillo', 'All levels', 60]
    ],
    3: [
      ['07:00', 'Morning Vinyasa', 'Maya Robinson', 'All levels', 60],
      ['12:15', 'Lunchtime Mobility', 'Daniel Okafor', 'All levels', 45],
      ['18:30', 'Power Flow', 'Daniel Okafor', 'Intermediate', 60]
    ],
    4: [
      ['07:00', 'Power Flow', 'Daniel Okafor', 'Intermediate', 60],
      ['17:45', 'Yoga for Beginners', 'Maya Robinson', 'Beginner', 60],
      ['19:15', 'Yin Yoga', 'Lena Castillo', 'All levels', 75]
    ],
    5: [
      ['07:00', 'Morning Vinyasa', 'Maya Robinson', 'All levels', 60],
      ['17:30', 'Friday Unwind', 'Lena Castillo', 'All levels', 60]
    ],
    6: [
      ['09:00', 'Weekend Vinyasa', 'Maya Robinson', 'All levels', 75],
      ['10:30', 'Yoga for Beginners', 'Maya Robinson', 'Beginner', 60],
      ['16:00', 'Restorative', 'Lena Castillo', 'All levels', 60]
    ],
    0: [
      ['09:30', 'Slow Flow', 'Lena Castillo', 'All levels', 60],
      ['11:00', 'Power Flow', 'Daniel Okafor', 'Intermediate', 60]
    ]
  };

  // [open, close] in 24h "HH:MM"; null = closed. Opens 30 min before first class.
  var HOURS = {
    1: ['06:30', '20:30'], 2: ['06:30', '20:30'], 3: ['06:30', '20:30'],
    4: ['06:30', '20:30'], 5: ['06:30', '19:00'], 6: ['08:30', '17:30'],
    0: ['09:00', '13:00']
  };

  function fmt(t) {
    var p = t.split(':'), h = +p[0], m = p[1];
    var suffix = h >= 12 ? 'pm' : 'am';
    return ((h + 11) % 12 + 1) + ':' + m + ' ' + suffix;
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /* ---------- Schedule ---------- */
  var tabsEl = document.getElementById('day-tabs');
  var panel = document.getElementById('schedule-panel');
  var selectedDay = new Date().getDay();

  function renderPanel(day) {
    panel.textContent = '';
    panel.setAttribute('aria-labelledby', 'tab-' + day);
    var list = CLASSES[day] || [];
    if (!list.length) { panel.appendChild(el('p', 'empty', 'No classes today.')); return; }
    list.forEach(function (c) {
      var row = el('div', 'class-row');
      row.appendChild(el('div', 'class-time', fmt(c[0])));
      var info = el('div');
      info.appendChild(el('div', 'class-name', c[1]));
      info.appendChild(el('div', 'class-meta', 'with ' + c[2] + ' · ' + c[4] + ' min'));
      row.appendChild(info);
      row.appendChild(el('span', 'level', c[3]));
      panel.appendChild(row);
    });
  }

  function selectDay(day, focus) {
    selectedDay = day;
    Array.prototype.forEach.call(tabsEl.children, function (b) {
      var on = +b.dataset.day === day;
      b.setAttribute('aria-selected', on);
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    renderPanel(day);
  }

  ORDER.forEach(function (d) {
    var b = el('button', 'tab', DAYS[d]);
    b.type = 'button';
    b.id = 'tab-' + d;
    b.dataset.day = d;
    b.setAttribute('role', 'tab');
    b.addEventListener('click', function () { selectDay(d); });
    tabsEl.appendChild(b);
  });
  tabsEl.addEventListener('keydown', function (e) {
    var i = ORDER.indexOf(selectedDay), n = ORDER.length;
    if (e.key === 'ArrowRight') i = (i + 1) % n;
    else if (e.key === 'ArrowLeft') i = (i - 1 + n) % n;
    else if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = n - 1;
    else return;
    e.preventDefault();
    selectDay(ORDER[i], true);
  });
  selectDay(selectedDay);

  /* ---------- Opening hours ---------- */
  var hoursBody = document.getElementById('hours-body');
  var today = new Date().getDay();
  ORDER.forEach(function (d) {
    var tr = el('tr', d === today ? 'today' : '');
    tr.appendChild(el('th', '', DAYS[d])).scope = 'row';
    var h = HOURS[d];
    tr.appendChild(el('td', '', h ? fmt(h[0]) + ' – ' + fmt(h[1]) : 'Closed'));
    hoursBody.appendChild(tr);
  });

  (function openStatus() {
    var now = new Date();
    var mins = now.getHours() * 60 + now.getMinutes();
    var h = HOURS[now.getDay()];
    function toMin(t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; }
    var status = document.getElementById('open-status');
    if (h && mins >= toMin(h[0]) && mins < toMin(h[1])) {
      status.className = 'open-status is-open';
      status.textContent = 'Open now · closes at ' + fmt(h[1]);
    } else {
      status.className = 'open-status is-closed';
      status.textContent = 'Closed right now';
    }
  })();

  /* ---------- Sign-up dialog ---------- */
  var dialog = document.getElementById('signup-dialog');
  var form = document.getElementById('signup-form');
  var success = document.getElementById('signup-success');
  var select = document.getElementById('class-choice');
  var opener = document.getElementById('open-signup');

  select.appendChild(new Option('Select a class…', ''));
  ORDER.forEach(function (d) {
    (CLASSES[d] || []).forEach(function (c) {
      var label = DAYS[d] + ' ' + fmt(c[0]) + ' – ' + c[1];
      select.appendChild(new Option(label, label));
    });
  });

  function openDialog() {
    form.hidden = false;
    success.hidden = true;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    document.getElementById('name').focus();
  }
  function closeDialog() {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }
  opener.addEventListener('click', openDialog);
  document.getElementById('cancel-signup').addEventListener('click', closeDialog);
  document.getElementById('close-success').addEventListener('click', closeDialog);
  dialog.addEventListener('click', function (e) { if (e.target === dialog) closeDialog(); });

  function check(id, valid) {
    var input = document.getElementById(id);
    var err = document.getElementById(id.replace('class-choice', 'class') + '-error');
    input.setAttribute('aria-invalid', !valid);
    if (!valid) input.setAttribute('aria-describedby', err.id);
    else input.removeAttribute('aria-describedby');
    err.hidden = valid;
    return valid;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = form.elements.name.value.trim();
    var email = form.elements.email.value.trim();
    var cls = form.elements['class'].value;
    var results = [
      check('name', name.length > 1),
      check('email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)),
      check('class-choice', !!cls)
    ];
    if (results.indexOf(false) !== -1) {
      form.querySelector('[aria-invalid="true"]').focus();
      return;
    }
    // TODO: send { name, email, cls } to your booking backend here.
    document.getElementById('success-message').textContent =
      'Thanks, ' + name.split(' ')[0] + '! We\'ve reserved ' + cls + '. A confirmation is on its way to ' + email + '.';
    form.hidden = true;
    success.hidden = false;
    form.reset();
    document.getElementById('close-success').focus();
  });

  document.getElementById('year').textContent = new Date().getFullYear();
})();
