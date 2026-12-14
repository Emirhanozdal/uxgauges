(function () {
  const img = (id) =>
    `https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&q=70`;

  const posts = [
    { title: "48 Hours in Lisbon: Tiles, Trams and Pastéis", cat: "City Guides", date: "Dec 2, 2026", read: 7,
      img: img("photo-1585208798174-6cedd86e019a"), excerpt: "A walkable weekend itinerary through Alfama, Belém and the best late-night petiscos." },
    { title: "Street Food Crawl: Bangkok After Dark", cat: "Food", date: "Nov 27, 2026", read: 6,
      img: img("photo-1559314809-0d155014e29e"), excerpt: "Twelve stalls, one night and a very full stomach — where to eat in Yaowarat." },
    { title: "The Quiet Beaches of Sardinia's East Coast", cat: "Beaches", date: "Nov 19, 2026", read: 8,
      img: img("photo-1507525428034-b723cf961d3e"), excerpt: "Turquoise coves reachable only by a short hike or a rented dinghy." },
    { title: "How to Pack Carry-On Only for Three Weeks", cat: "Tips", date: "Nov 12, 2026", read: 5,
      img: img("photo-1553531384-cc64ac80f931"), excerpt: "Our minimalist packing list, laundry routine and the one item we'd never leave behind." },
    { title: "Hiking Torres del Paine Without a Guide", cat: "Adventure", date: "Nov 4, 2026", read: 10,
      img: img("photo-1531761535209-180857e963b9"), excerpt: "The W Trek on a budget: permits, campsites and Patagonian weather survival." },
    { title: "Kyoto in Autumn: Beyond the Famous Temples", cat: "City Guides", date: "Oct 28, 2026", read: 9,
      img: img("photo-1493976040374-85c8e12f0c0e"), excerpt: "Hidden gardens, early-morning lanes and where to find the best momiji colours." },
    { title: "A Slow Food Week in Oaxaca", cat: "Food", date: "Oct 20, 2026", read: 8,
      img: img("photo-1512813195386-6cf811ad3542"), excerpt: "Mole, mezcal and market mornings — a cook's guide to Mexico's culinary capital." },
    { title: "Island Hopping the Greek Cyclades on a Budget", cat: "Beaches", date: "Oct 11, 2026", read: 11,
      img: img("photo-1533105079780-92b9be482077"), excerpt: "Ferry tips, cheap sleeps and which islands are worth the extra boat ride." },
    { title: "How We Find Cheap Flights (Without the Gimmicks)", cat: "Tips", date: "Oct 3, 2026", read: 6,
      img: img("photo-1436491865332-7a61a109cc05"), excerpt: "Flexible dates, nearby airports and when to actually press 'book'." }
  ];

  const grid = document.getElementById("grid");
  const empty = document.getElementById("empty");
  const status = document.getElementById("status");
  const search = document.getElementById("search");
  const filters = document.getElementById("filters");
  let cat = "all";

  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function render() {
    const q = search.value.trim().toLowerCase();
    const list = posts.filter((p) =>
      (cat === "all" || p.cat === cat) &&
      (!q || (p.title + " " + p.excerpt + " " + p.cat).toLowerCase().includes(q))
    );
    grid.innerHTML = list.map((p) => `
      <article class="card">
        <img src="${p.img}" alt="" loading="lazy" width="800" height="533">
        <div class="card-body">
          <span class="cat">${esc(p.cat)}</span>
          <h3><a href="#">${esc(p.title)}</a></h3>
          <p>${esc(p.excerpt)}</p>
          <span class="meta">${p.date} · ${p.read} min read</span>
        </div>
      </article>`).join("");
    empty.hidden = list.length > 0;
    status.textContent = `${list.length} ${list.length === 1 ? "post" : "posts"}` +
      (cat !== "all" ? ` in ${cat}` : "") + (q ? ` matching “${search.value.trim()}”` : "");
  }

  filters.addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    cat = b.dataset.cat;
    filters.querySelectorAll(".chip").forEach((c) => {
      const on = c === b;
      c.classList.toggle("active", on);
      c.setAttribute("aria-pressed", on);
    });
    render();
  });

  search.addEventListener("input", render);
  document.getElementById("reset").addEventListener("click", () => {
    search.value = "";
    filters.querySelector('[data-cat="all"]').click();
  });

  render();
})();
