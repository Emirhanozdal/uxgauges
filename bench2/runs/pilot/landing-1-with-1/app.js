// Keep FAQ to one open item at a time.
document.querySelectorAll('.faq-list details').forEach((item, _, all) => {
  item.addEventListener('toggle', () => {
    if (item.open) all.forEach(other => { if (other !== item) other.open = false; });
  });
});
