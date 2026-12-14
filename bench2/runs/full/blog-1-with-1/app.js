(function () {
  var form = document.getElementById('newsletter-form');
  var email = document.getElementById('email');
  var msg = document.getElementById('nl-msg');

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var value = email.value.trim();
    var valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    if (!valid) {
      email.setAttribute('aria-invalid', 'true');
      msg.className = 'msg error';
      msg.textContent = 'Please enter a valid email address, like you@example.com.';
      email.focus();
      return;
    }
    email.removeAttribute('aria-invalid');
    msg.className = 'msg ok';
    msg.textContent = 'Thanks! Check your inbox to confirm your subscription.';
    form.reset();
  });
})();
