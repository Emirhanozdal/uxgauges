const STATUSES = ['todo', 'doing', 'done'];
const KEY = 'taskboard.v1';

const seed = [
  { id: 1, title: 'Design landing page', assignee: 'Ayşe', status: 'todo' },
  { id: 2, title: 'Set up CI pipeline', assignee: 'Mehmet', status: 'doing' },
  { id: 3, title: 'Write API docs', assignee: 'Ayşe', status: 'doing' },
  { id: 4, title: 'Fix login bug', assignee: 'Can', status: 'done' },
];

let tasks = load();
let filter = 'all';

const $ = (s) => document.querySelector(s);
const filterEl = $('#filter');
const dialog = $('#task-dialog');
const form = $('#task-form');

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || seed; } catch { return seed; }
}
function save() { localStorage.setItem(KEY, JSON.stringify(tasks)); }
const people = () => [...new Set(tasks.map((t) => t.assignee))].sort((a, b) => a.localeCompare(b));

function renderFilter() {
  const names = people();
  if (filter !== 'all' && !names.includes(filter)) filter = 'all';
  filterEl.replaceChildren(new Option('Everyone', 'all'), ...names.map((n) => new Option(n, n)));
  filterEl.value = filter;
  $('#people').replaceChildren(...names.map((n) => new Option(n)));
}

function card(t) {
  const li = document.createElement('li');
  li.className = 'card';
  const p = document.createElement('p');
  p.textContent = t.title;

  const who = document.createElement('span');
  who.className = 'assignee';
  const av = document.createElement('span');
  av.className = 'avatar';
  av.setAttribute('aria-hidden', 'true');
  av.textContent = t.assignee.charAt(0).toUpperCase();
  who.append(av, t.assignee);

  const actions = document.createElement('div');
  actions.className = 'card-actions';
  const i = STATUSES.indexOf(t.status);
  const mk = (label, aria, fn, disabled) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.setAttribute('aria-label', aria);
    b.disabled = disabled; b.onclick = fn;
    return b;
  };
  actions.append(
    mk('←', `Move "${t.title}" back`, () => move(t.id, -1), i === 0),
    mk('→', `Move "${t.title}" forward`, () => move(t.id, 1), i === STATUSES.length - 1),
    mk('Delete', `Delete "${t.title}"`, () => remove(t.id)),
  );

  const foot = document.createElement('div');
  foot.className = 'card-foot';
  foot.append(who, actions);
  li.append(p, foot);
  return li;
}

function render() {
  renderFilter();
  for (const s of STATUSES) {
    const items = tasks.filter((t) => t.status === s && (filter === 'all' || t.assignee === filter));
    const list = document.querySelector(`[data-list="${s}"]`);
    if (items.length) list.replaceChildren(...items.map(card));
    else {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No tasks';
      list.replaceChildren(li);
    }
    document.querySelector(`[data-count="${s}"]`).textContent = items.length;
  }
}

function move(id, d) {
  const t = tasks.find((x) => x.id === id);
  t.status = STATUSES[STATUSES.indexOf(t.status) + d];
  save(); render();
}
function remove(id) {
  tasks = tasks.filter((x) => x.id !== id);
  save(); render();
}

filterEl.onchange = () => { filter = filterEl.value; render(); };
$('#add-btn').onclick = () => { form.reset(); dialog.showModal(); form.title.focus(); };
$('#cancel').onclick = () => dialog.close();
form.onsubmit = () => {
  const title = form.title.value.trim();
  const assignee = form.assignee.value.trim();
  if (!title || !assignee) return;
  tasks.push({ id: Date.now(), title, assignee, status: form.status.value });
  save(); render();
};

render();
