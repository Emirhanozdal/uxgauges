(function () {
  var form = document.getElementById('preorder-form-el');
  var input = document.getElementById('email');
  var msg = document.getElementById('form-msg');

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var value = input.value.trim();
    var valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    input.setAttribute('aria-invalid', String(!valid));
    msg.className = valid ? 'ok' : 'error';
    if (!valid) {
      msg.textContent = 'Please enter a valid email address.';
      input.focus();
      return;
    }
    // Demo only: wire this up to your backend or email provider.
    msg.textContent = "You're on the list! We'll email you when pre-orders open.";
    form.reset();
  });

  // Hero CTA scrolls to the form and focuses the email field.
  document.getElementById('preorder').addEventListener('click', function () {
    setTimeout(function () { input.focus({ preventScroll: true }); }, 400);
  });
  document.querySelectorAll('a[href="#preorder"]').forEach(function (a) {
    a.setAttribute('href', '#preorder-form');
  });
})();
