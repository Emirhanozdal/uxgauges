const POSTS = [
  { title: "48 Hours in Lisbon: Tiles, Trams and Pastéis", category: "City Guides", date: "2026-12-02", read: 7, seed: "lisbon", excerpt: "A walkable weekend itinerary covering the best viewpoints, custard tarts and late-night fado." },
  { title: "How to Pack Carry-On Only for Two Weeks", category: "Tips", date: "2026-11-28", read: 5, seed: "packing", excerpt: "Our tested packing list, cube system and laundry routine for travelling light." },
  { title: "Trekking the Annapurna Circuit, Day by Day", category: "Adventure", date: "2026-11-20", read: 14, seed: "annapurna", excerpt: "Altitude, tea houses and Thorong La pass: an honest account of 12 days in the Himalayas." },
  { title: "Street Food Tour of Bangkok's Chinatown", category: "Food", date: "2026-11-15", read: 6, seed: "bangkok", excerpt: "Where to find the best pad see ew, mango sticky rice and charcoal-grilled satay on Yaowarat Road." },
  { title: "Budget Island Hopping in Greece", category: "Tips", date: "2026-11-09", read: 8, seed: "greece", excerpt: "Ferry routes, cheap stays and off-season timing to see the Cyclades without overspending." },
  { title: "A Slow Train Through the Scottish Highlands", category: "Adventure", date: "2026-11-03", read: 9, seed: "highlands", excerpt: "The West Highland Line delivers lochs, castles and misty glens from the comfort of your seat." },
  { title: "Marrakech Souks: A Beginner's Guide", category: "City Guides", date: "2026-10-27", read: 6, seed: "marrakech", excerpt: "How to navigate, haggle politely and find the stalls the tour buses miss." },
  { title: "Eating Our Way Through Oaxaca", category: "Food", date: "2026-10-19", read: 10, seed: "oaxaca", excerpt: "Mole, mezcal and market breakfasts — a delicious deep dive into southern Mexico." }
];

const $ = (id) => document.getElementById(id);
const grid = $("grid"), search = $("search"), filters = $("filters"),
      status = $("status"), empty = $("empty");

const categories = ["All", ...new Set(POSTS.map((p) => p.category))];
let active = "All";

const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function buildFilters() {
  filters.innerHTML = categories
    .map((c) => `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${c === active}">${esc(c)}</button>`)
    .join("");
}

function render() {
  const q = search.value.trim().toLowerCase();
  const list = POSTS.filter((p) =>
    (active === "All" || p.category === active) &&
    (!q || `${p.title} ${p.excerpt} ${p.category}`.toLowerCase().includes(q))
  );

  grid.innerHTML = list.map((p) => `
    <li>
      <article class="card">
        <img src="https://picsum.photos/seed/${p.seed}/600/400" alt="" width="600" height="400" loading="lazy">
        <div class="card-body">
          <span class="tag">${esc(p.category)}</span>
          <h3><a href="#">${esc(p.title)}</a></h3>
          <p>${esc(p.excerpt)}</p>
          <p class="meta"><time datetime="${p.date}">${fmt.format(new Date(p.date + "T00:00:00"))}</time> · ${p.read} min read</p>
        </div>
      </article>
    </li>`).join("");

  empty.hidden = list.length > 0;
  status.textContent = `${list.length} ${list.length === 1 ? "post" : "posts"}` +
    (active !== "All" ? ` in ${active}` : "") + (q ? ` matching “${search.value.trim()}”` : "");
}

filters.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-cat]");
  if (!btn) return;
  active = btn.dataset.cat;
  filters.querySelectorAll(".chip").forEach((b) => b.setAttribute("aria-pressed", b === btn));
  render();
});
search.addEventListener("input", render);
$("reset").addEventListener("click", () => {
  search.value = "";
  active = "All";
  buildFilters();
  render();
  search.focus();
});

buildFilters();
render();
