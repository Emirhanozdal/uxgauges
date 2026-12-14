(function () {
  const img = (id, w) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`;

  const featured = {
    title: "Three Slow Weeks Along Portugal's Atlantic Coast",
    category: "Destinations",
    date: "2026-12-02",
    read: 9,
    excerpt: "From Porto's tiled staircases to the surf towns of the Alentejo, a route that trades checklists for long lunches and empty beaches.",
    image: "photo-1555881400-74d7acaacd8b",
    alt: "Colourful houses on a hillside above the sea in Portugal"
  };

  const posts = [
    { title: "A First-Timer's Guide to Kyoto in Autumn", category: "Destinations", date: "2026-11-24", read: 7,
      excerpt: "Where to find the best maple colour without the crowds, and which temples are worth the early alarm.",
      image: "photo-1528360983277-13d401cdc186", alt: "Red maple leaves around a Kyoto temple" },
    { title: "Packing Light: One Bag for Two Months", category: "Tips", date: "2026-11-18", read: 5,
      excerpt: "The exact list, what I wish I had left at home, and the laundry routine that makes it work.",
      image: "photo-1553531384-cc64ac80f931", alt: "Backpack and travel essentials laid out on a bed" },
    { title: "Hiking the Dolomites Without a Guide", category: "Adventure", date: "2026-11-09", read: 8,
      excerpt: "Hut-to-hut planning, booking refugios, and the weather windows that actually matter.",
      image: "photo-1531366936337-7c912a4589a7", alt: "Jagged Dolomites peaks at sunrise" },
    { title: "Eating Your Way Through Oaxaca", category: "Food", date: "2026-10-30", read: 6,
      excerpt: "Mole, mezcal and market breakfasts: eleven things to eat and where to find them.",
      image: "photo-1565299585323-38d6b0865b47", alt: "Plates of Mexican food on a market table" },
    { title: "How to Book Cheaper Flights in 2027", category: "Tips", date: "2026-10-21", read: 4,
      excerpt: "Flexible dates, open-jaw tickets and the alerts that save real money, tested over 30 trips.",
      image: "photo-1436491865332-7a61a109cc05", alt: "Airplane wing above the clouds" },
    { title: "Kayaking the Fjords of Norway", category: "Adventure", date: "2026-10-12", read: 7,
      excerpt: "Quiet water, steep cliffs and a campsite with a waterfall. What to rent and when to go.",
      image: "photo-1520769945061-0a448c463865", alt: "Kayak on a calm Norwegian fjord" },
    { title: "A Weekend in Lisbon: Neighbourhood by Neighbourhood", category: "Destinations", date: "2026-10-03", read: 6,
      excerpt: "Skip the tram queue. Here is how to see Alfama, Príncipe Real and LX Factory on foot.",
      image: "photo-1513735492246-483525079686", alt: "Yellow tram on a Lisbon street" },
    { title: "Street Food in Bangkok: A Beginner's Map", category: "Food", date: "2026-09-25", read: 5,
      excerpt: "How to order, what to avoid, and the stalls locals queue for after midnight.",
      image: "photo-1508009603885-50cf7c579365", alt: "Street food vendor in Bangkok at night" }
  ];

  const $ = (id) => document.getElementById(id);
  const fmt = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const state = { category: "All", query: "" };
  const categories = ["All", ...new Set(posts.map((p) => p.category))];

  // Featured
  $("featured").innerHTML = `
    <div class="thumb"><img src="${img(featured.image, 900)}" alt="${esc(featured.alt)}" loading="eager"></div>
    <div class="featured-body">
      <span class="tag">${esc(featured.category)}</span>
      <h3><a href="#">${esc(featured.title)}</a></h3>
      <p>${esc(featured.excerpt)}</p>
      <p class="meta">${fmt(featured.date)} · ${featured.read} min read</p>
      <a class="btn" href="#">Read the story<span class="sr-only"> : ${esc(featured.title)}</span></a>
    </div>`;

  // Filters
  const filters = $("filters");
  categories.forEach((c) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = c;
    b.setAttribute("aria-pressed", c === state.category);
    b.addEventListener("click", () => { state.category = c; render(); });
    filters.appendChild(b);
  });

  function render() {
    const q = state.query.trim().toLowerCase();
    const list = posts.filter((p) =>
      (state.category === "All" || p.category === state.category) &&
      (!q || (p.title + " " + p.excerpt + " " + p.category).toLowerCase().includes(q))
    );

    filters.querySelectorAll("button").forEach((b) =>
      b.setAttribute("aria-pressed", b.textContent === state.category));

    $("grid").innerHTML = list.map((p) => `
      <article class="card">
        <div class="thumb"><img src="${img(p.image, 600)}" alt="${esc(p.alt)}" loading="lazy"></div>
        <div class="card-body">
          <span class="tag">${esc(p.category)}</span>
          <h3><a href="#">${esc(p.title)}</a></h3>
          <p>${esc(p.excerpt)}</p>
          <p class="meta">${fmt(p.date)} · ${p.read} min read</p>
        </div>
      </article>`).join("");

    $("empty").hidden = list.length > 0;
    $("status").textContent = `${list.length} ${list.length === 1 ? "post" : "posts"}` +
      (state.category !== "All" ? ` in ${state.category}` : "") + (q ? ` matching “${state.query.trim()}”` : "");
  }

  $("search").addEventListener("input", (e) => { state.query = e.target.value; render(); });
  $("reset").addEventListener("click", () => {
    state.category = "All"; state.query = ""; $("search").value = ""; render(); $("search").focus();
  });

  render();
})();
