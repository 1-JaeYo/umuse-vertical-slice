// Upload one track, wait for the analysis, then draw the reading with renderReading().
// No progress figures or time estimates: the server sends nothing to base them on.
(function () {
  const MAX_BYTES = 200 * 1024 * 1024;
  const ALLOWED = [".mp3", ".wav", ".aif", ".aiff", ".flac", ".m4a"];

  const form = document.getElementById("upload");
  const fields = document.getElementById("fields");
  const fileInput = document.getElementById("audio");
  const fileError = document.getElementById("audio-error");
  const chosen = document.getElementById("audio-chosen");
  const status = document.getElementById("status");
  const errorBox = document.getElementById("error");
  const notice = document.getElementById("notice");
  const page = document.getElementById("page");
  const upload = document.querySelector(".upload-layout");
  const newAnalysis = document.getElementById("new-analysis");
  const art = document.querySelector(".record-art");
  const motionButton = art.querySelector(".record-motion");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let recordPaused = false;
  function clearRecordTilt() {
    art.style.removeProperty("--tilt-x");
    art.style.removeProperty("--tilt-y");
  }
  function updateRecordMotion() {
    const playing = !motion.matches && !recordPaused;
    art.classList.toggle("is-running", playing);
    motionButton.hidden = motion.matches;
    const action = playing ? "Pause vinyl animation" : "Resume vinyl animation";
    motionButton.setAttribute("aria-label", action);
    motionButton.title = action;
    if (!playing) clearRecordTilt();
  }
  art.classList.add("motion-ready");
  motionButton.addEventListener("click", () => {
    recordPaused = !recordPaused;
    updateRecordMotion();
  });
  motion.addEventListener("change", updateRecordMotion);
  updateRecordMotion();
  art.addEventListener("pointermove", event => {
    if (!art.classList.contains("is-running") || event.pointerType === "touch") return;
    const rect = art.getBoundingClientRect();
    art.style.setProperty("--tilt-x", `${(0.5 - (event.clientY - rect.top) / rect.height) * 7}deg`);
    art.style.setProperty("--tilt-y", `${((event.clientX - rect.left) / rect.width - 0.5) * 10}deg`);
  }, { passive: true });
  art.addEventListener("pointerleave", clearRecordTilt);
  let droppedFile;
  const selectedFile = () => droppedFile || fileInput.files[0];

  function setFieldError(message) {
    fileError.textContent = message || "";
    fileError.hidden = !message;
    fileInput.setAttribute("aria-invalid", message ? "true" : "false");
    fileInput.closest(".file-well").classList.toggle("invalid", !!message);   // the drawn outline turns coral
  }

  function checkFile() {
    const f = selectedFile();
    if (!f) return "Choose an audio file first.";
    const ext = f.name.slice(f.name.lastIndexOf(".")).toLowerCase();
    if (!ALLOWED.includes(ext)) return `“${f.name}” isn't a file type the analysis can read. Choose an MP3, WAV, AIFF, FLAC or M4A file.`;
    if (f.size === 0) return `“${f.name}” is empty. Choose the file again.`;
    if (f.size > MAX_BYTES) return `“${f.name}” is larger than 200 MB. Export a shorter or compressed version.`;
    return null;
  }

  function showError(err) {
    errorBox.replaceChildren();
    const strong = document.createElement("strong");
    strong.textContent = err.message;
    const action = document.createElement("p");
    action.textContent = err.action;
    errorBox.append(strong, action);
    if (err.details && err.details.length) {
      const ul = document.createElement("ul");
      for (const d of err.details) { const li = document.createElement("li"); li.textContent = d; ul.append(li); }
      errorBox.append(ul);
    }
    errorBox.hidden = false;
    errorBox.focus();
  }

  function setBusy(on) {
    fields.disabled = on;  // stops a second submission while one is running
    status.hidden = !on;
    form.setAttribute("aria-busy", on ? "true" : "false");
    // The button stays lit and says what it is doing; the status line below still announces it.
    const ctaLabel = form.querySelector(".cta-label");
    if (ctaLabel) ctaLabel.textContent = on ? "Analyzing" : "Analyze";
  }

  function showChosen() {
    const f = selectedFile();
    well.classList.toggle("has-file", !!f);
    chosen.hidden = !f;
    chosen.textContent = f ? `Selected: ${f.name} (${(f.size / 1048576).toFixed(1)} MB)` : "";
  }

  function showReadingView() {
    document.body.classList.add("session");
    upload.hidden = true;
    newAnalysis.hidden = false;
  }

  // hovering the file input highlights the drawn Choose File outline (CSS can't reach it from the pseudo-button)
  const well = fileInput.closest(".file-well");
  const dropHint = well.querySelector(".drop-hint");
  fileInput.addEventListener("mouseenter", () => well.classList.add("choose-hover"));
  fileInput.addEventListener("mouseleave", () => well.classList.remove("choose-hover"));

  fileInput.addEventListener("change", () => {
    droppedFile = undefined;
    showChosen();
    setFieldError(selectedFile() ? checkFile() : null);
  });
  if ("DataTransfer" in window) {
    dropHint.hidden = false;
    well.addEventListener("dragover", event => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = fields.disabled ? "none" : "copy";
      well.classList.toggle("dragging", !fields.disabled);
    });
    well.addEventListener("dragleave", event => {
      if (!well.contains(event.relatedTarget)) well.classList.remove("dragging");
    });
    well.addEventListener("drop", event => {
      event.preventDefault();
      well.classList.remove("dragging");
      if (fields.disabled) return;
      const files = event.dataTransfer.files;
      if (files.length !== 1) {
        setFieldError("Drop one audio file at a time.");
        return;
      }
      fileInput.value = "";
      droppedFile = files[0];
      showChosen();
      setFieldError(checkFile());
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (fields.disabled) return;
    errorBox.hidden = true;
    const invalid = checkFile();
    setFieldError(invalid);
    if (invalid) { fileInput.focus(); return; }

    const body = new FormData(form);  // read before disabling: disabled fields aren't submitted
    if (droppedFile) body.set("audio", droppedFile);
    setBusy(true);
    notice.hidden = true;
    page.replaceChildren();
    try {
      const response = await fetch("/analyze", { method: "POST", body });
      let payload = null;
      try { payload = await response.json(); } catch (_) { /* not JSON: handled below */ }
      if (!response.ok || !payload || payload.error) {
        showError(payload && payload.error ? payload.error : {
          message: `The app answered with an error (${response.status}).`,
          action: "Try again. If it keeps happening, contact the researcher." });
        return;
      }
      if (payload.existing) {
        notice.textContent = `This file was already in your vault as ${payload.code}, so it was analysed again ` +
          "under that code. Its stored title and artist were kept.";
        notice.hidden = false;
      }
      // The server already saved the result. Make its URL reloadable without resubmitting audio.
      history.replaceState(null, "", `/reading/${payload.code}`);
      showReadingView();
      form.reset();
      droppedFile = undefined;
      showChosen();
      renderReading(payload.data, payload.identity, page, { interactive: true });
      const title = page.querySelector("h1");
      title?.setAttribute("tabindex", "-1");
      title?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    } catch (_) {
      showError({ message: "The app didn't respond.",
                  action: "Check your connection and try again. If it keeps happening, contact the researcher." });
    } finally {
      setBusy(false);
    }
  });

  // Opening a saved reading or reloading the current result uses the validated GET endpoint.
  const savedReading = location.pathname.match(/^\/reading\/(p\d{2,})\/?$/);
  if (savedReading) {
    showReadingView();
    const loading = document.createElement("p");
    loading.setAttribute("role", "status");
    loading.textContent = "Loading saved analysis…";
    page.append(loading);
    fetch(`/results/${savedReading[1]}`)
      .then(r => r.json().catch(() => null).then(payload => ({ ok: r.ok, status: r.status, payload })))
      .then(({ ok, status, payload }) => {
        if (!ok || !payload || payload.error) {
          const err = payload && payload.error ? payload.error :
            { message: `The app answered with an error (${status}).`, action: "Contact the researcher." };
          const box = document.createElement("div");
          box.className = "error-banner";
          box.setAttribute("role", "alert");
          page.replaceChildren(box);
          const strong = document.createElement("strong");
          strong.textContent = err.message;
          const action = document.createElement("p");
          action.textContent = err.action;
          box.append(strong, action);
          for (const d of err.details || []) { const p = document.createElement("p"); p.textContent = d; box.append(p); }
          return;
        }
        loading.remove();
        renderReading(payload.data, payload.identity, page, { interactive: true });
      })
      .catch(() => {
        page.textContent = "The app didn't respond. Check your connection and reload. If it keeps happening, contact the researcher.";
      });
  }
})();
