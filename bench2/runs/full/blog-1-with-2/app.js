(function () {
  var form = document.getElementById('newsletter-form');
  var input = document.getElementById('email');
  var msg = document.getElementById('nl-msg');

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var value = input.value.trim();
    var valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    msg.className = 'msg';
    if (!valid) {
      input.setAttribute('aria-invalid', 'true');
      msg.textContent = 'Please enter a valid email address, like you@example.com.';
      msg.classList.add('error');
      input.focus();
      return;
    }
    input.removeAttribute('aria-invalid');
    msg.textContent = 'Thanks! Check your inbox to confirm your subscription.';
    msg.classList.add('ok');
    form.reset();
  });
})();
