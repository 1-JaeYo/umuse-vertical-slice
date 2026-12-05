// Renders one analysis (DATA) into `page`. Shared by the static build (template.html,
// inlined by scripts/build.py) and the local web app (web/static/index.html).
// IDENTITY is {artist, title} or null.
function renderReading(DATA, IDENTITY, page, { interactive = false } = {}) {
  // Every musical value comes from DATA. The browser view adds controls for inspecting it.
  const ROW_SECONDS = 15;
  const SHORT_SECTION_SECONDS = 10;
  // Documented bands of Essentia's multi-feature beat tracker (Zapata et al. 2012), as in CLAUDE.md.
  const BEAT_BANDS = [[1, "very low"], [1.5, "low"], [3.5, "good"], [Infinity, "excellent"]];
  const KEY_FIT_CAUTION = 0.5;

  const music = DATA.music, harmony = music.harmony, structure = music.structure, groove = music.groove;

  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "style") Object.assign(n.style, v); else n.setAttribute(k, v);
    }
    for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false)
      n.append(typeof k === "string" ? document.createTextNode(k) : k);
    return n;
  }
  const clock = s => { const r = Math.round(s); return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`; };
  const around = s => `around ${clock(s)}`;
  const list = xs => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
  const fixed = (x, d) => Number(x).toFixed(d);
  const chordLabel = c => c.degree + (c.detail || "") + (c.bass_degree ? `/${c.bass_degree}` : "");
  const isMinor = d => /^[b#]?[iv]+$/.test(d);
  const timeRange = (a, b) => `${clock(a)}–${clock(b)}`;
  const control = (label, cls = "reading-button", attrs = {}) =>
    el("button", { type: "button", class: cls, ...attrs }, label);
  function disclosure(label, content, open = false) {
    content.classList.add("disclosure-content");
    return el("details", { class: "reading-details", ...(open ? { open: "" } : {}) },
      el("summary", {}, label), content);
  }
  function appendSection(id, section) {
    section.id = `track-${id}`;
    if (interactive) {
      section.setAttribute("role", "tabpanel");
      section.setAttribute("aria-labelledby", `tab-${id}`);
      section.tabIndex = 0;
      section.hidden = id !== "chords";
      panels.set(id, section);
    }
    page.append(section);
  }
  let showChordTime;
  const panels = new Map();
  const tabs = new Map();
  let activeTab = "chords";
  if (interactive) page.classList.add("interactive-reading");
  function animateChange(node, keyframes, duration) {
    if (!interactive || !node.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const animation of node.getAnimations?.() || []) animation.cancel();
    node.animate(keyframes, { duration, easing: "cubic-bezier(.2,.8,.25,1)" });
  }

  // ---- timeline layout ------------------------------------------------------------------
  // Runs after the timeline is in the page, and again when its width changes. Nothing here
  // changes a time or a label: it only decides where a label that doesn't fit is drawn.
  const layouts = [];
  const measure = (() => {
    const ctx = document.createElement("canvas").getContext("2d");
    return (text, node) => { ctx.font = getComputedStyle(node).font; return ctx.measureText(text).width; };
  })();
  function placeInLanes(items, gap) {
    // items: [{left, width}] in order; returns the lane index for each, first lane that has room
    const ends = [];
    return items.map(it => {
      let lane = ends.findIndex(e => it.left >= e + gap);
      if (lane < 0) { lane = ends.length; ends.push(0); }
      ends[lane] = it.left + it.width;
      return lane;
    });
  }
  function layoutTimeline(rows) {
    const LANE = 24, GAP = 8, PAD = 12;
    for (const track of rows.querySelectorAll(".row-track")) {
      const blocks = track.querySelector(".blocks"), spill = track.querySelector(".spill");
      const marks = track.querySelector(".marks"), W = blocks.clientWidth;
      if (!W) continue;
      spill.replaceChildren();
      const out = [];
      for (const node of blocks.querySelectorAll(".chord")) {
        const text = node.dataset.label, held = node.dataset.held === "1";
        const left = node.offsetLeft, width = node.offsetWidth;
        node.replaceChildren(held ? el("span", { class: "held" }, text) : text);
        node.removeAttribute("aria-hidden");
        if (measure(text, node) + PAD <= width) continue;
        // too long for the block: keep the text for screen readers, draw it below
        node.replaceChildren(el("span", { class: "visually-hidden" }, text));
        const probe = el("span", { class: "spill-label" + (held ? " held" : "") }, text);
        spill.append(probe);
        const w = measure(text, probe);
        const x = Math.min(Math.max(left + width / 2 - w / 2, 0), Math.max(W - w, 0));
        out.push({ probe, centre: left + width / 2, left: x, width: w });
      }
      const lanes = placeInLanes(out, GAP);
      out.forEach((o, i) => {
        const top = 8 + lanes[i] * LANE;
        Object.assign(o.probe.style, { left: `${o.left}px`, top: `${top}px` });
        o.probe.setAttribute("aria-hidden", "true");
        spill.append(el("div", { class: "leader", "aria-hidden": "true",
          style: { left: `${o.centre}px`, top: "0px", height: `${top + 2}px` } }));
      });
      spill.style.height = out.length ? `${8 + (Math.max(...lanes) + 1) * LANE}px` : "0px";
      // run markers: their own lanes above the blocks, flipped to the left near the right edge
      const mk = [...marks.querySelectorAll(".loop-mark")].map(m => {
        const x = Number(m.dataset.at) * W, w = m.getBoundingClientRect().width;
        const flip = x + w > W;
        m.classList.toggle("flip", flip);
        return { m, left: flip ? Math.max(0, x - w) : x, width: w };
      }).sort((a, b) => a.left - b.left);
      const mlanes = placeInLanes(mk, GAP);
      const mh = mk.length ? (Math.max(...mlanes) + 1) * 20 : 0;
      marks.style.height = `${Math.max(mh, 6) + 6}px`;
      mk.forEach((o, i) => Object.assign(o.m.style, {
        left: `${o.left}px`, bottom: `${2 + mlanes[i] * 20}px` }));
    }
  }

  function unavailableBlock(title, reason) {
    return el("section", { class: "block" }, el("h2", {}, title), el("p", { class: "unavailable" }, reason));
  }

  // ---- header -------------------------------------------------------------------------
  const head = el("header", { class: "reading-header" },
    el("h1", {}, IDENTITY ? IDENTITY.title : `Track ${DATA.track.code}`),
    IDENTITY && IDENTITY.artist ? el("p", { class: "by" }, `by ${IDENTITY.artist}`) : null,
    el("p", { class: "meta" }, `${clock(DATA.track.duration_seconds)} long · analysed ${DATA.track.analysed_on}`));
  page.append(head);
  if (interactive) {
    const facts = el("dl", { class: "track-facts" });
    if (harmony.available) facts.append(el("div", {}, el("dt", {}, harmony.key_reading.ambiguous ? "Estimated key · alternative in Chords" : "Estimated key"),
      el("dd", {}, `${harmony.key} ${harmony.mode}`)));
    if (groove.available) facts.append(el("div", {}, el("dt", {}, "Estimated tempo"),
      el("dd", {}, `${Math.round(groove.bpm)} BPM`)));
    if (facts.childElementCount) head.append(facts);
  }
  if (DATA.track.kind === "sketch") head.append(el("p", { class: "hedge" },
    "This recording was marked as a short sketch or excerpt. The findings describe only the audio supplied. Reference-song matches were not run."));
  document.title = IDENTITY ? `${IDENTITY.title}: uMuse reading` : `Track ${DATA.track.code}: uMuse reading`;
  if (interactive) {
    const sections = [["chords", "Chords"], ["shape", "Structure"], ["tempo", "Tempo"],
      ["melody", "Melody"], ["matches", "Comparisons"]];
    const nav = el("div", { class: "reading-nav", role: "tablist", "aria-label": "Analysis sections" });
    for (const [index, [id, label]] of sections.entries()) {
      const tab = control(label, "reading-tab", { role: "tab", id: `tab-${id}`,
        "aria-controls": `track-${id}`, "aria-selected": String(id === activeTab),
        tabindex: id === activeTab ? "0" : "-1" });
      tab.addEventListener("click", () => selectTab(id));
      tab.addEventListener("keydown", event => {
        let next;
        if (event.key === "ArrowRight") next = (index + 1) % sections.length;
        else if (event.key === "ArrowLeft") next = (index + sections.length - 1) % sections.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = sections.length - 1;
        else return;
        event.preventDefault();
        selectTab(sections[next][0]);
      });
      tabs.set(id, tab);
      nav.append(tab);
    }
    page.append(nav);
  }

  function selectTab(id) {
    const next = panels.get(id);
    if (id !== activeTab) {
      // Return to the top of the workspace when leaving a scrolled panel.
      const offset = head.getBoundingClientRect().bottom;
      if (offset < 0) window.scrollBy({ top: offset, behavior: "instant" });
      panels.get(activeTab).hidden = true;
      tabs.get(activeTab).setAttribute("aria-selected", "false");
      tabs.get(activeTab).tabIndex = -1;
      activeTab = id;
      next.hidden = false;
      tabs.get(id).setAttribute("aria-selected", "true");
      tabs.get(id).tabIndex = 0;
      layouts.forEach(layout => layout());
      animateChange(next, [{ opacity: .55, transform: "translateX(8px)" },
        { opacity: 1, transform: "translateX(0)" }], 220);
    }
    tabs.get(id).focus({ preventScroll: true });
  }

  // ---- harmony ----------------------------------------------------------------------------
  function harmonyBlock() {
    if (!harmony.available) return unavailableBlock("The chords", harmony.reason_if_unavailable);
    const src = harmony.chord_source, [from, to] = src.covers_seconds;
    // chords for the whole track (local Essentia) or only a stretch of it (Moises free plan)
    const whole = from <= 0 && to >= DATA.track.duration_seconds - 1;
    const local = src.tool !== "Moises";  // Essentia or Chordino, run by uMuse
    const kr = harmony.key_reading, keyName = `${harmony.key} ${harmony.mode}`;
    const b = el("section", { class: "block harmony-block" }, el("h2", {}, "The chords"));

    if (harmony.loop) {
      const starts = harmony.loop.occurs_at_seconds;
      b.append(el("div", { class: "chord-motif" }, el("span", { class: "motif-label" }, "Repeating chord run"),
        el("div", { class: "motif-run", role: "img", "aria-label": harmony.loop.degrees.join(" then ") },
          harmony.loop.degrees.map(degree => el("span", { class: "motif-chord", "aria-hidden": "true" }, degree)))));
      const shown = starts.length > 8 ? [...starts.slice(0, 8).map(around), `${starts.length - 8} more times after that`]
                                      : starts.map(around);
      if (interactive) {
        const stamps = el("div", { class: "time-buttons" });
        for (const t of starts) {
          const button = control(clock(t), "reading-button time-button", { "aria-label": `Show chord run ${around(t)}` });
          button.addEventListener("click", () => {
            showChordTime(t);
            b.querySelector(".chord-browser-heading").focus({ preventScroll: true });
            b.querySelector(".chord-browser-heading").scrollIntoView({ block: "nearest" });
          });
          stamps.append(button);
        }
        b.append(disclosure(`Where it repeats · ${starts.length} appearances`, stamps));
      } else {
        b.append(el("p", {}, (whole ? "Across the song" : `In the stretch we could read (${clock(from)}–${clock(to)})`) +
          `, this run appears ${starts.length} times: ${list(shown)}.`));
      }
    }

    const keyInfo = el("div", { class: "key-info" });
    keyInfo.append(el("p", {}, `The chord numbers count from ${harmony.key}: I is the chord built on ${harmony.key}, ` +
      "IV the one built four notes up, and so on. Capitals are major chords, small letters minor."));
    // what points to a reading, in plain words, from key_reading (supported_by, most_heard, section_endings)
    const reasons = r => {
      const by = r.supported_by, out = [];
      const tests = by.filter(x => x.endsWith("key profile")).length;
      if (tests) out.push(`${tests === 3 ? "all three" : tests} key test${tests === 1 ? " points" : "s point"} there`);
      if (by.includes("key shown by Moises")) out.push("Moises shows it");
      if (by.includes("most-heard chord") && kr.most_heard)
        out.push(`the chord heard longest (${kr.most_heard.degree}) is its home chord`);
      if (by.includes("chord at most section endings") && kr.section_endings) {
        const home = r.relation === "primary" ? (harmony.mode === "major" ? "I" : "i")
                   : (harmony.mode === "major" ? "vi" : "III");
        const ends = kr.section_endings, n = ends.filter(e => e.degree === home).length;
        const last = ends[ends.length - 1];
        const atEnd = last && last.degree === home && last.at_seconds >= DATA.track.duration_seconds - 0.5;
        out.push(`${n} of the ${ends.length} sections end on its home chord (${home})` + (atEnd ? ", including the end of the song" : ""));
      }
      return list(out);
    };
    if (kr.ambiguous) {
      const primary = kr.readings.find(r => r.relation === "primary");
      for (const r of kr.readings.filter(x => x.relation !== "primary")) {
        keyInfo.append(el("p", {}, r.relation === "relative"
          ? `This reads as ${keyName}: ${reasons(primary)}. But ${r.key} ${r.mode} uses the same notes, and ` +
            `${reasons(r)}. The analysis can't separate the two.`
          : `This reads as ${keyName} (${reasons(primary)}), but part of the analysis points to ${r.key} ${r.mode} ` +
            `instead (${reasons(r)}); it disagrees with itself here.`));
      }
    } else {
      const by = kr.readings[0].supported_by;
      const tests = by.filter(s => s.endsWith("key profile")).length;
      const moises = by.includes("key shown by Moises");
      keyInfo.append(el("p", {}, `${tests === 3 ? "Three" : tests} separate key tests` +
        (moises ? " and the key Moises shows all" : " all") + ` read ${keyName}.`));
    }
    if (harmony.key_confidence < KEY_FIT_CAUTION)
      keyInfo.append(el("p", {}, "The notes point to this key only loosely, so treat it with caution."));
    if (kr.most_heard) {
      keyInfo.append(el("p", {}, `The chord heard longest ${whole ? "in the song" : `in the covered stretch (${timeRange(from, to)})`} is `,
        el("span", { class: "degrees" }, kr.most_heard.degree),
        `, about ${Math.round(kr.most_heard.seconds)} seconds in all.`));
    }

    // timeline: blocks are placed exactly by time; labels too long for their block are laid out after render
    const heading = el("h3", { class: "chord-browser-heading", ...(interactive ? { tabindex: "-1" } : {}) },
      interactive ? "Chord timeline" : `Every chord change, ${timeRange(from, to)}`);
    b.append(heading);
    b.append(el("div", { class: "chord-legend" },
      el("span", { class: "legend-major" }, "Major"), el("span", { class: "legend-minor" }, "Minor"),
      harmony.chord_changes.some(c => c.degree === "N") ? el("span", { class: "legend-none" }, "No clear chord") : null));
    const selection = el("p", { class: "chord-selection", role: "status", hidden: "" });
    const cue = el("span", { class: "chord-cue", "aria-hidden": "true" });
    const timeRows = [];
    const changes = harmony.chord_changes, rows = el("div", { class: "chord-rows" });
    for (let r0 = from; r0 < to; r0 += ROW_SECONDS) {
      const r1 = Math.min(r0 + ROW_SECONDS, to);
      const marks = el("div", { class: "marks" }), blocks = el("div", { class: "blocks" }), spill = el("div", { class: "spill" });
      changes.forEach((c, i) => {
        const end = i + 1 < changes.length ? changes[i + 1].at_seconds : to;
        const a = Math.max(c.at_seconds, r0), z = Math.min(end, r1);
        if (z <= a) return;
        const held = c.at_seconds < r0;   // carried over from the row before
        const text = held ? `(${chordLabel(c)})` : chordLabel(c);
        const kind = c.degree === "N" ? " none" : isMinor(c.degree) ? " minor" : "";
        blocks.append(el("div", { class: "chord" + kind, "data-label": text, "data-held": held ? "1" : "",
          style: { left: `${(a - r0) / ROW_SECONDS * 100}%`, width: `${(z - a) / ROW_SECONDS * 100}%` } },
          held ? el("span", { class: "held" }, text) : text));
      });
      for (const t of (harmony.loop ? harmony.loop.occurs_at_seconds : []))
        if (t >= r0 && t < r1) marks.append(el("div", { class: "loop-mark", "data-at": String((t - r0) / ROW_SECONDS) },
          `run appears around ${clock(t)}`));
      rows.append(el("div", { class: "chord-row" }, el("div", { class: "row-label" }, `${clock(r0)}–${clock(r1)}`),
        el("div", { class: "row-track" }, marks, blocks, spill)));
      timeRows.push({ start: r0, end: r1, blocks });
    }
    layouts.push(() => layoutTimeline(rows));
    const timelineRows = Array.from(rows.children || []);
    const rowsPerPage = 2;
    if (interactive) {
      const length = to - from;
      const pageCount = Math.ceil(timelineRows.length / rowsPerPage);
      const scrubber = el("input", { type: "range", min: String(from), max: String(to), step: "any", value: String(from),
        "aria-label": "Jump to a chord timestamp", "aria-valuetext": clock(from) });
      const scrubTime = el("span", { class: "scrub-time", "aria-hidden": "true" }, clock(from));
      const overview = el("div", { class: "scrub-overview", "aria-hidden": "true" });
      const windowBox = el("span", { class: "scrub-window" });
      changes.forEach((chord, i) => {
        const start = Math.max(from, chord.at_seconds);
        const end = Math.min(to, changes[i + 1]?.at_seconds ?? to);
        if (end <= start) return;
        const kind = chord.degree === "N" ? " gap" : isMinor(chord.degree) ? " minor" : " major";
        overview.append(el("span", { class: "scrub-segment" + kind, style: {
          left: `${(start - from) / length * 100}%`, width: `${(end - start) / length * 100}%` } }));
      });
      overview.append(windowBox);
      b.append(el("div", { class: "timeline-scrubber" },
        el("div", { class: "scrub-label" }, el("span", {}, "Jump to a chord"), scrubTime),
        el("div", { class: "scrub-track" }, overview, scrubber),
        el("div", { class: "scrub-label scrub-endpoints", "aria-hidden": "true" },
          el("span", {}, clock(from)), el("span", {}, clock(to)))));
      const jump = el("select", { "aria-label": "Chord timeline time range" });
      const status = el("span", { class: "visually-hidden", role: "status" });
      const prev = control("Previous"), next = control("Next");
      let current = -1;
      for (let i = 0; i < pageCount; i++) {
        const start = from + i * rowsPerPage * ROW_SECONDS;
        jump.append(el("option", { value: String(i) }, timeRange(start, Math.min(to, start + rowsPerPage * ROW_SECONDS))));
      }
      function selectWindow(index, focusFallback) {
        const previous = current;
        current = Math.max(0, Math.min(index, pageCount - 1));
        if (previous === current) return;
        jump.value = String(current);
        prev.disabled = current === 0;
        next.disabled = current === pageCount - 1;
        if (focusFallback?.disabled) jump.focus();
        timelineRows.forEach((row, i) => { row.hidden = Math.floor(i / rowsPerPage) !== current; });
        const windowStart = from + current * rowsPerPage * ROW_SECONDS;
        Object.assign(windowBox.style, { left: `${(windowStart - from) / length * 100}%`,
          width: `${Math.min(to - windowStart, rowsPerPage * ROW_SECONDS) / length * 100}%` });
        status.textContent = `Showing chords from ${jump.options[current].text}`;
        layoutTimeline(rows);
        if (previous >= 0) animateChange(rows, [
          { opacity: .62, transform: `translateX(${current > previous ? 14 : -14}px)` },
          { opacity: 1, transform: "translateX(0)" }], 270);
      }
      function jumpToWindow(index, focusFallback) {
        selectWindow(index, focusFallback);
        showChordTime(from + current * rowsPerPage * ROW_SECONDS);
      }
      prev.addEventListener("click", () => jumpToWindow(current - 1, prev));
      next.addEventListener("click", () => jumpToWindow(current + 1, next));
      jump.addEventListener("change", () => jumpToWindow(Number(jump.value)));
      showChordTime = (time, announce = true) => {
        const t = Math.max(from, Math.min(to, time));
        selectWindow(Math.floor((t - from) / (rowsPerPage * ROW_SECONDS)));
        scrubber.value = String(t);
        scrubber.setAttribute("aria-valuetext", `Around ${clock(t)}`);
        scrubTime.textContent = clock(t);
        highlightTime(t, announce);
      };
      scrubber.addEventListener("input", () => showChordTime(Number(scrubber.value), false));
      if (pageCount > 1) b.append(el("div", { class: "chord-window" }, prev, jump, next));
      b.append(status);
      selectWindow(0);
    }
    function highlightTime(t, announce) {
      const row = timeRows.find(r => t >= r.start && (t < r.end || (t === to && r.end === to)));
      if (!row) return;
      selection.hidden = !announce;
      if (announce) selection.textContent = `Looking around ${clock(t)}`;
      cue.style.left = `${(t - row.start) / ROW_SECONDS * 100}%`;
      if (cue.parentNode !== row.blocks) row.blocks.append(cue);
      if (announce) animateChange(cue, [{ opacity: .25, transform: "scaleY(.65)" },
        { opacity: 1, transform: "scaleY(1)" }], 320);
    }
    if (interactive) b.append(selection);
    b.append(rows);
    const kinds = [];
    const bass = changes.find(c => c.bass_degree);
    if (bass) kinds.push(`${bass.degree}/${bass.bass_degree} means the ${bass.degree} chord with ` +
      (bass.bass_degree === "I" ? "the key note (I)" : `the ${bass.bass_degree} note`) + " in the bass.");
    // one plain-language line for each kind of added note that actually appears
    const ADDED = { "7": "a seventh added", "maj7": "a major seventh added", "6": "a sixth added",
                    "dim": "a flattened fifth (diminished)", "aug": "a raised fifth (augmented)",
                    "7b5": "a seventh and a flattened fifth" };
    for (const [detail, words] of Object.entries(ADDED)) {
      const c = changes.find(x => x.detail === detail);
      if (c) kinds.push(`${c.degree}${detail} is the ${c.degree} chord with ${words}.`);
    }
    if (changes.some(c => c.degree === "N")) kinds.push("N marks a stretch where the software heard no clear chord.");
    keyInfo.append(el("p", { class: "note" }, "Block widths show how long the chords last. Parentheses mark a chord carried over from the previous row. Labels linked by a line belong to the block above."));
    if (kinds.length) keyInfo.append(el("p", { class: "note" }, kinds.join(" ")));
    if (interactive) b.append(disclosure(`Key and chord notation · ${keyName}`, keyInfo, kr.ambiguous || harmony.key_confidence < KEY_FIT_CAUTION));
    else b.append(el("h3", {}, `Key: ${keyName}`), keyInfo);
    if (src.beyond_coverage) b.append(el("p", {}, src.beyond_coverage));
    b.append(el("p", { class: "hedge" }, local
      ? `Chord estimates made by ${src.tool === "Chordino" ? "Chordino" : "the uMuse analysis"}; ` +
        "not checked by ear. A chord change can show up about a second after it happens."
      : `Chord estimates from ${src.tool}; not independently verified. Times are approximate.`));
    return b;
  }
  appendSection("chords", harmonyBlock());
  layouts.forEach(f => f());
  if (page._umuseResize) page._umuseResize.disconnect();   // a new reading replaces the last one's watcher
  if (window.ResizeObserver) {
    let lastWidth = 0;
    const ro = page._umuseResize = new ResizeObserver(entries => {
      const w = Math.round(entries[0].contentRect.width);
      if (w !== lastWidth) { lastWidth = w; layouts.forEach(f => f()); }
    });
    ro.observe(page);
  }

  // ---- structure --------------------------------------------------------------------------
  function structureBlock() {
    if (!structure.available) return unavailableBlock("The shape of the song", structure.reason_if_unavailable);
    const secs = structure.sections, dur = DATA.track.duration_seconds;
    const b = el("section", { class: "block" }, el("h2", {}, "The shape of the song"));
    if (secs.length === 1) {
      b.append(el("p", { class: "lead" }, "The software found no place to split your song, so it treats it as one section."));
    } else {
      b.append(el("p", { class: "lead" }, "The software split your song into ",
        el("span", { class: "figure" }, `${secs.length} sections`),
        " by listening for where the sound repeats and where it changes. It doesn't name them."));
    }

    const map = el("div", { class: "map", "aria-hidden": "true" });
    const spanStyle = (a, b) => ({ left: `${a / dur * 100}%`, width: `${(b - a) / dur * 100}%` });
    const bars = secs.map((s, i) => el("div", { class: "part" + (i === secs.length - 1 ? " last" : ""),
      style: spanStyle(s.start_seconds, s.end_seconds) },
      (s.end_seconds - s.start_seconds) / dur >= .05 ? String(i + 1) : ""));
    map.append(...bars);
    if (harmony.available) {
      const [f, t] = harmony.chord_source.covers_seconds;
      map.append(el("div", { class: "read", style: { left: `${f / dur * 100}%`, width: `${(t - f) / dur * 100}%` } },
        "chords read"));
    }
    const marks = el("div", { class: "return-marks" });
    map.append(marks);
    const marker = t => el("div", { class: "return", style: { left: `${t / dur * 100}%` } });
    b.append(map, el("div", { class: "map-endpoints", "aria-hidden": "true" }, el("span", {}, "0:00"), el("span", {}, clock(dur))));
    const describeSection = (s, i, withAction = false) => {
      const info = el("div", { class: "section-info" },
        el("h3", {}, `Section ${i + 1} · ${timeRange(s.start_seconds, s.end_seconds)}`));
      if (s.repeats.length && withAction) info.append(el("p", {}, "A similar opening appears again around"),
        el("ul", { class: "return-times", "aria-label": "Approximate return times" },
          s.repeats.map(t => el("li", {}, clock(t)))));
      else if (s.repeats.length) info.append(el("p", {}, `A similar opening appears again ${list(s.repeats.map(around))}.`));
      else if (secs.length === 1) info.append(el("p", {}, "The software had no later section in which to look for this opening."));
      else info.append(el("p", {}, "The software found no clear return of this opening in a later section."));
      if (s.chord_changes_per_beat) info.append(el("p", {}, `The chords change about once every ${fixed(1 / s.chord_changes_per_beat, 1)} beats in the covered audio.`));
      if (withAction && harmony.available) {
        const [start, end] = harmony.chord_source.covers_seconds;
        if (Math.max(start, s.start_seconds) < Math.min(end, s.end_seconds)) {
          const button = control("View chords here");
          button.addEventListener("click", () => {
            selectTab("chords");
            showChordTime(Math.max(start, s.start_seconds));
          });
          info.append(button);
        }
      }
      return info;
    };
    if (interactive && secs.length > 1) {
      const activeBand = el("div", { class: "section-active-band" });
      map.prepend(activeBand);
      const panel = el("div", { id: "section-inspector", class: "section-inspector", "aria-live": "polite" });
      const options = el("div", { class: "section-picker", role: "group", "aria-label": "Choose a detected section" });
      const buttons = secs.map((s, i) => {
        const button = control(String(i + 1), "reading-button", { "aria-label": `Section ${i + 1}, ${timeRange(s.start_seconds, s.end_seconds)}`,
          "aria-controls": "section-inspector" });
        button.addEventListener("click", () => selectSection(i));
        options.append(button);
        return button;
      });
      let activeSection = -1;
      function selectSection(index) {
        if (index === activeSection) return;
        activeSection = index;
        buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
        bars.forEach((bar, i) => bar.classList.toggle("selected", i === index));
        const s = secs[index];
        Object.assign(activeBand.style, spanStyle(s.start_seconds, s.end_seconds));
        marks.replaceChildren(...s.repeats.map((time, i) => {
          const dot = marker(time);
          dot.style.setProperty("--reveal-delay", `${Math.min(i, 10) * 24}ms`);
          return dot;
        }));
        panel.replaceChildren(describeSection(s, index, true));
        animateChange(panel.firstElementChild, [{ opacity: .48, transform: "translateY(7px)" },
          { opacity: 1, transform: "translateY(0)" }], 260);
      }
      b.append(el("p", { class: "note" }, "Choose a section to see its timing. Diamonds mark later appearances of its opening."),
        options, panel);
      selectSection(0);
    } else {
      marks.append(...secs.flatMap(s => s.repeats.map(marker)));
      for (const [i, s] of secs.entries()) b.append(describeSection(s, i));
    }
    if (harmony.available && harmony.loop) b.append(el("p", { class: "note" }, "The chord run can also repeat within a section."));
    const short = secs.filter(s => s.end_seconds - s.start_seconds < SHORT_SECTION_SECONDS).length;
    if (secs.length > 1) {
      b.append(el("p", { class: "hedge" }, "Where one section ends and the next begins is the software's estimate." +
        (short ? ` ${short} of the ${secs.length} sections ${short === 1 ? "is" : "are"} shorter than ${SHORT_SECTION_SECONDS} seconds, and some of them may belong together.` : "")));
    } else if (short) {
      b.append(el("p", { class: "hedge" }, `This section is shorter than ${SHORT_SECTION_SECONDS} seconds.`));
    }
    return b;
  }
  appendSection("shape", structureBlock());

  // ---- tempo ------------------------------------------------------------------------------
  function tempoBlock() {
    if (!groove.available) return unavailableBlock("Tempo", groove.reason_if_unavailable);
    const bc = groove.beat_confidence, band = BEAT_BANDS.find(([edge]) => bc.value < edge)[1];
    return el("section", { class: "block tempo-block" }, el("h2", {}, "Tempo"),
      el("p", { class: "tempo-figure" }, el("strong", {}, String(Math.round(groove.bpm))), " estimated beats per minute"),
      el("p", { class: "note" }, `The software rated how clearly it could follow the beat at ${fixed(bc.value, 1)} on its ` +
        `0–${fixed(bc.scale_max, 1)} scale. That is in the "${band}" band; ` +
        "above 3.5 counts as excellent, below 1 as very low."));
  }
  appendSection("tempo", tempoBlock());

  // ---- melody -----------------------------------------------------------------------------
  function melodyBlock() {
    const melody = music.melody;
    if (!melody.available) return unavailableBlock("Melody: not analysed yet", melody.reason_if_unavailable);
    const b = el("section", { class: "block melody" }, el("h2", {}, "The vocal melody"),
      el("p", { class: "hedge" }, "These are experimental estimates from a separated vocal recording. " +
        "They have not been checked by a musician. Breaths, backing vocals and instruments left in the recording can affect them."));
    const phraseClock = s => { const ticks = Math.round(s * 10);
      return `${Math.floor(ticks / 600)}:${fixed((ticks % 600) / 10, 1).padStart(4, "0")}`; };
    const trackLength = DATA.track.duration_seconds;
    const ribbon = el("div", { class: "phrase-ribbon", "aria-hidden": "true" });
    const phraseBars = melody.phrases.map(p => el("span", { style: {
      left: `${p.start_seconds / trackLength * 100}%`, width: `${(p.end_seconds - p.start_seconds) / trackLength * 100}%` } }));
    ribbon.append(...phraseBars);
    b.append(ribbon, el("div", { class: "map-endpoints", "aria-hidden": "true" },
      el("span", {}, "0:00"), el("span", {}, clock(trackLength))));
    for (const [index, p] of melody.phrases.entries()) {
      const seconds = p.end_seconds - p.start_seconds;
      const stamp = `Around ${phraseClock(p.start_seconds)}–${phraseClock(p.end_seconds)}`;
      const lines = el("ul", { class: "plain" });
      const feature = (name, value, words) => lines.append(el("li", {}, value.available
        ? words() : `${name}: not available. ${value.reason_if_unavailable}`));
      feature("Pitch span", p.range, () => `Pitch span: about ${fixed(p.range.span_semitones, 1)} semitones between the lowest and highest sustained notes the software kept. Twelve semitones make an octave.`);
      feature("Note density", p.density, () => `Note density: ${p.density.note_count} estimated sustained notes over ${fixed(seconds, 1)} seconds, about ${fixed(p.density.note_count / seconds, 1)} notes per second. The time includes gaps inside this phrase.`);
      feature("Phrase length", p.length, () => `Phrase length: about ${fixed(seconds, 1)} seconds.`);
      const directions = { rising: "mostly rises", falling: "mostly falls", level: "stays near one pitch", mixed: "rises and falls" };
      const directionSymbols = { rising: "↗", falling: "↘", level: "→", mixed: "↗↘" };
      feature("Pitch movement", p.contour, () => `Pitch movement: ${directions[p.contour.direction]}.`);
      if (interactive) {
        const metric = (label, feature, value, unit) => el("div", {}, el("dt", {}, label),
          feature.available
            ? el("dd", {}, el("strong", {}, value), el("span", {}, unit))
            : el("dd", { class: "metric-unavailable" }, feature.reason_if_unavailable));
        const metrics = el("dl", { class: "phrase-metrics" },
          metric("Pitch span", p.range, p.range.available ? fixed(p.range.span_semitones, 1) : "", "semitones"),
          metric("Note density", p.density, p.density.available ? fixed(p.density.note_count / seconds, 1) : "", "notes per second"),
          metric("Phrase length", p.length, fixed(seconds, 1), "seconds"));
        const detail = el("div", { class: "phrase-detail" }, metrics,
          p.density.available ? el("p", { class: "note" },
            `${p.density.note_count} estimated sustained notes. The time includes gaps inside this phrase.`) : null,
          p.contour.available ? null : el("p", { class: "note" }, `Pitch movement · ${p.contour.reason_if_unavailable}`));
        const details = disclosure(el("span", { class: "phrase-summary" },
          p.contour.available ? el("span", { class: "phrase-direction", "aria-hidden": "true" }, directionSymbols[p.contour.direction]) : null,
          el("span", {}, stamp), p.contour.available ? el("span", { class: "phrase-caption" }, directions[p.contour.direction]) : null),
          detail, index === 0);
        phraseBars[index].classList.toggle("is-open", details.open);
        details.addEventListener("toggle", () => phraseBars[index].classList.toggle("is-open", details.open));
        b.append(details);
      } else b.append(el("div", { class: "melody-phrase" }, el("h3", {}, stamp), lines));
    }
    return b;
  }
  appendSection("melody", melodyBlock());

  // ---- comparisons ------------------------------------------------------------------------
  function dimensionLine(name, d) {
    const panel = el("div", { class: "dimension" },
      el("p", { class: d.available ? "dim" : "dim off" }, el("strong", { class: "label" }, name),
        d.available ? ` ${fixed(d.score, 2)} · ${d.evidence}` : ` · ${d.reason_if_unavailable}`));
    if (d.available && interactive) {
      const intervals = [["Your track", d.this_track_seconds], ["Reference song", d.reference_seconds]];
      const longest = Math.max(...intervals.map(([, [a, b]]) => b - a));
      if (longest > 0) panel.append(el("div", { class: "match-excerpts" }, intervals.map(([label, [a, b]]) =>
        el("div", { class: "match-excerpt" }, el("span", {}, label),
          el("span", { class: "excerpt-track", "aria-hidden": "true" },
            el("span", { style: { width: `${(b - a) / longest * 100}%` } })),
          el("time", {}, `Around ${timeRange(a, b)}`)))));
    }
    return panel;
  }

  function comparisonsBlock() {
    const comp = DATA.comparisons, pc = DATA.population_context;
    const b = el("section", { class: "block comparison-block" }, el("h2", {}, "Matches in chord movement and section length"));
    if (!comp.available) b.append(el("p", { class: "unavailable" }, comp.reason_if_unavailable));
    if (comp.available) {
      b.append(el("p", {}, "Chords compares how far each chord root moves to the next, so the result holds in either key reading. " +
        "Shape compares the lengths of sections in order. Scores run from 0 to 1." +
        (interactive ? " Open a match to see where the patterns line up." : "")));
    }

    const groups = [
      { source: "McGill Billboard", prefix: "McGill Billboard", heading: basis => {
          const yrs = (basis || "").match(/(\d{4})–(\d{4})/);
          return `US chart songs${yrs ? `, ${yrs[1]}–${yrs[2]}` : ""} (McGill Billboard)`; } },
      { source: "Harmonix", prefix: "Harmonix Set", heading: () => "Western pop songs (Harmonix Set)" },
    ];
    for (const g of groups) {
      const matches = (comp.matches || []).filter(m => m.source === g.source);
      const stmts = pc.available ? pc.statements.filter(s => s.basis.startsWith(g.prefix)) : [];
      if (!matches.length && !stmts.length) continue;
      const box = el("div", { class: "corpus" }, el("h3", {}, g.heading(stmts.length ? stmts[0].basis : "")));
      if (stmts.length) box.append(el("p", { class: "note" }, stmts[0].basis));
      for (const s of stmts) box.append(el("p", {}, s.statement));
      for (const m of matches) {
        const artist = m.artist + (m.year ? `, charted ${m.year}` : "");
        const evidence = el("div", { class: "match-evidence" });
        if (m.overall_similarity !== undefined)
          evidence.append(el("p", {}, el("span", { class: "figure" }, `Overall ${fixed(m.overall_similarity, 2)}`),
            " on a 0–1 scale: the average of chords and shape."));
        evidence.append(dimensionLine("Chords", m.dimensions.harmony), dimensionLine("Shape", m.dimensions.structure));
        if (interactive) {
          const scores = [["Chords", m.dimensions.harmony], ["Shape", m.dimensions.structure]]
            .filter(([, dim]) => dim.available);
          box.append(disclosure(el("span", { class: "match-summary" },
            el("span", {}, el("strong", {}, m.title), el("span", { class: "who" }, artist)),
            el("span", { class: "match-scores" }, scores.map(([name, dim]) =>
              el("span", {}, `${name} ${fixed(dim.score, 2)}`)))), evidence));
        } else {
          box.append(el("div", { class: "match" }, el("h4", {}, m.title), el("p", { class: "who" }, artist), evidence));
        }
      }
      b.append(box);
    }
    return b;
  }
  appendSection("matches", comparisonsBlock());

  // ---- footer -----------------------------------------------------------------------------
  const src = harmony.available ? harmony.chord_source : null;
  const footer = el("footer", {}, src && src.tool !== "Essentia" && src.observed_on
    ? `Chords read from ${src.tool} on ${src.observed_on}. Key, tempo and sections from the uMuse analysis, run ${DATA.track.analysed_on}.`
    : src && src.tool === "Chordino"
      ? `Chords by Chordino; key, tempo and sections from the uMuse analysis, run ${DATA.track.analysed_on}.`
      : `Chords, key, tempo and sections from the uMuse analysis, run ${DATA.track.analysed_on}.`);
  const location = DATA.track.processing_location;
  if (location === "local") footer.append(el("p", {}, "This recording was analysed on this computer. Its uploaded copy and results are stored in the local private vault and analysis folders."));
  if (location === "hosted") footer.append(el("p", {}, "This recording was analysed on the hosted uMuse service. Its uploaded copy and results are stored on the service's private volume."));
  if (music.melody.available) {
    const m = music.melody.source;
    footer.append(el("p", {}, `Vocal separation: ${m.separator} ${m.separator_version}, ${m.model}. Pitch estimates: ${m.tool} ${m.version}.`));
  }
  page.append(footer);
}
