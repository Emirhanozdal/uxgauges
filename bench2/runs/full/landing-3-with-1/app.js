(function () {
  var btn = document.getElementById('copy');
  var cmd = document.getElementById('install-cmd');
  if (!btn || !cmd) return;
  btn.addEventListener('click', function () {
    var text = cmd.textContent;
    var done = function (msg) {
      btn.textContent = msg;
      setTimeout(function () { btn.textContent = 'Copy'; }, 2000);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { done('Copied!'); },
        function () { done('Press ⌘/Ctrl+C'); }
      );
    } else {
      var range = document.createRange();
      range.selectNodeContents(cmd);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      done('Press ⌘/Ctrl+C');
    }
  });
})();
