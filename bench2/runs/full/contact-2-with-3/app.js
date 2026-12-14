(() => {
  const $ = (id) => document.getElementById(id);
  const form = $("support-form");
  const topic = $("topic"), message = $("message"), email = $("email"), file = $("screenshot");
  const MAX_BYTES = 5 * 1024 * 1024;
  const DEFAULT_ETA = "within 1 business day";
  let previewUrl = null;

  function setError(input, errorEl, msg) {
    errorEl.hidden = !msg;
    if (msg) errorEl.textContent = msg;
    input.setAttribute("aria-invalid", msg ? "true" : "false");
    return !msg;
  }

  function currentEta() {
    return topic.selectedOptions[0]?.dataset.eta || DEFAULT_ETA;
  }

  topic.addEventListener("change", () => {
    $("eta").textContent = currentEta();
    if (topic.value) setError(topic, $("topic-error"), "");
  });

  message.addEventListener("input", () => {
    $("count").textContent = message.value.length;
  });

  function clearFile() {
    file.value = "";
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    $("preview").hidden = true;
    setError(file, $("file-error"), "");
  }

  file.addEventListener("change", () => {
    const f = file.files[0];
    if (!f) return clearFile();
    if (!f.type.startsWith("image/")) {
      clearFile();
      return setError(file, $("file-error"), "Please attach an image file.");
    }
    if (f.size > MAX_BYTES) {
      clearFile();
      return setError(file, $("file-error"), "That file is larger than 5 MB.");
    }
    setError(file, $("file-error"), "");
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(f);
    $("preview-img").src = previewUrl;
    $("preview").hidden = false;
  });
  $("remove-file").addEventListener("click", () => { clearFile(); file.focus(); });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const checks = [
      [topic, $("topic-error"), topic.value ? "" : "Please choose a topic."],
      [message, $("message-error"), message.value.trim().length >= 20 ? "" : "Please describe the problem in at least 20 characters."],
      [email, $("email-error"), email.validity.valid && email.value.trim() ? "" : "Please enter a valid email address."],
    ];
    let firstBad = null;
    for (const [input, el, msg] of checks) {
      if (!setError(input, el, msg) && !firstBad) firstBad = input;
    }
    if (firstBad) return firstBad.focus();

    // Replace with a real request, e.g. fetch("/api/support", { method: "POST", body: new FormData(form) })
    const btn = form.querySelector(".submit");
    btn.disabled = true;
    btn.textContent = "Sending…";
    setTimeout(() => {
      $("success-email").textContent = email.value.trim();
      $("success-eta").textContent = currentEta();
      form.hidden = true;
      $("response-time").hidden = true;
      $("success").hidden = false;
      $("success").focus();
    }, 600);
  });

  $("new-request").addEventListener("click", () => {
    form.reset();
    clearFile();
    $("count").textContent = "0";
    $("eta").textContent = DEFAULT_ETA;
    const btn = form.querySelector(".submit");
    btn.disabled = false;
    btn.textContent = "Submit request";
    $("success").hidden = true;
    form.hidden = false;
    $("response-time").hidden = false;
    topic.focus();
  });
})();
