(function () {
  var form = document.getElementById('newsletter');
  var input = document.getElementById('email');
  var msg = document.getElementById('form-msg');

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var value = input.value.trim();
    var ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

    input.classList.toggle('invalid', !ok);
    input.setAttribute('aria-invalid', String(!ok));

    if (!ok) {
      msg.textContent = 'Please enter a valid email address.';
      input.focus();
      return;
    }

    // Demo only: wire this up to your email service.
    msg.textContent = 'Thanks! Check your inbox to confirm your subscription.';
    form.reset();
  });

  input.addEventListener('input', function () {
    input.classList.remove('invalid');
    input.removeAttribute('aria-invalid');
  });
})();
