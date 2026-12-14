(() => {
  const MAX_BYTES = 5 * 1024 * 1024;
  const ETA = {
    connection: "within 4 business hours",
    wifi: "within 1 business day",
    setup: "within 1 business day",
    firmware: "within 1 business day",
    security: "within 4 business hours",
    hardware: "within 2 business days",
    billing: "within 2 business days",
    other: "within 2 business days",
  };
  const DEFAULT_ETA = "within 1 business day";

  const $ = (id) => document.getElementById(id);
  const form = $("support-form");
  const topic = $("topic"), desc = $("description"), email = $("email"), shot = $("screenshot");
  const preview = $("preview");

  const setError = (el, msg) => {
    const p = $(el.id + "-error");
    p.textContent = msg;
    p.hidden = !msg;
    el.setAttribute("aria-invalid", msg ? "true" : "false");
    return !msg;
  };

  const validators = {
    topic: () => setError(topic, topic.value ? "" : "Please choose a topic."),
    description: () => {
      const len = desc.value.trim().length;
      return setError(desc, len >= 20 ? "" : "Please describe the problem in at least 20 characters.");
    },
    screenshot: () => {
      const f = shot.files[0];
      if (!f) return setError(shot, "");
      if (!f.type.startsWith("image/")) return setError(shot, "Please attach an image file.");
      if (f.size > MAX_BYTES) return setError(shot, "That file is over 5 MB. Please choose a smaller one.");
      return setError(shot, "");
    },
    email: () => {
      const v = email.value.trim();
      if (!v) return setError(email, "Please enter your email address.");
      return setError(email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "Please enter a valid email, like name@example.com.");
    },
  };

  const etaText = () => ETA[topic.value] || DEFAULT_ETA;
  const updateEta = () => { $("eta").textContent = etaText(); };

  topic.addEventListener("change", () => { updateEta(); validators.topic(); });
  desc.addEventListener("blur", validators.description);
  email.addEventListener("blur", validators.email);

  shot.addEventListener("change", () => {
    if (preview.src) URL.revokeObjectURL(preview.src);
    preview.hidden = true;
    preview.removeAttribute("src");
    if (validators.screenshot() && shot.files[0]) {
      preview.src = URL.createObjectURL(shot.files[0]);
      preview.hidden = false;
    }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const order = ["topic", "description", "screenshot", "email"];
    const els = { topic, description: desc, screenshot: shot, email };
    const bad = order.filter((k) => !validators[k]());
    if (bad.length) { els[bad[0]].focus(); return; }

    const btn = $("submit");
    btn.disabled = true;
    btn.textContent = "Sending…";
    try {
      // Replace with your real endpoint:
      // await fetch("/api/support", { method: "POST", body: new FormData(form) });
      await new Promise((r) => setTimeout(r, 600));
      $("success-email").textContent = email.value.trim();
      $("success-eta").textContent = etaText();
      form.hidden = true;
      $("response-time").hidden = true;
      const s = $("success");
      s.hidden = false;
      s.focus();
    } catch (err) {
      setError(email, "Something went wrong sending your request. Please try again.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Send request";
    }
  });

  $("another").addEventListener("click", () => {
    form.reset();
    preview.hidden = true;
    Object.values(els2()).forEach((el) => setError(el, ""));
    updateEta();
    form.hidden = false;
    $("response-time").hidden = false;
    $("success").hidden = true;
    topic.focus();
  });

  function els2() { return { topic, desc, shot, email }; }
})();
