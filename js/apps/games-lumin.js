/* ===== Bunni x Lumin: web games panel =====
 * The Lumin SDK loads the first time the Games app opens, never on page load.
 * Renders into #games-lumin and follows Bunni's saved light/dark mode.
 */
(function () {
  "use strict";

  var SDK_URL = "https://cdn.jsdelivr.net/gh/luminsdk/script@latest/lumin.min.js";
  var state = "idle"; // idle | loading | ready | error

  function theme() {
    return document.documentElement.getAttribute("data-mode") === "light" ? "light" : "dark";
  }

  function note(msg) {
    var n = document.getElementById("games-lumin-note");
    if (n) n.textContent = msg;
  }

  /* The SDK mounts its own host element (with a shadow root) and gives it its
   * default palette, which beats stylesheet rules. So we push Bunni's palette
   * in as INLINE custom properties on the mount and everything inside it —
   * inline always wins. Values are var() references into Bunni's theme, so
   * mode and accent changes keep flowing through with no extra work. */
  var LUMIN_VARS = {
    "--lumin-bg": "transparent",
    "--lumin-surface": "var(--sc-high)",
    "--lumin-surface-hover": "var(--sc-highest)",
    "--lumin-text": "var(--on-surface)",
    "--lumin-text-secondary": "var(--on-surface-var)",
    "--lumin-border": "var(--outline-var)",
    "--lumin-input-bg": "var(--sc-low)",
    "--lumin-input-border": "var(--outline-var)",
    "--lumin-accent": "var(--accent)",
    "--lumin-accent-hover": "color-mix(in oklab, var(--accent) 82%, #fff)",
    "--lumin-skeleton": "var(--sc-high)",
    "--lumin-skeleton-shine": "var(--sc-highest)"
  };

  function paint() {
    var host = document.getElementById("games-lumin");
    if (!host) return;
    var els = [host];
    var kids = host.querySelectorAll("*");
    for (var i = 0; i < kids.length; i++) els.push(kids[i]);
    for (var j = 0; j < els.length; j++) {
      for (var k in LUMIN_VARS) els[j].style.setProperty(k, LUMIN_VARS[k]);
    }
  }

  var painting = null;
  function watchMount() {
    var host = document.getElementById("games-lumin");
    if (!host || painting) return;
    var t = 0;
    painting = new MutationObserver(function () {
      clearTimeout(t);
      t = setTimeout(paint, 120);
    });
    painting.observe(host, { childList: true, subtree: true });
  }

  function boot() {
    if (state === "loading" || state === "ready") return;
    var host = document.getElementById("games-lumin");
    if (!host) return;
    state = "loading";
    note("Loading web games…");

    var s = document.createElement("script");
    s.src = SDK_URL;
    s.async = true;
    s.onload = function () {
      try {
        if (!window.Lumin || typeof window.Lumin.init !== "function") throw new Error("no sdk");
        window.Lumin.init({ container: "#games-lumin", theme: theme() });
        state = "ready";
        note("over 1,000 games ready to play btw.");
        watchMount();
        /* the SDK renders async (boot fetch, then mount), so repaint on a
           few beats to catch the mount whenever it lands */
        setTimeout(paint, 300);
        setTimeout(paint, 1200);
        setTimeout(paint, 3000);
        setTimeout(paint, 6000);
      } catch (e) {
        state = "error";
        note("Web games could not start. Reload the page to try again.");
      }
    };
    s.onerror = function () {
      state = "error";
      note("Web games could not load. Check your connection and reload.");
    };
    document.body.appendChild(s);
  }

  /* shell.js fires this every time an app opens, so nothing is fetched until Games is used */
  document.addEventListener("bunni-app-open", function (e) {
    if (e.detail === "games") boot();
  });
  if (window.BunniActiveApp === "games") boot();
})();
