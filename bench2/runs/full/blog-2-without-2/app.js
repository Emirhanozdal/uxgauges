(() => {
  "use strict";

  // ---------- Theme toggle ----------
  const root = document.documentElement;
  const savedTheme = localStorage.getItem("theme");
  if (savedTheme) root.dataset.theme = savedTheme;
  document.getElementById("theme-toggle").addEventListener("click", () => {
    const dark = getComputedStyle(root).getPropertyValue("--bg").trim() === "#12151c";
    const next = dark ? "light" : "dark";
    root.dataset.theme = next;
    localStorage.setItem("theme", next);
  });

  // ---------- Reading progress ----------
  const bar = document.getElementById("progress");
  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.width = (max > 0 ? (scrollY / max) * 100 : 0) + "%";
  };
  addEventListener("scroll", updateProgress, { passive: true });
  updateProgress();

  // ---------- TOC scroll spy ----------
  const links = [...document.querySelectorAll("#toc a")];
  const map = new Map(links.map(a => [a.getAttribute("href").slice(1), a]));
  const spy = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(l => l.classList.remove("active"));
      map.get(e.target.id)?.classList.add("active");
    });
  }, { rootMargin: "-20% 0px -70% 0px" });
  map.forEach((_, id) => { const el = document.getElementById(id); if (el) spy.observe(el); });

  // ---------- Code blocks: language label + copy button ----------
  document.querySelectorAll("pre").forEach(pre => {
    const code = pre.querySelector("code");
    const lang = (code.className.match(/lang-(\w+)/) || [])[1];
    if (lang) pre.dataset.lang = lang;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "copy";
    btn.textContent = "Copy";
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        btn.textContent = "Copied!";
      } catch {
        btn.textContent = "Press Ctrl+C";
      }
      setTimeout(() => (btn.textContent = "Copy"), 1500);
    });
    pre.appendChild(btn);
  });

  // ---------- Comments ----------
  const STORE_KEY = "comments:cut-build-times-in-half";
  const list = document.getElementById("comment-list");
  const countEl = document.getElementById("comment-count");
  const form = document.getElementById("comment-form");
  const status = document.getElementById("form-status");

  const seed = [
    { name: "Marcus Lee", message: "The cache key bug is painfully familiar. We had the exact same SHA-in-key mistake for over a year.", ts: Date.parse("2026-12-03T09:12:00Z") },
    { name: "Sofia Alvarez", message: "Did you try timing-based sharding from day one, or did you start with file count? Curious how much the balancing helped overall.", ts: Date.parse("2026-12-04T15:40:00Z") },
  ];

  let comments;
  try { comments = JSON.parse(localStorage.getItem(STORE_KEY)) || seed; }
  catch { comments = seed; }

  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(comments)); } catch {} };
  const initials = n => n.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() || "").join("");
  const fmt = ts => new Date(ts).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

  function render() {
    list.replaceChildren(...comments.map(c => {
      const li = document.createElement("li");
      li.className = "comment";
      const av = document.createElement("span");
      av.className = "avatar";
      av.setAttribute("aria-hidden", "true");
      av.textContent = initials(c.name);
      const body = document.createElement("div");
      const head = document.createElement("header");
      const strong = document.createElement("strong");
      strong.textContent = c.name;               // textContent: no HTML injection
      const time = document.createElement("time");
      time.dateTime = new Date(c.ts).toISOString();
      time.textContent = fmt(c.ts);
      head.append(strong, time);
      const p = document.createElement("p");
      p.textContent = c.message;
      body.append(head, p);
      li.append(av, body);
      return li;
    }));
    countEl.textContent = comments.length;
  }

  const rules = {
    name: v => (v.trim() ? "" : "Please enter your name."),
    email: v => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "Please enter a valid email address."),
    message: v => (v.trim().length >= 3 ? "" : "Please write a comment (at least 3 characters)."),
  };

  function validateField(input) {
    const msg = rules[input.name](input.value);
    form.querySelector(`.error[data-for="${input.name}"]`).textContent = msg;
    input.setAttribute("aria-invalid", msg ? "true" : "false");
    return !msg;
  }

  form.querySelectorAll("input, textarea").forEach(el => {
    el.addEventListener("blur", () => validateField(el));
    el.addEventListener("input", () => el.getAttribute("aria-invalid") === "true" && validateField(el));
  });

  form.addEventListener("submit", e => {
    e.preventDefault();
    status.textContent = "";
    const fields = [...form.querySelectorAll("input, textarea")];
    const results = fields.map(validateField);
    if (results.includes(false)) {
      fields[results.indexOf(false)].focus();
      return;
    }
    comments.push({
      name: form.elements.name.value.trim(),
      message: form.elements.message.value.trim(),
      ts: Date.now(),
    });
    save();
    render();
    form.reset();
    fields.forEach(f => f.removeAttribute("aria-invalid"));
    status.textContent = "Thanks! Your comment was posted.";
    list.lastElementChild?.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  render();
})();
