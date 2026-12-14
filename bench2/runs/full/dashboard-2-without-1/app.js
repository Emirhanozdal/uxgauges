const STATUSES = ['todo', 'doing', 'done'];
const KEY = 'taskboard.v1';

const defaults = [
  { id: 1, title: 'Design landing page', assignee: 'Ava', status: 'todo' },
  { id: 2, title: 'Set up CI pipeline', assignee: 'Ben', status: 'doing' },
  { id: 3, title: 'Write onboarding docs', assignee: 'Cleo', status: 'doing' },
  { id: 4, title: 'Kickoff meeting', assignee: 'Ava', status: 'done' },
];

let tasks;
try { tasks = JSON.parse(localStorage.getItem(KEY)) || defaults; } catch { tasks = defaults; }
let filter = '';

const $ = (s, el = document) => el.querySelector(s);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(tasks)); } catch {} };

function people() {
  return [...new Set(tasks.map(t => t.assignee))].sort((a, b) => a.localeCompare(b));
}

function renderFilter() {
  const sel = $('#filter');
  const names = people();
  if (filter && !names.includes(filter)) filter = '';
  sel.innerHTML = '';
  sel.add(new Option('Everyone', ''));
  names.forEach(n => sel.add(new Option(n, n)));
  sel.value = filter;
  $('#people').innerHTML = '';
  names.forEach(n => $('#people').append(new Option(n)));
}

function render() {
  renderFilter();
  STATUSES.forEach((status, i) => {
    const col = $(`.column[data-status="${status}"]`);
    const list = $('.cards', col);
    const items = tasks.filter(t => t.status === status && (!filter || t.assignee === filter));
    $('.count', col).textContent = items.length;
    list.innerHTML = '';
    if (!items.length) {
      const e = document.createElement('div');
      e.className = 'empty';
      e.textContent = 'No tasks';
      list.append(e);
    }
    items.forEach(t => {
      const card = document.createElement('article');
      card.className = 'card';
      const p = document.createElement('p');
      p.textContent = t.title;
      const meta = document.createElement('div');
      meta.className = 'meta';
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = t.assignee;
      meta.append(badge);
      const move = (label, to, aria) => {
        const b = document.createElement('button');
        b.textContent = label;
        b.title = b.ariaLabel = aria;
        b.onclick = () => { t.status = to; save(); render(); };
        meta.append(b);
      };
      if (i > 0) move('←', STATUSES[i - 1], 'Move back');
      if (i < 2) move('→', STATUSES[i + 1], 'Move forward');
      const del = document.createElement('button');
      del.textContent = '✕';
      del.className = 'del';
      del.title = del.ariaLabel = 'Delete task';
      del.onclick = () => { tasks = tasks.filter(x => x !== t); save(); render(); };
      meta.append(del);
      card.append(p, meta);
      list.append(card);
    });
  });
}

$('#filter').onchange = e => { filter = e.target.value; render(); };
$('#addBtn').onclick = () => { $('#form').reset(); if (filter) $('#form').assignee.value = filter; $('#dialog').showModal(); };
$('#cancel').onclick = () => $('#dialog').close();
$('#form').onsubmit = () => {
  const f = $('#form');
  const title = f.elements.title.value.trim(), assignee = f.elements.assignee.value.trim();
  if (!title || !assignee) return;
  tasks.push({ id: Date.now(), title, assignee, status: 'todo' });
  save(); render();
};

render();
