/*
 * Admin panel: open index.html#admin (or ?admin), press A or click the gear.
 * Fully client-side: edits are saved in THIS browser (localStorage + IndexedDB).
 * To publish, use "Export my-portrait.js" and deploy it with the site.
 */
(() => {
  "use strict";
  const A = window.ASCII;
  if (!A) return;
  const isAdmin = () => /admin/.test(location.search + location.hash) || location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const $ = (tag, props = {}, kids = []) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

  const PRESETS = { Classic: "  .:-~=+*?!7%8@0", Blocks: " ░▒▓█", Binary: "  01", Dots: "  .:oO0@", Minimal: "  .-+#@" };
  const COLORS = ["original", "rgb", "mono", "green", "amber", "cyan"];
  // [group, label, path, min, max, step, rebuild?]
  const SL = [
    ["Look", "Character size", "cfg.charSize", 6, 16, 0.5, 1],
    ["Look", "Glow (bloom)", "cfg.bloom", 0, 1.5, 0.05, 0],
    ["Look", "Film grain", "cfg.grain", 0, 3, 0.1, 0],
    ["Look", "Reveal seconds", "cfg.reveal", 1, 8, 0.1, 1],
    ["Motion", "Breathing", "cfg.breath", 0, 3, 0.1, 0],
    ["Motion", "Blink rate", "cfg.blink", 0, 3, 0.1, 0],
    ["Motion", "Hair wind strength", "cfg.windK", 0, 3, 0.1, 0],
    ["Motion", "Wind X", "wind.x", -1, 1, 0.05, 0],
    ["Motion", "Wind Y", "wind.y", -1, 1, 0.05, 0],
    ["Face oval", "Centre X", "face.x", 0, 1, 0.005, 1],
    ["Face oval", "Centre Y", "face.y", 0, 1, 0.005, 1],
    ["Face oval", "Width", "face.w", 0.05, 0.6, 0.005, 1],
    ["Face oval", "Height", "face.h", 0.05, 0.6, 0.005, 1],
  ];

  // ---- storage: settings in localStorage, the photo in IndexedDB (too big for localStorage) ----
  const idb = (mode, val) => new Promise((ok, no) => {
    const o = indexedDB.open("ascii-portrait", 1);
    o.onupgradeneeded = () => o.result.createObjectStore("k");
    o.onerror = no;
    o.onsuccess = () => {
      const s = o.result.transaction("k", mode === "get" ? "readonly" : "readwrite").objectStore("k");
      const q = mode === "get" ? s.get("photo") : s.put(val, "photo");
      q.onsuccess = () => ok(q.result); q.onerror = no;
    };
  });
  let dirty = false, timer, savedSrc = "";
  const save = () => {
    dirty = true; clearTimeout(timer);
    timer = setTimeout(() => {
      try { localStorage.setItem("ascii-admin", JSON.stringify({ cfg: A.cfg, settings: A.settings })); } catch {}
      if (A.src && A.src !== savedSrc) { savedSrc = A.src; idb("put", A.src).catch(() => {}); }
    }, 400);
  };
  window.addEventListener("drop", () => { dirty = true; });
  A.onLoad = () => { if (dirty) save(); if (!panel.hidden) render(); };

  // Restore this browser's saved version (works for the owner on the plain page too).
  (async () => {
    let d = null; try { d = JSON.parse(localStorage.getItem("ascii-admin")); } catch {}
    if (!d) return;
    Object.assign(A.cfg, d.cfg);
    const photo = await idb("get").catch(() => null);
    if (photo) { document.getElementById("welcome").hidden = true; savedSrc = photo; A.load(photo, d.settings); }
    else if (d.settings) A.settings = d.settings;
    else A.apply(true);
  })();

  // ---- panel ----
  const ensure = () => { const s = A.settings; s.wind = s.wind || { x: 1, y: 0 }; s.face = s.face || { x: 0.5, y: 0.42, w: 0.18, h: 0.28 }; return s; };
  const get = (path) => { const [a, b] = path.split("."); return a === "cfg" ? A.cfg[b] : ensure()[a][b]; };
  const set = (path, v) => { const [a, b] = path.split("."); (a === "cfg" ? A.cfg : ensure()[a])[b] = v; };
  const dl = (name, text, type) => { $("a", { download: name, href: URL.createObjectURL(new Blob([text], { type })) }).click(); };

  const panel = $("aside", { id: "admin", hidden: true });
  const btn = $("button", { id: "adminBtn", textContent: "⚙ Studio", title: "Admin panel (A)", hidden: !isAdmin() });
  const toggle = () => { panel.hidden = !panel.hidden; if (!panel.hidden) render(); };
  btn.onclick = toggle;
  window.addEventListener("keydown", (e) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (isAdmin() && k === "a") toggle();
    if (!panel.hidden && (k === "t" || k === "k")) setTimeout(render, 0);
  });
  document.body.append(btn, panel);
  window.addEventListener("hashchange", () => { btn.hidden = !isAdmin(); if (btn.hidden) panel.hidden = true; });

  function render() {
    panel.textContent = "";
    panel.append($("h2", { textContent: "ASCII Portrait Studio" }));
    let grp = "";
    for (const [g, label, path, min, max, step, rebuild] of SL) {
      if (g !== grp) { grp = g; panel.append($("h3", { textContent: g })); }
      const val = $("b", { textContent: get(path) });
      const input = $("input", { type: "range", min, max, step, value: get(path) });
      input.oninput = () => { set(path, +input.value); val.textContent = input.value; A.apply(!!rebuild); save(); };
      panel.append($("label", {}, [label, val, input]));
    }

    panel.append($("h3", { textContent: "Style" }));
    const sel = (label, opts, cur, fn) => {
      const s = $("select");
      opts.forEach((o) => s.append($("option", { value: o, textContent: o, selected: o === cur })));
      s.onchange = () => { fn(s.value); save(); };
      panel.append($("label", {}, [label, s]));
    };
    const ramp = $("input", { type: "text", value: A.cfg.ramp, title: "Characters from light to dense (start with a space)" });
    ramp.onchange = () => { if (ramp.value.length > 1) { A.cfg.ramp = ramp.value; A.apply(false); save(); } };
    sel("Theme", ["dark", "paper", "terminal", "hacker"], A.theme, (v) => { A.theme = v; });
    sel("Colour", COLORS, A.cfg.color, (v) => { A.cfg.color = v; A.apply(false); });
    sel("Characters", [...Object.keys(PRESETS), "Custom"], Object.keys(PRESETS).find((k) => PRESETS[k] === A.cfg.ramp) || "Custom",
      (v) => { if (PRESETS[v]) { A.cfg.ramp = PRESETS[v]; ramp.value = PRESETS[v]; A.apply(false); } });
    panel.append($("label", {}, ["Custom ramp", ramp]));

    const row = $("div", { className: "row" });
    const b = (t, fn) => row.append($("button", { textContent: t, onclick: fn }));
    const file = $("input", { type: "file", accept: "image/*", hidden: true, onchange: () => { dirty = true; A.loadFile(file.files[0]); } });
    const imp = $("input", { type: "file", accept: ".json", hidden: true, onchange: async () => {
      try {
        const d = JSON.parse(await imp.files[0].text());
        Object.assign(A.cfg, d.cfg); A.settings = d.settings; dirty = true;
        if (d.photo) { document.getElementById("welcome").hidden = true; A.load(d.photo, d.settings); }
        render(); save();
      } catch { alert("That file isn't a valid project export."); }
    } });
    b("Change photo", () => file.click());
    b("Calibrate eyes", () => A.key("c"));
    b("Debug shapes", () => A.key("d"));
    b("Replay intro", () => A.key("r"));
    b("Save PNG", () => A.key("s"));
    b("Export project", () => dl("ascii-portrait-project.json", JSON.stringify({ cfg: A.cfg, settings: A.settings, photo: A.src }), "application/json"));
    b("Import project", () => imp.click());
    b("Export my-portrait.js", () => dl("my-portrait.js",
      `window.PORTRAIT_SETTINGS = ${JSON.stringify(A.settings, null, 2)};\nwindow.PORTRAIT_PARAMS = ${JSON.stringify(A.cfg)};\nwindow.PORTRAIT_SRC = ${JSON.stringify(A.src)};\n`, "text/javascript"));
    b("Reset saved", () => { if (confirm("Clear everything saved in this browser?")) { localStorage.removeItem("ascii-admin"); idb("put", "").finally(() => location.reload()); } });
    panel.append(row, file, imp, $("p", { className: "note", textContent: "Changes save automatically in this browser only. To publish, export my-portrait.js and put it next to index.html on your host." }));
  }
})();
