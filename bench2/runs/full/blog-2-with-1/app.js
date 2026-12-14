(function () {
  'use strict';

  /* ---------- Table of contents ---------- */
  var sections = Array.prototype.slice.call(document.querySelectorAll('.post > section[id]'))
    .filter(function (s) { return s.querySelector('h2'); })
    .filter(function (s) { return s.id !== 'author'; });

  document.querySelectorAll('.toc-list').forEach(function (list) {
    sections.forEach(function (s) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = '#' + s.id;
      a.textContent = s.querySelector('h2').firstChild.textContent.trim();
      li.appendChild(a);
      list.appendChild(li);
    });
  });

  var links = Array.prototype.slice.call(document.querySelectorAll('.toc-side .toc-list a'));
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          links.forEach(function (l) {
            var on = l.getAttribute('href') === '#' + e.target.id;
            l.classList.toggle('active', on);
            if (on) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
          });
        }
      });
    }, { rootMargin: '-80px 0px -65% 0px' });
    sections.forEach(function (s) { io.observe(s); });
  }
  // Close mobile TOC after choosing a link
  document.querySelectorAll('.toc-mobile a').forEach(function (a) {
    a.addEventListener('click', function () { a.closest('details').open = false; });
  });

  /* ---------- Copy buttons on code ---------- */
  document.querySelectorAll('figure pre').forEach(function (pre) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-btn';
    btn.textContent = 'Copy';
    btn.addEventListener('click', function () {
      var text = pre.querySelector('code').textContent;
      var done = function (msg) {
        btn.textContent = msg;
        setTimeout(function () { btn.textContent = 'Copy'; }, 1500);
      };
      if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(function () { done('Copied!'); }, function () { done('Failed'); });
      } else { done('Unavailable'); }
    });
    pre.parentNode.appendChild(btn);
  });

  /* ---------- Comments ---------- */
  var KEY = 'build-times-post-comments';
  var list = document.getElementById('comment-list');
  var count = document.getElementById('comment-count');
  var form = document.getElementById('comment-form');
  var status = document.getElementById('form-status');

  var comments = [];
  try { comments = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { comments = []; }
  if (!comments.length) {
    comments = [{ name: 'Marcus Lee', body: 'Great write-up. The cache key bug hit us too, and it was embarrassingly obvious in hindsight. Did you try sharding by historical duration vs. by file count?', date: '2026-12-03T10:15:00Z' }];
  }

  function save() { try { localStorage.setItem(KEY, JSON.stringify(comments)); } catch (e) {} }

  function render() {
    list.textContent = '';
    comments.forEach(function (c) {
      var li = document.createElement('li');
      li.className = 'comment';
      var head = document.createElement('div');
      head.className = 'comment-head';
      var strong = document.createElement('strong');
      strong.textContent = c.name;
      var time = document.createElement('time');
      time.dateTime = c.date;
      time.textContent = new Date(c.date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
      head.appendChild(strong); head.appendChild(time);
      var p = document.createElement('p');
      p.textContent = c.body; // textContent prevents XSS
      li.appendChild(head); li.appendChild(p);
      list.appendChild(li);
    });
    count.textContent = '(' + comments.length + ')';
  }

  function setError(field, msg) {
    var input = form.elements[field];
    document.getElementById('c-' + field + '-err').textContent = msg;
    if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    return !msg;
  }

  function validate() {
    var f = form.elements, ok = true, firstBad = null;
    var checks = [
      ['name', !f.name.value.trim() ? 'Please enter your name.' : ''],
      ['email', !f.email.value.trim() ? 'Please enter your email.' :
        (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value.trim()) ? 'Please enter a valid email address.' : '')],
      ['body', !f.body.value.trim() ? 'Please write a comment.' : '']
    ];
    checks.forEach(function (c) {
      if (!setError(c[0], c[1])) { ok = false; if (!firstBad) firstBad = f[c[0]]; }
    });
    if (firstBad) firstBad.focus();
    return ok;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.textContent = '';
    if (!validate()) return;
    comments.push({
      name: form.elements.name.value.trim(),
      body: form.elements.body.value.trim(),
      date: new Date().toISOString()
    });
    save(); render();
    form.reset();
    status.textContent = 'Thanks! Your comment has been posted.';
  });

  ['name', 'email', 'body'].forEach(function (n) {
    form.elements[n].addEventListener('input', function () { setError(n, ''); });
  });

  render();
})();
