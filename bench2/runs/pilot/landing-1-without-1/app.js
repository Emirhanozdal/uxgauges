// Pre-order button scrolls to the form and focuses the email field.
document.querySelector('[data-preorder]').addEventListener('click', function () {
  setTimeout(function () { document.getElementById('email').focus({ preventScroll: true }); }, 400);
});

// Only one FAQ item open at a time.
var items = document.querySelectorAll('.faq details');
items.forEach(function (d) {
  d.addEventListener('toggle', function () {
    if (d.open) items.forEach(function (o) { if (o !== d) o.open = false; });
  });
});

// Demo form handler: validates and confirms locally. Wire to a backend before launch.
document.getElementById('form').addEventListener('submit', function (e) {
  e.preventDefault();
  var email = document.getElementById('email');
  var msg = document.getElementById('form-msg');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
    msg.textContent = 'Please enter a valid email address.';
    msg.className = 'form-msg error';
    email.focus();
    return;
  }
  msg.textContent = 'Thanks! Check your inbox to confirm your reservation.';
  msg.className = 'form-msg ok';
  email.value = '';
});
