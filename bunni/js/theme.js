/* ===== Bunni theme: dark / light mode + accent colour ===== */
(function () {
  "use strict";

  var ACCENTS = [
    { id: "pink",   name: "Pink",   c: "#ff4d8d" },
    { id: "rose",   name: "Rose",   c: "#e11d48" },
    { id: "orange", name: "Orange", c: "#ff8a3d" },
    { id: "amber",  name: "Amber",  c: "#f5b301" },
    { id: "mint",   name: "Mint",   c: "#10b981" },
    { id: "sky",    name: "Sky",    c: "#0ea5e9" },
    { id: "violet", name: "Violet", c: "#8b5cf6" },
    { id: "cyan",   name: "Cyan",   c: "#22d3ee" }
  ];

  var root = document.documentElement;
  function read(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var state = {
    mode: read("bunni-mode", (window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches) ? "light" : "dark"),
    accent: read("bunni-accent", "#ff4d8d")
  };

  /* readable text colour on top of the accent */
  function inkFor(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    if (!m) return "#fff";
    var n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    var l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return l > 0.62 ? "#14101a" : "#ffffff";
  }

  var sysLight = window.matchMedia ? matchMedia("(prefers-color-scheme: light)") : null;
  function followsSystem() { return !!(window.BunniPrefs && window.BunniPrefs.get("followSystem")); }
  function apply(preview) {
    if (followsSystem() && sysLight) state.mode = sysLight.matches ? "light" : "dark";
    root.setAttribute("data-mode", state.mode);
    root.style.setProperty("--accent", state.accent);
    root.style.setProperty("--accent-ink", inkFor(state.accent));
    if (!preview) { store("bunni-mode", state.mode); store("bunni-accent", state.accent); }
    document.dispatchEvent(new CustomEvent("bunni-theme"));
  }

  /* Build a picker (mode toggle on top, accents underneath, custom option) inside `host`. */
  function renderPicker(host, opts) {
    opts = opts || {};
    var T = window.BunniI18n ? window.BunniI18n.t : function (k) { return k; };
    host.innerHTML = "";
    host.classList.add("theme-picker");

    var modes = document.createElement("div");
    modes.className = "seg";
    ["dark", "light"].forEach(function (m) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "seg-btn" + (state.mode === m ? " on" : "");
      b.innerHTML = '<span class="seg-ico">' + (m === "dark" ? "☾" : "☀") + '</span><span data-i18n="' + m + '">' + T(m) + "</span>";
      b.addEventListener("click", function () {
        if (state.mode === m && !followsSystem()) return;
        if (followsSystem()) window.BunniPrefs.set("followSystem", false);
        sweep(function () { state.mode = m; apply(); sync(); });
      });
      b.setAttribute("data-mode-btn", m);
      modes.appendChild(b);
    });
    host.appendChild(modes);

    var lab = document.createElement("p");
    lab.className = "picker-label";
    lab.setAttribute("data-i18n", "accent");
    lab.textContent = T("accent");
    host.appendChild(lab);

    var grid = document.createElement("div");
    grid.className = "accent-grid";
    ACCENTS.forEach(function (a) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "accent-dot";
      b.title = a.name;
      b.setAttribute("aria-label", a.name);
      b.style.setProperty("--dot", a.c);
      b.setAttribute("data-accent", a.c);
      b.style.setProperty("--n", grid.children.length);
      b.addEventListener("click", function () { sweep(function () { state.accent = a.c; apply(); sync(); }); });
      grid.appendChild(b);
    });

    var custom = document.createElement("label");
    custom.className = "accent-dot accent-custom";
    custom.title = "Custom";
    custom.style.setProperty("--n", ACCENTS.length);
    custom.innerHTML = '<input type="color" aria-label="Custom accent"><span class="accent-plus">+</span>';
    var inp = custom.querySelector("input");
    inp.value = state.accent;
    inp.addEventListener("input", function () { state.accent = inp.value; apply(); sync(); });
    grid.appendChild(custom);
    var customLab = document.createElement("span");
    customLab.className = "accent-custom-label";
    customLab.setAttribute("data-i18n", "custom");
    customLab.textContent = T("custom");
    grid.appendChild(customLab);
    host.appendChild(grid);

    function sync() {
      Array.prototype.forEach.call(host.querySelectorAll("[data-mode-btn]"), function (b) {
        b.classList.toggle("on", b.getAttribute("data-mode-btn") === state.mode);
      });
      var preset = false;
      Array.prototype.forEach.call(grid.querySelectorAll("[data-accent]"), function (b) {
        var on = b.getAttribute("data-accent").toLowerCase() === state.accent.toLowerCase();
        if (on) preset = true;
        b.classList.toggle("on", on);
      });
      custom.classList.toggle("on", !preset);
      if (!preset) custom.style.setProperty("--dot", state.accent);
    }
    sync();
    document.addEventListener("bunni-theme", sync);
  }

  function sweep(fn) { if (window.BunniSweep) window.BunniSweep(fn); else fn(); }

  apply(true);
  if (sysLight && sysLight.addEventListener) sysLight.addEventListener("change", function () { if (followsSystem()) sweep(function () { apply(); }); });
  if (window.BunniPrefs) window.BunniPrefs.on(function (k) { if (k === "followSystem" || k === "*") apply(); });
  window.BunniTheme = {
    ACCENTS: ACCENTS, setMode: function (m) { if (followsSystem()) window.BunniPrefs.set("followSystem", false); sweep(function () { state.mode = m; apply(); }); },
    setAccent: function (c) { sweep(function () { state.accent = c; apply(); }); },
    renderPicker: renderPicker,
    get: function () { return { mode: state.mode, accent: state.accent }; },
    save: function () { apply(); }
  };
})();
