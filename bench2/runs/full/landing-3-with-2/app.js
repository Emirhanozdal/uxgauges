document.getElementById('copy').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const text = document.getElementById(btn.dataset.target).textContent;
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = 'Copied!';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(document.getElementById(btn.dataset.target));
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    btn.textContent = 'Press ⌘/Ctrl+C';
  }
  setTimeout(() => (btn.textContent = 'Copy'), 2000);
});
