(function () {
  'use strict';

  // ---------- Table of contents (built from h2s inside article sections) ----------
  var tocList = document.getElementById('toc-list');
  var headings = document.querySelectorAll('article > section:not(.comments) > h2');
  var tocLinks = [];
  headings.forEach(function (h, i) {
    if (!h.id) h.id = 'sec-' + (i + 1) + '-' + h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    var li = document.createElement('li');
    var a = document.createElement('a');
    a.href = '#' + h.id;
    a.textContent = h.textContent;
    li.appendChild(a);
    tocList.appendChild(li);
    tocLinks.push({ a: a, h: h });
  });

  // Highlight current section while scrolling
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          tocLinks.forEach(function (t) {
            var on = t.h === e.target;
            t.a.classList.toggle('active', on);
            if (on) t.a.setAttribute('aria-current', 'location'); else t.a.removeAttribute('aria-current');
          });
        }
      });
    }, { rootMargin: '-80px 0px -70% 0px' });
    headings.forEach(function (h) { io.observe(h); });
  }

  // ---------- Copy buttons on code snippets ----------
  document.querySelectorAll('pre').forEach(function (pre) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-btn';
    btn.textContent = 'Copy';
    btn.addEventListener('click', function () {
      var text = pre.querySelector('code').innerText;
      var done = function (ok) {
        btn.textContent = ok ? 'Copied!' : 'Press Ctrl+C';
        setTimeout(function () { btn.textContent = 'Copy'; }, 1800);
      };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      else done(false);
    });
    pre.appendChild(btn);
  });

  // ---------- Comments ----------
  var KEY = 'comments:cut-build-times-in-half';
  var list = document.getElementById('comment-list');
  var empty = document.getElementById('no-comments');
  var countEl = document.getElementById('comment-count');
  var form = document.getElementById('comment-form');
  var status = document.getElementById('form-status');
  var body = document.getElementById('c-body');
  var charCount = document.getElementById('c-count');

  var seed = [
    { name: 'Marcus T.', body: 'Sharding by timing data made a huge difference for us too. Which tool did you use to collect the historical durations?', date: '2026-11-19T09:14:00' }
  ];

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (Array.isArray(s)) return s;
    } catch (e) { /* ignore */ }
    return seed.slice();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(comments)); } catch (e) { /* ignore */ }
  }
  var comments = load();

  function fmt(iso) {
    return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function render() {
    list.textContent = '';
    comments.forEach(function (c) {
      var li = document.createElement('li');
      var head = document.createElement('div');
      var who = document.createElement('span');
      who.className = 'who';
      who.textContent = c.name;
      var t = document.createElement('time');
      t.dateTime = c.date;
      t.textContent = fmt(c.date);
      head.appendChild(who);
      head.appendChild(t);
      var p = document.createElement('p');
      p.textContent = c.body; // textContent: no HTML injection
      li.appendChild(head);
      li.appendChild(p);
      list.appendChild(li);
    });
    countEl.textContent = '(' + comments.length + ')';
    empty.hidden = comments.length > 0;
  }

  body.addEventListener('input', function () { charCount.textContent = body.value.length; });

  function setError(id, msg) {
    var input = document.getElementById(id);
    var err = document.getElementById(id + '-err');
    err.textContent = msg;
    if (msg) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', id + '-err'); }
    else { input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); }
    return !msg;
  }

  function validate() {
    var name = document.getElementById('c-name');
    var email = document.getElementById('c-email');
    var results = [
      setError('c-name', name.value.trim() ? '' : 'Please enter your name.'),
      setError('c-email', !email.value.trim() ? 'Please enter your email.' :
        (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? '' : 'Please enter a valid email address.')),
      setError('c-body', body.value.trim().length >= 3 ? '' : 'Please write a comment (at least 3 characters).')
    ];
    if (results.every(Boolean)) return true;
    var firstBad = form.querySelector('[aria-invalid="true"]');
    if (firstBad) firstBad.focus();
    return false;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.textContent = '';
    if (!validate()) return;
    comments.push({
      name: document.getElementById('c-name').value.trim(),
      body: body.value.trim(),
      date: new Date().toISOString()
    });
    save();
    render();
    form.reset();
    charCount.textContent = '0';
    status.textContent = 'Thanks! Your comment has been posted.';
  });

  ['c-name', 'c-email', 'c-body'].forEach(function (id) {
    document.getElementById(id).addEventListener('input', function () {
      if (this.getAttribute('aria-invalid')) setError(id, '');
    });
  });

  render();
})();
