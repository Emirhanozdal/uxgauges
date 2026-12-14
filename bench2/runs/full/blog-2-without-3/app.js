(() => {
  'use strict';

  /* ---------- Theme ---------- */
  const root = document.documentElement;
  const saved = localStorage.getItem('theme');
  if (saved) root.dataset.theme = saved;
  document.getElementById('theme-toggle').addEventListener('click', () => {
    const dark = root.dataset.theme
      ? root.dataset.theme === 'dark'
      : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    localStorage.setItem('theme', root.dataset.theme);
  });

  /* ---------- Table of contents (built from h2s inside sections) ---------- */
  const headings = [...document.querySelectorAll('.post > section:not(.comments) > h2')];
  const tocLists = document.querySelectorAll('#toc ol, #toc-side ol');
  headings.forEach((h) => {
    if (!h.id) h.id = h.textContent.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    tocLists.forEach((ol) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = '#' + h.id;
      a.textContent = h.textContent;
      li.appendChild(a);
      ol.appendChild(li);
    });
  });

  // Highlight current section in the sidebar
  const sideLinks = [...document.querySelectorAll('#toc-side a')];
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        sideLinks.forEach((l) => l.classList.toggle('active', l.hash === '#' + e.target.id));
      }
    });
  }, { rootMargin: '-10% 0px -80% 0px' });
  headings.forEach((h) => io.observe(h));

  /* ---------- Reading progress ---------- */
  const bar = document.getElementById('progress');
  const article = document.querySelector('.post');
  const onScroll = () => {
    const r = article.getBoundingClientRect();
    const total = r.height - innerHeight;
    bar.style.width = Math.min(100, Math.max(0, (-r.top / total) * 100)) + '%';
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Copy buttons on code blocks ---------- */
  document.querySelectorAll('pre').forEach((pre) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy';
    btn.textContent = 'Copy';
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pre.querySelector('code').textContent);
        btn.textContent = 'Copied!';
      } catch {
        btn.textContent = 'Press Ctrl+C';
      }
      setTimeout(() => (btn.textContent = 'Copy'), 1500);
    });
    pre.appendChild(btn);
  });

  /* ---------- Comments ---------- */
  const KEY = 'comments:cut-build-times-in-half';
  const form = document.getElementById('comment-form');
  const list = document.getElementById('comment-list');
  const count = document.getElementById('comment-count');
  const status = document.getElementById('form-status');
  const body = document.getElementById('c-body');
  const charCount = document.getElementById('char-count');

  const seed = [
    { name: 'Marcus Lee', body: 'Great write-up! Sharding by historical duration was the big win for us too. Do you rebalance the shards automatically?', ts: Date.parse('2026-11-19T09:12:00') },
    { name: 'Ana Souza', body: 'The tip about caching ~/.npm instead of node_modules just saved me an hour of debugging native modules. Thanks!', ts: Date.parse('2026-11-20T15:40:00') },
  ];

  const load = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) || seed; } catch { return seed; }
  };
  let comments = load();

  const initials = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
  const fmt = (ts) => new Date(ts).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

  function render() {
    list.textContent = '';
    count.textContent = comments.length;
    if (!comments.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No comments yet. Be the first!';
      list.appendChild(li);
      return;
    }
    comments.forEach((c) => {
      // Built with textContent only, so user input can never inject HTML.
      const li = document.createElement('li');
      li.className = 'comment';
      const av = document.createElement('div');
      av.className = 'avatar';
      av.setAttribute('aria-hidden', 'true');
      av.textContent = initials(c.name);
      const main = document.createElement('div');
      const head = document.createElement('div');
      head.className = 'comment-head';
      const strong = document.createElement('strong');
      strong.textContent = c.name;
      const time = document.createElement('time');
      time.dateTime = new Date(c.ts).toISOString();
      time.textContent = fmt(c.ts);
      head.append(strong, time);
      const p = document.createElement('p');
      p.textContent = c.body;
      main.append(head, p);
      li.append(av, main);
      list.appendChild(li);
    });
  }

  body.addEventListener('input', () => (charCount.textContent = body.value.length));

  const setError = (input, msg) => {
    form.querySelector(`.error[data-for="${input.id}"]`).textContent = msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  };

  function validate() {
    const name = form.elements.name, email = form.elements.email, text = form.elements.body;
    const results = [
      setError(name, name.value.trim() ? '' : 'Please enter your name.'),
      setError(email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? '' : 'Please enter a valid email address.'),
      setError(text, text.value.trim().length >= 3 ? '' : 'Comment must be at least 3 characters.'),
    ];
    if (results.includes(false)) {
      form.querySelector('[aria-invalid="true"]').focus();
      return false;
    }
    return true;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    status.textContent = '';
    if (!validate()) return;
    comments.push({ name: form.elements.name.value.trim(), body: form.elements.body.value.trim(), ts: Date.now() });
    try { localStorage.setItem(KEY, JSON.stringify(comments)); } catch { /* storage unavailable */ }
    render();
    form.reset();
    charCount.textContent = '0';
    status.textContent = 'Thanks! Your comment was posted.';
  });

  render();
})();
