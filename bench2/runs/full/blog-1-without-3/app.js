(function () {
  var form = document.getElementById('newsletter');
  var input = document.getElementById('email');
  var msg = document.getElementById('nl-msg');
  var valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var value = input.value.trim();
    if (!valid.test(value)) {
      input.classList.add('invalid');
      input.setAttribute('aria-invalid', 'true');
      msg.textContent = 'Please enter a valid email address.';
      input.focus();
      return;
    }
    input.classList.remove('invalid');
    input.removeAttribute('aria-invalid');
    // Demo only: wire this up to your email provider.
    msg.textContent = 'Thanks! Check your inbox to confirm your subscription.';
    form.reset();
  });
})();
