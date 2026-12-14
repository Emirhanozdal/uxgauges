(function () {
  var form = document.getElementById('newsletter-form');
  var input = document.getElementById('nl-email');
  var message = document.getElementById('nl-message');

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var email = input.value.trim();
    var valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    input.classList.toggle('invalid', !valid);
    if (!valid) {
      message.textContent = 'Please enter a valid email address.';
      input.focus();
      return;
    }

    // Demo only: connect this to your email service here.
    message.textContent = 'Thanks for subscribing! Check your inbox to confirm.';
    form.reset();
  });
})();
