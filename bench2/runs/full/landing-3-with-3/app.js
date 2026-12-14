const btn = document.getElementById('copy');
btn.addEventListener('click', async () => {
  const text = document.getElementById(btn.dataset.target).textContent;
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = 'Copied!';
  } catch {
    btn.textContent = 'Press Ctrl+C';
    const r = document.createRange();
    r.selectNodeContents(document.getElementById(btn.dataset.target));
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }
  setTimeout(() => (btn.textContent = 'Copy'), 2000);
});
