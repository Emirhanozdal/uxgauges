const btn = document.getElementById('copy');
const cmd = 'curl -fsSL https://fastgrep.example.com/install.sh | sh';

btn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(cmd);
    btn.textContent = 'Copied!';
  } catch {
    btn.textContent = 'Press Ctrl+C';
  }
  setTimeout(() => (btn.textContent = 'Copy'), 1800);
});
