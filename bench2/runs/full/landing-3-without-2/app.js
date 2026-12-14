const btn = document.getElementById('copy');
const cmd = 'curl -fsSL https://fastgrep.dev/install.sh | sh';

btn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(cmd);
    btn.textContent = 'Copied!';
  } catch {
    btn.textContent = 'Press ⌘/Ctrl+C';
    const r = document.createRange();
    r.selectNodeContents(document.getElementById('install-cmd'));
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }
  setTimeout(() => (btn.textContent = 'Copy'), 2000);
});
