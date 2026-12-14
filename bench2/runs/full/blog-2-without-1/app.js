(function () {
  'use strict';

  /* ---------- Code blocks: wrap + copy button ---------- */
  document.querySelectorAll('pre[data-lang]').forEach(function (pre) {
    var wrap = document.createElement('div');
    wrap.className = 'code-block';
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(pre);

    var bar = document.createElement('div');
    bar.className = 'code-bar';
    var label = document.createElement('span');
    label.textContent = pre.dataset.lang;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy';
    btn.textContent = 'Copy';
    btn.setAttribute('aria-label', 'Copy ' + pre.dataset.lang + ' snippet');
    btn.addEventListener('click', function () {
      var text = pre.innerText;
      var done = function (ok) {
        btn.textContent = ok ? 'Copied!' : 'Press ⌘/Ctrl+C';
        setTimeout(function () { btn.textContent = 'Copy'; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else {
        done(false);
      }
    });
    bar.appendChild(label);
    bar.appendChild(btn);
    wrap.appendChild(bar);
  });

  /* ---------- Sidebar TOC (built from the main TOC) + scrollspy ---------- */
  var sideToc = document.getElementById('side-toc');
  var links = [];
  document.querySelectorAll('#toc a').forEach(function (a) {
    var li = document.createElement('li');
    var copy = document.createElement('a');
    copy.href = a.getAttribute('href');
    copy.textContent = a.textContent;
    li.appendChild(copy);
    sideToc.appendChild(li);
    links.push(copy);
  });

  var targets = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });

  function setActive(id) {
    links.forEach(function (a) {
      var on = a.getAttribute('href') === '#' + id;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }

  if ('IntersectionObserver' in window) {
    var visible = new Set();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) visible.add(e.target.id); else visible.delete(e.target.id);
      });
      // Choose the first visible section in document order
      for (var i = 0; i < targets.length; i++) {
        if (targets[i] && visible.has(targets[i].id)) { setActive(targets[i].id); return; }
      }
    }, { rootMargin: '-10% 0px -70% 0px' });
    targets.forEach(function (t) { if (t) io.observe(t); });
  }

  /* ---------- Reading progress bar ---------- */
  var bar = document.getElementById('progress-bar');
  var article = document.querySelector('.post');
  var ticking = false;
  function updateProgress() {
    var rect = article.getBoundingClientRect();
    var total = rect.height - window.innerHeight;
    var pct = total > 0 ? Math.min(100, Math.max(0, (-rect.top / total) * 100)) : 0;
    bar.style.width = pct + '%';
    ticking = false;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(updateProgress); }
  }, { passive: true });
  updateProgress();

  /* ---------- Comments ---------- */
  var STORAGE_KEY = 'blog-build-times-comments';
  var list = document.getElementById('comment-list');
  var countEl = document.getElementById('comment-count');
  var form = document.getElementById('comment-form');
  var status = document.getElementById('form-status');
  var body = document.getElementById('c-body');
  var charCount = document.getElementById('char-count');

  var seed = [
    { name: 'Marcus Lindqvist', body: 'Great write-up. The point about narrowing `inputs` matches our experience: we went from 40% to 90% cache hits just by excluding generated files.', ts: Date.parse('2026-11-19T09:12:00Z') },
    { name: 'Aiko Tanaka', body: 'Curious how you handle cache poisoning on remote caches. Is write access limited to main-branch CI only?', ts: Date.parse('2026-11-20T14:40:00Z') }
  ];

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* storage unavailable */ }
    return seed.slice();
  }
  function save(items) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch (e) { /* ignore */ }
  }

  var comments = load();

  function initials(name) {
    return name.trim().split(/\s+/).slice(0, 2).map(function (p) { return p[0]; }).join('').toUpperCase() || '?';
  }

  function fmt(ts) {
    return new Date(ts).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function render() {
    list.textContent = '';
    countEl.textContent = '(' + comments.length + ')';
    if (!comments.length) {
      var empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = 'No comments yet. Be the first!';
      list.appendChild(empty);
      return;
    }
    comments.forEach(function (c) {
      // Built with textContent so user input is never interpreted as HTML
      var li = document.createElement('li');
      li.className = 'comment';

      var av = document.createElement('div');
      av.className = 'avatar';
      av.setAttribute('aria-hidden', 'true');
      av.textContent = initials(c.name);

      var main = document.createElement('div');
      var head = document.createElement('div');
      head.className = 'comment-head';
      var strong = document.createElement('strong');
      strong.textContent = c.name;
      var time = document.createElement('time');
      time.dateTime = new Date(c.ts).toISOString();
      time.textContent = fmt(c.ts);
      head.appendChild(strong);
      head.appendChild(time);

      var p = document.createElement('p');
      p.className = 'comment-body';
      p.textContent = c.body;

      main.appendChild(head);
      main.appendChild(p);
      li.appendChild(av);
      li.appendChild(main);
      list.appendChild(li);
    });
  }

  body.addEventListener('input', function () { charCount.textContent = body.value.length; });

  function setError(input, id, msg) {
    var el = document.getElementById(id);
    el.textContent = msg;
    if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    return !msg;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.textContent = '';
    var name = form.elements.name, email = form.elements.email, text = form.elements.body;

    var okName = setError(name, 'err-name', name.value.trim() ? '' : 'Please enter your name.');
    var okEmail = setError(email, 'err-email',
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? '' : 'Please enter a valid email address.');
    var okBody = setError(text, 'err-body',
      text.value.trim().length >= 3 ? '' : 'Please write a comment (at least 3 characters).');

    if (!(okName && okEmail && okBody)) {
      var firstBad = form.querySelector('[aria-invalid="true"]');
      if (firstBad) firstBad.focus();
      return;
    }

    // Email is validated but intentionally not stored or displayed.
    comments.push({ name: name.value.trim(), body: text.value.trim(), ts: Date.now() });
    save(comments);
    render();
    form.reset();
    charCount.textContent = '0';
    status.textContent = 'Thanks! Your comment was posted.';
  });

  render();
})();
