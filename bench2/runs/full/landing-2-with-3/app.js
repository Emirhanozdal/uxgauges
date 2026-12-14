(function () {
  'use strict';

  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Placeholder data: edit freely. Days are keyed by index (0 = Sunday).
  var SCHEDULE = {
    1: [
      ['07:00', 'Morning Vinyasa', 'Maya Reyes', 'All levels'],
      ['12:15', 'Lunchtime Express', 'Priya Nair', 'All levels'],
      ['18:30', 'Gentle Hatha', 'Daniel Okafor', 'Beginner']
    ],
    2: [
      ['07:00', 'Power Flow', 'Priya Nair', 'Intermediate'],
      ['17:30', 'Hatha Basics', 'Daniel Okafor', 'Beginner'],
      ['19:00', 'Yin & Restore', 'Maya Reyes', 'All levels']
    ],
    3: [
      ['07:00', 'Morning Vinyasa', 'Maya Reyes', 'All levels'],
      ['12:15', 'Lunchtime Express', 'Daniel Okafor', 'All levels'],
      ['18:30', 'Ashtanga Led Primary', 'Priya Nair', 'Intermediate']
    ],
    4: [
      ['07:00', 'Gentle Hatha', 'Daniel Okafor', 'Beginner'],
      ['17:30', 'Vinyasa Flow', 'Maya Reyes', 'All levels'],
      ['19:00', 'Yin & Restore', 'Maya Reyes', 'All levels']
    ],
    5: [
      ['07:00', 'Power Flow', 'Priya Nair', 'Intermediate'],
      ['12:15', 'Lunchtime Express', 'Priya Nair', 'All levels'],
      ['17:30', 'Friday Unwind', 'Daniel Okafor', 'All levels']
    ],
    6: [
      ['09:00', 'Weekend Vinyasa', 'Maya Reyes', 'All levels'],
      ['10:30', 'Hatha Basics', 'Daniel Okafor', 'Beginner'],
      ['16:00', 'Yin & Restore', 'Maya Reyes', 'All levels']
    ],
    0: [
      ['09:30', 'Sunday Flow', 'Priya Nair', 'All levels'],
      ['11:00', 'Gentle Hatha', 'Daniel Okafor', 'Beginner']
    ]
  };

  // Opening hours: [open, close] in 24h "HH:MM", or null when closed.
  var HOURS = {
    0: ['09:00', '13:00'],
    1: ['06:30', '20:30'],
    2: ['06:30', '20:30'],
    3: ['06:30', '20:30'],
    4: ['06:30', '20:30'],
    5: ['06:30', '19:00'],
    6: ['08:30', '17:30']
  };

  // Display order starting Monday
  var ORDER = [1, 2, 3, 4, 5, 6, 0];

  var now = new Date();
  var today = now.getDay();

  function to12h(t) {
    var parts = t.split(':');
    var h = parseInt(parts[0], 10);
    var suffix = h >= 12 ? 'pm' : 'am';
    h = h % 12 || 12;
    return h + (parts[1] === '00' ? '' : ':' + parts[1]) + suffix;
  }

  function mins(t) {
    var p = t.split(':');
    return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /* ---------- Schedule tabs ---------- */
  var tabsWrap = document.getElementById('day-tabs');
  var panel = document.getElementById('schedule-panel');
  var tabs = [];

  function renderDay(d) {
    panel.textContent = '';
    panel.setAttribute('aria-label', DAYS[d] + ' classes');
    var list = SCHEDULE[d] || [];
    if (!list.length) {
      panel.appendChild(el('p', 'empty', 'No classes this day.'));
      return;
    }
    list.forEach(function (c) {
      var row = el('div', 'class-row');
      row.appendChild(el('span', 'class-time', to12h(c[0])));
      var info = el('div');
      info.appendChild(el('div', 'class-name', c[1]));
      info.appendChild(el('div', 'class-meta', 'with ' + c[2]));
      row.appendChild(info);
      row.appendChild(el('span', 'level', c[3]));
      panel.appendChild(row);
    });
  }

  function selectTab(d, focus) {
    tabs.forEach(function (t) {
      var on = Number(t.dataset.day) === d;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    renderDay(d);
  }

  ORDER.forEach(function (d) {
    var b = el('button', 'tab', SHORT[d]);
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.dataset.day = d;
    b.addEventListener('click', function () { selectTab(d); });
    b.addEventListener('keydown', function (e) {
      var i = ORDER.indexOf(d);
      if (e.key === 'ArrowRight') { e.preventDefault(); selectTab(ORDER[(i + 1) % 7], true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); selectTab(ORDER[(i + 6) % 7], true); }
    });
    tabsWrap.appendChild(b);
    tabs.push(b);
  });
  selectTab(today);

  /* ---------- Sign-up class dropdown ---------- */
  var pick = document.getElementById('class-pick');
  pick.appendChild(new Option('Not sure yet, help me choose', ''));
  ORDER.forEach(function (d) {
    (SCHEDULE[d] || []).forEach(function (c) {
      var label = DAYS[d] + ' ' + to12h(c[0]) + ' · ' + c[1];
      pick.appendChild(new Option(label, label));
    });
  });

  /* ---------- Opening hours ---------- */
  var body = document.getElementById('hours-body');
  ORDER.forEach(function (d) {
    var tr = el('tr', d === today ? 'today' : '');
    tr.appendChild(el('th', '', DAYS[d]));
    tr.lastChild.scope = 'row';
    var h = HOURS[d];
    tr.appendChild(el('td', '', h ? to12h(h[0]) + ' – ' + to12h(h[1]) : 'Closed'));
    body.appendChild(tr);
  });

  var status = document.getElementById('open-status');
  var h = HOURS[today];
  var cur = now.getHours() * 60 + now.getMinutes();
  if (h && cur >= mins(h[0]) && cur < mins(h[1])) {
    status.textContent = 'Open now · closes at ' + to12h(h[1]);
    status.className = 'open-status open';
  } else {
    status.textContent = 'Closed right now';
    status.className = 'open-status closed';
  }

  /* ---------- Sign-up form ---------- */
  var form = document.getElementById('signup-form');
  var success = document.getElementById('signup-success');

  function setError(input, msgId, bad) {
    input.setAttribute('aria-invalid', bad ? 'true' : 'false');
    if (bad) input.setAttribute('aria-describedby', msgId);
    else input.removeAttribute('aria-describedby');
    document.getElementById(msgId).hidden = !bad;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = form.elements.name;
    var email = form.elements.email;
    var badName = name.value.trim() === '';
    var badEmail = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
    setError(name, 'name-error', badName);
    setError(email, 'email-error', badEmail);
    success.hidden = true;
    if (badName) { name.focus(); return; }
    if (badEmail) { email.focus(); return; }

    // Demo only: wire this up to your booking system or backend here.
    var first = name.value.trim().split(/\s+/)[0];
    success.textContent = 'Thanks, ' + first + '! Your free class is reserved. Check your inbox for confirmation.';
    success.hidden = false;
    form.reset();
  });

  document.getElementById('year').textContent = now.getFullYear();
})();
