const STORE = 'taskboard.v1';
const COLUMNS = ['todo', 'doing', 'done'];
const LABELS = { todo: 'To do', doing: 'Doing', done: 'Done' };

const seed = [
  { id: 1, title: 'Draft project brief', assignee: 'Ayşe', status: 'todo' },
  { id: 2, title: 'Design login screen', assignee: 'Mert', status: 'doing' },
  { id: 3, title: 'Set up CI pipeline', assignee: 'Can', status: 'doing' },
  { id: 4, title: 'Pick color palette', assignee: 'Ayşe', status: 'done' },
];

let tasks = load();
let filter = 'all';

function load() {
  try { return JSON.parse(localStorage.getItem(STORE)) || seed; } catch { return seed; }
}
function save() { localStorage.setItem(STORE, JSON.stringify(tasks)); }

const $ = (s) => document.querySelector(s);
const filterEl = $('#filter'), dialog = $('#dialog'), form = $('#form');

function people() {
  return [...new Set(tasks.map(t => t.assignee))].sort((a, b) => a.localeCompare(b));
}

function renderFilter() {
  const names = people();
  if (filter !== 'all' && !names.includes(filter)) filter = 'all';
  filterEl.replaceChildren(new Option('Everyone', 'all'), ...names.map(n => new Option(n, n)));
  filterEl.value = filter;
  $('#people').replaceChildren(...names.map(n => new Option(n)));
}

function card(t) {
  const li = document.createElement('li');
  li.className = 'card';
  const p = document.createElement('p');
  p.textContent = t.title;
  const meta = document.createElement('div');
  meta.className = 'meta';
  const who = document.createElement('span');
  who.className = 'who';
  const av = document.createElement('span');
  av.className = 'avatar';
  av.setAttribute('aria-hidden', 'true');
  av.textContent = t.assignee.slice(0, 1).toUpperCase();
  who.append(av, t.assignee);
  const acts = document.createElement('div');
  acts.className = 'card-actions';
  const i = COLUMNS.indexOf(t.status);
  const mk = (label, text, fn) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text; b.setAttribute('aria-label', label);
    b.onclick = fn; return b;
  };
  if (i > 0) acts.append(mk(`Move "${t.title}" to ${LABELS[COLUMNS[i - 1]]}`, '←', () => move(t, -1)));
  if (i < 2) acts.append(mk(`Move "${t.title}" to ${LABELS[COLUMNS[i + 1]]}`, '→', () => move(t, 1)));
  acts.append(mk(`Delete "${t.title}"`, 'Delete', () => remove(t)));
  meta.append(who, acts);
  li.append(p, meta);
  return li;
}

function render() {
  renderFilter();
  for (const c of COLUMNS) {
    const items = tasks.filter(t => t.status === c && (filter === 'all' || t.assignee === filter));
    const list = document.querySelector(`[data-list="${c}"]`);
    if (items.length) list.replaceChildren(...items.map(card));
    else {
      const e = document.createElement('li');
      e.className = 'empty'; e.textContent = 'No tasks';
      list.replaceChildren(e);
    }
    document.querySelector(`[data-count="${c}"]`).textContent = items.length;
  }
}

function move(t, d) { t.status = COLUMNS[COLUMNS.indexOf(t.status) + d]; save(); render(); }
function remove(t) { tasks = tasks.filter(x => x !== t); save(); render(); }

filterEl.onchange = () => { filter = filterEl.value; render(); };
$('#addBtn').onclick = () => {
  form.reset();
  dialog.showModal();
  $('#title').focus();
};
$('#cancel').onclick = () => dialog.close();
form.onsubmit = () => {
  const title = $('#title').value.trim(), assignee = $('#assignee').value.trim();
  if (!title || !assignee) return;
  tasks.push({ id: Date.now(), title, assignee, status: $('#status').value });
  save(); render();
};

render();
