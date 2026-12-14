(function () {
  'use strict';

  // ---- Sticky sidebar TOC with scroll-spy ----
  var sections = Array.prototype.slice.call(document.querySelectorAll('.post > section[id]:not(.comments)'));
  var sideToc = document.getElementById('side-toc');
  var links = {};
  sections.forEach(function (s) {
    var li = document.createElement('li');
    var a = document.createElement('a');
    a.href = '#' + s.id;
    a.textContent = s.querySelector('h2').textContent;
    li.appendChild(a);
    sideToc.appendChild(li);
    links[s.id] = a;
  });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          Object.keys(links).forEach(function (k) { links[k].classList.remove('active'); });
          links[e.target.id].classList.add('active');
        }
      });
    }, { rootMargin: '-80px 0px -65% 0px' });
    sections.forEach(function (s) { io.observe(s); });
  }

  // ---- Copy buttons on code blocks ----
  document.querySelectorAll('pre').forEach(function (pre) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-btn';
    btn.textContent = 'Copy';
    btn.addEventListener('click', function () {
      var text = pre.querySelector('code').innerText;
      var done = function () {
        btn.textContent = 'Copied!';
        setTimeout(function () { btn.textContent = 'Copy'; }, 1500);
      };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done);
    });
    pre.appendChild(btn);
  });

  // ---- Comments (persisted in localStorage; replace with a real API) ----
  var KEY = 'build-times-post-comments';
  var form = document.getElementById('comment-form');
  var list = document.getElementById('comment-list');
  var count = document.getElementById('comment-count');
  var empty = document.getElementById('no-comments');
  var status = document.getElementById('form-status');

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
  }
  function save(items) {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {}
  }

  var comments = load();
  if (!comments.length) {
    comments = [{
      name: 'Marcus Lee',
      message: 'Great write-up! Did you see any flakiness increase after sharding the integration tests?',
      date: '2026-12-09T10:15:00Z'
    }];
  }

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
      head.appendChild(strong);
      head.appendChild(time);
      var p = document.createElement('p');
      p.textContent = c.message;
      li.appendChild(head);
      li.appendChild(p);
      list.appendChild(li);
    });
    count.textContent = comments.length;
    empty.hidden = comments.length > 0;
  }

  function setError(input, msg) {
    var err = document.getElementById(input.id + '-error');
    err.textContent = msg;
    if (msg) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', err.id);
    } else {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
    return !msg;
  }

  function validate(input) {
    var v = input.value.trim();
    if (!v) return setError(input, 'This field is required.');
    if (input.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      return setError(input, 'Please enter a valid email address.');
    }
    return setError(input, '');
  }

  var nameInput = document.getElementById('name');
  var fields = [nameInput, document.getElementById('email'), document.getElementById('message')];
  fields.forEach(function (f) {
    f.addEventListener('blur', function () { validate(f); });
    f.addEventListener('input', function () { if (f.hasAttribute('aria-invalid')) validate(f); });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.textContent = '';
    var results = fields.map(validate);
    var firstBad = fields[results.indexOf(false)];
    if (firstBad) { firstBad.focus(); return; }
    comments.push({
      name: nameInput.value.trim(),
      message: fields[2].value.trim(),
      date: new Date().toISOString()
    });
    save(comments);
    render();
    form.reset();
    status.textContent = 'Thanks! Your comment has been posted.';
  });

  render();
})();
