(function () {
  const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=70`;

  const posts = [
    { id: 1, featured: true, title: "Slow Mornings in the Dolomites: A Hut-to-Hut Journey", category: "Adventure", date: "2026-12-08", read: 9,
      excerpt: "Six days, five mountain huts and more espresso than any doctor would approve. Here's how to plan the Alta Via 1 without the stress.",
      image: img("photo-1531366936337-7c912a4589a7") },
    { id: 2, title: "Kyoto Beyond the Temples: Eating Your Way Through Nishiki", category: "Food", date: "2026-12-02", read: 6,
      excerpt: "Pickles, tamagoyaki and matcha everything. A grazing guide to Kyoto's centuries-old kitchen street.",
      image: img("photo-1493976040374-85c8e12f0c0e") },
    { id: 3, title: "Lisbon on a Budget: 48 Hours for Under €100", category: "Budget", date: "2026-11-27", read: 5,
      excerpt: "Tram 28 is overrated. Here's where locals go for custard tarts, sunsets and free live fado.",
      image: img("photo-1585208798174-6cedd86e019a") },
    { id: 4, title: "Patagonia Packing List: What I Wish I'd Left at Home", category: "Tips", date: "2026-11-20", read: 7,
      excerpt: "Wind, rain and sunshine in a single hour. The layering system that kept me comfortable on the W Trek.",
      image: img("photo-1531761535209-180857e963b9") },
    { id: 5, title: "Marrakech Medina Without Getting Lost (Mostly)", category: "Culture", date: "2026-11-14", read: 8,
      excerpt: "Haggling etiquette, riad picks and the quiet courtyards that make the chaos worthwhile.",
      image: img("photo-1597212618440-806262de4f6b") },
    { id: 6, title: "Iceland's Ring Road in Winter: Is It Worth It?", category: "Adventure", date: "2026-11-05", read: 10,
      excerpt: "Northern lights, black ice and a very patient rental car. Our honest verdict on a winter road trip.",
      image: img("photo-1504829857797-ddff29c27927") },
    { id: 7, title: "Street Food Tour of Oaxaca: Mole, Mezcal & Memelas", category: "Food", date: "2026-10-29", read: 6,
      excerpt: "From the 20 de Noviembre market to a mezcal palenque in the hills: eating our way through southern Mexico.",
      image: img("photo-1512813195386-6cf811ad3542") },
    { id: 8, title: "How to Travel Solo Without Feeling Lonely", category: "Tips", date: "2026-10-21", read: 5,
      excerpt: "Hostels, walking tours and small habits that turn strangers into travel friends.",
      image: img("photo-1488646953014-85cb44e25828") },
    { id: 9, title: "Santorini's Quiet Side: Villages the Cruise Ships Miss", category: "Culture", date: "2026-10-12", read: 6,
      excerpt: "Skip Oia at sunset. Pyrgos, Megalochori and the island's vineyards tell a different story.",
      image: img("photo-1570077188670-e3a8d69ac5ff") },
  ];

  const $ = (s) => document.querySelector(s);
  const grid = $("#posts"), filters = $("#filters"), search = $("#search"),
        status = $("#status"), empty = $("#empty");

  let category = "All", query = "";

  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const highlight = (text) => {
    const safe = esc(text);
    if (!query) return safe;
    const q = esc(query).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return safe.replace(new RegExp(`(${q})`, "gi"), "<mark>$1</mark>");
  };
  const media = (p, eager) =>
    `<div class="media"><img src="${p.image}" alt="" ${eager ? "" : 'loading="lazy"'} onerror="this.remove()"></div>`;
  const meta = (p) =>
    `<div class="meta"><span class="tag">${esc(p.category)}</span><time datetime="${p.date}">${fmt(p.date)}</time><span>· ${p.read} min read</span></div>`;

  // Featured
  const f = posts.find((p) => p.featured);
  $("#featured").innerHTML = `
    ${media(f, true)}
    <div class="body">
      ${meta(f)}
      <h1 id="featured-title"><a href="#post-${f.id}">${esc(f.title)}</a></h1>
      <p>${esc(f.excerpt)}</p>
      <a class="btn" href="#post-${f.id}">Read the story</a>
    </div>`;

  // Filter buttons
  const categories = ["All", ...new Set(posts.map((p) => p.category))];
  filters.innerHTML = categories
    .map((c) => `<button type="button" class="chip" data-cat="${c}" aria-pressed="${c === category}">${c}</button>`)
    .join("");

  filters.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-cat]");
    if (!b) return;
    category = b.dataset.cat;
    filters.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", c === b));
    render();
  });

  search.addEventListener("input", () => { query = search.value.trim(); render(); });
  $("#reset").addEventListener("click", () => {
    category = "All"; query = ""; search.value = "";
    filters.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", c.dataset.cat === "All"));
    render();
  });

  function render() {
    const q = query.toLowerCase();
    const list = posts
      .filter((p) => !p.featured)
      .filter((p) => category === "All" || p.category === category)
      .filter((p) => !q || (p.title + " " + p.excerpt + " " + p.category).toLowerCase().includes(q))
      .sort((a, b) => b.date.localeCompare(a.date));

    grid.innerHTML = list.map((p) => `
      <article class="card" id="post-${p.id}">
        ${media(p)}
        <div class="body">
          ${meta(p)}
          <h3><a href="#post-${p.id}">${highlight(p.title)}</a></h3>
          <p>${highlight(p.excerpt)}</p>
        </div>
      </article>`).join("");

    empty.hidden = list.length > 0;
    status.textContent = list.length ? `Showing ${list.length} post${list.length === 1 ? "" : "s"}` : "";
  }

  render();
})();
