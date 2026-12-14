// Keep FAQ to one open item at a time.
document.querySelectorAll('.faq details').forEach(function (d, _, all) {
  d.addEventListener('toggle', function () {
    if (d.open) all.forEach(function (o) { if (o !== d) o.open = false; });
  });
});
