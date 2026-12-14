(function () {
  var form = document.getElementById('newsletter');
  var email = document.getElementById('email');
  var status = document.getElementById('status');

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var value = email.value.trim();
    var valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

    if (!valid) {
      email.setAttribute('aria-invalid', 'true');
      status.textContent = 'Please enter a valid email address.';
      email.focus();
      return;
    }
    email.removeAttribute('aria-invalid');
    // Demo only: replace with a real request to your mailing-list provider.
    status.textContent = 'Thanks! Check your inbox to confirm.';
    form.reset();
  });
})();
