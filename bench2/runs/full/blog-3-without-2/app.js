(function () {
  const img = (id) =>
    `https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&q=70`;

  const posts = [
    { title: "Lisbon in 48 hours: tiles, trams and pastel de nata", category: "Europe", date: "2026-11-20", read: 7, author: "Tom Reyes",
      image: img("photo-1585208798174-6cedd86e019a"), excerpt: "A walkable weekend through Alfama's alleys, sunset miradouros and the best custard tarts in town." },
    { title: "Patagonia without a tour: Torres del Paine, DIY", category: "Americas", date: "2026-11-12", read: 10, author: "Maya Lindqvist",
      image: img("photo-1531761535209-180857e963b9"), excerpt: "How to book refugios, pack for four seasons in a day and hike the W trek on your own." },
    { title: "Marrakech medina survival guide", category: "Africa", date: "2026-11-03", read: 8, author: "Amira Haddad",
      image: img("photo-1597212618440-806262de4f6b"), excerpt: "Haggling, getting lost on purpose and where to find quiet rooftops above the chaos." },
    { title: "The one-bag packing list that actually works", category: "Tips", date: "2026-10-27", read: 6, author: "Tom Reyes",
      image: img("photo-1553531384-cc64ac80f931"), excerpt: "Fifteen items, zero checked luggage. What we carry for three weeks anywhere in the world." },
    { title: "Hanoi street food, one bowl at a time", category: "Asia", date: "2026-10-18", read: 9, author: "Linh Tran",
      image: img("photo-1509030450996-dd1a26dda07a"), excerpt: "From phở at dawn to bún chả at lunch: a tasting route through the Old Quarter." },
    { title: "Slow trains through the Swiss Alps", category: "Europe", date: "2026-10-05", read: 8, author: "Nora Fischer",
      image: img("photo-1530122037265-a5f1f91d3b99"), excerpt: "The Glacier Express is famous, but the regional lines are cheaper, quieter and just as scenic." },
    { title: "Cape Town beyond Table Mountain", category: "Africa", date: "2026-09-29", read: 7, author: "Amira Haddad",
      image: img("photo-1580060839134-75a5edca2e99"), excerpt: "Penguins at Boulders, wine in Constantia and a coastal drive that rivals Big Sur." },
    { title: "How to beat jet lag: what helped, what didn't", category: "Tips", date: "2026-09-15", read: 5, author: "Dr. Sam Okafor",
      image: img("photo-1436491865332-7a61a109cc05"), excerpt: "Light, timing and a few myths debunked after crossing eleven time zones." },
    { title: "Oaxaca: mezcal, markets and mole", category: "Americas", date: "2026-09-02", read: 9, author: "Maya Lindqvist",
      image: img("photo-1512813195386-6cf811ad3542"), excerpt: "A food-lover's week in Mexico's culinary capital, with day trips to weaving villages." }
  ];

  const grid = document.getElementById("grid");
  const empty = document.getElementById("empty");
  const status = document.getElementById("status");
  const search = document.getElementById("search");
  const filters = document.getElementById("filters");
  const reset = document.getElementById("reset");

  let category = "all";
  let query = "";

  const esc = (s) =>
    s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  function highlight(text) {
    const safe = esc(text);
    if (!query) return safe;
    return safe.replace(new RegExp(`(${escRe(esc(query))})`, "gi"), "<mark>$1</mark>");
  }

  const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

  function card(p) {
    const date = fmt.format(new Date(p.date + "T00:00:00"));
    return `<article class="card">
      <img src="${p.image}" alt="" loading="lazy" width="800" height="533">
      <div class="card-body">
        <span class="cat">${esc(p.category === "Tips" ? "Tips & Gear" : p.category)}</span>
        <h3><a href="#">${highlight(p.title)}</a></h3>
        <p>${highlight(p.excerpt)}</p>
        <p class="meta">${esc(p.author)} · ${date} · ${p.read} min read</p>
      </div>
    </article>`;
  }

  function render() {
    const q = query.toLowerCase();
    const list = posts
      .filter((p) => category === "all" || p.category === category)
      .filter((p) => !q || (p.title + " " + p.excerpt + " " + p.category + " " + p.author).toLowerCase().includes(q))
      .sort((a, b) => b.date.localeCompare(a.date));

    grid.innerHTML = list.map(card).join("");
    empty.hidden = list.length > 0;
    status.textContent = list.length
      ? `Showing ${list.length} of ${posts.length} posts`
      : "";
  }

  filters.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    category = btn.dataset.category;
    filters.querySelectorAll(".chip").forEach((c) => {
      const on = c === btn;
      c.classList.toggle("active", on);
      c.setAttribute("aria-pressed", on);
    });
    render();
  });

  search.addEventListener("input", () => {
    query = search.value.trim();
    render();
  });

  reset.addEventListener("click", () => {
    search.value = "";
    query = "";
    filters.querySelector('[data-category="all"]').click();
    search.focus();
  });

  render();
})();
