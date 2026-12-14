const btn = document.getElementById('copy');
const cmd = document.getElementById('install-cmd');

btn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(cmd.textContent);
    btn.textContent = 'Copied!';
  } catch {
    btn.textContent = 'Press Ctrl+C';
  }
  setTimeout(() => (btn.textContent = 'Copy'), 1800);
});
