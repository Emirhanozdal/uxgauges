(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Year
  $('#year').textContent = new Date().getFullYear();

  // Mobile nav
  const toggle = $('.nav-toggle');
  const nav = $('#nav');
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  });
  $$('#nav a').forEach(a => a.addEventListener('click', () => {
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  }));

  // Schedule filter
  const rows = $$('#schedule-body tr');
  $$('.chip').forEach(chip => chip.addEventListener('click', () => {
    $$('.chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    const day = chip.dataset.day;
    rows.forEach(r => { r.hidden = day !== 'all' && r.dataset.day !== day; });
  }));

  // Highlight today's opening hours
  const todayLi = $(`#hours li[data-d="${new Date().getDay()}"]`);
  if (todayLi) todayLi.classList.add('today');

  // Sign-up dialog
  const dialog = $('#signup');
  const form = $('#signup-form');
  const success = $('#success');
  const error = $('#form-error');
  const select = $('#class-select');

  select.innerHTML = '<option value="">Any class — surprise me</option>' +
    [...new Set(rows.map(r => r.children[2].textContent))]
      .map(c => `<option>${c}</option>`).join('');

  function openDialog() {
    form.hidden = false;
    success.hidden = true;
    error.textContent = '';
    form.reset();
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }
  const closeDialog = () => (dialog.close ? dialog.close() : dialog.removeAttribute('open'));

  $('#open-signup').addEventListener('click', openDialog);
  $('#cancel').addEventListener('click', closeDialog);
  $('#close-success').addEventListener('click', closeDialog);
  dialog.addEventListener('click', e => { if (e.target === dialog) closeDialog(); });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = form.name.value.trim();
    const email = form.email.value.trim();
    if (!name) { error.textContent = 'Please enter your name.'; form.name.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      error.textContent = 'Please enter a valid email address.'; form.email.focus(); return;
    }
    // Demo only: replace with a real fetch() to your booking backend.
    form.hidden = true;
    success.hidden = false;
    $('#success-msg').textContent =
      `Thanks, ${name}! We'll email ${email} to confirm your free ` +
      (form.class.value || 'first') + ' class.';
  });
})();
