/* ===== Bunni motion: Material 3 Expressive shapes, ripples, springs =====
 * - builds the M3 shape set (cookie, flower, burst...) as CSS clip-paths
 * - the morphing loading indicator on the first onboarding screen
 * - ink ripples on every button
 * - app windows grow out of the tile you tapped and shrink back into it
 * - mode / accent changes sweep across the screen from where you clicked
 * - background shapes drift with the mouse
 */
(function () {
  "use strict";

  var root = document.documentElement;
  var P = window.BunniPrefs;
  function reduced() { return P ? P.reduced() : (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); }
  function pref(k) { return P ? P.get(k) : true; }
  function lite() { return document.documentElement.getAttribute("data-lite") === "on"; }
  var N = 144; /* every shape uses the same number of points, so any two can morph into each other */

  function polar(fn, norm) {
    var pts = [], i, t, r, max = 0, raw = [];
    for (i = 0; i < N; i++) { t = (i / N) * Math.PI * 2 - Math.PI / 2; r = fn(t); raw.push([t, r]); if (r > max) max = r; }
    for (i = 0; i < N; i++) {
      t = raw[i][0]; r = raw[i][1] / (norm || max) * 50;
      pts.push((50 + r * Math.cos(t)).toFixed(2) + "% " + (50 + r * Math.sin(t)).toFixed(2) + "%");
    }
    return "polygon(" + pts.join(",") + ")";
  }
  function lobes(k, a) { return function (t) { return 1 + a * Math.cos(k * t); }; }
  function sharp(k, a) { return function (t) { return 1 + a * Math.pow(Math.abs(Math.cos(k * t / 2)), 6) * 2 - a; }; }
  function oval(w, h) { return function (t) { return 1 / Math.sqrt(Math.pow(Math.cos(t) / w, 2) + Math.pow(Math.sin(t) / h, 2)); }; }

  var SHAPES = {
    circle:  polar(function () { return 1; }),
    cookie4: polar(lobes(4, 0.13)),
    cookie6: polar(lobes(6, 0.09)),
    cookie9: polar(lobes(9, 0.065)),
    cookie12: polar(lobes(12, 0.045)),
    flower8: polar(lobes(8, 0.16)),
    pentagon: polar(lobes(5, 0.11)),
    clover: polar(function (t) { return 1 + 0.22 * Math.abs(Math.cos(2 * t)); }),
    burst:  polar(sharp(12, 0.14)),
    sunny:  polar(sharp(8, 0.09)),
    oval:   polar(oval(1, 0.74)),
    /* rounded square (superellipse): lets a square-ish icon morph into a cookie without passing through a hard square */
    squircle: polar(function (t) { return Math.pow(Math.pow(Math.abs(Math.cos(t)), 5) + Math.pow(Math.abs(Math.sin(t)), 5), -1 / 5); }, 1)
  };
  Object.keys(SHAPES).forEach(function (k) { root.style.setProperty("--" + k, SHAPES[k]); });

  /* loading indicator: soft burst → cookie → pentagon → clover → oval → sunny → ... */
  var seq = ["burst", "cookie9", "pentagon", "clover", "oval", "sunny", "cookie4", "burst"];
  var css = "@keyframes loaderMorph{" + seq.map(function (s, i) {
    return (i / (seq.length - 1) * 100).toFixed(2) + "%{clip-path:" + SHAPES[s] + "}";
  }).join("") + "}";
  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  /* onboarding card: a different corner shape per step */
  window.BunniShapes = { list: ["cookie9", "flower8", "clover", "sunny", "pentagon"], get: function (k) { return SHAPES[k]; } };

  /* ---------- ripples ---------- */
  var RIPPLE = ".btn, .pill-btn, .chip, .icon-btn, .sc-btn .sc-ico, .opt, .lang, .dd-item, .dd-trigger, .seg-btn, .game-pick, .br-tab, .br-newtab, .nt-q, .sr-item, .mq-item, .chip-pick, .app-home, .invite-card, .ob-discord, .mr-main, .mx-shape, .ai-sug, .ai-send, .mp-mini-btn, .dc-poll-opt, .dc-poll-close";
  var lastPt = { x: innerWidth / 2, y: innerHeight / 2 };
  document.addEventListener("pointerdown", function (e) {
    lastPt = { x: e.clientX, y: e.clientY };
    var el = e.target.closest && e.target.closest(RIPPLE);
    if (!el && e.target.closest) { var sb = e.target.closest(".sc-btn"); if (sb) el = sb.querySelector(".sc-ico"); }
    if (!el || reduced() || !pref("ripples")) return;
    var r = el.getBoundingClientRect();
    var size = Math.hypot(Math.max(e.clientX - r.left, r.right - e.clientX), Math.max(e.clientY - r.top, r.bottom - e.clientY)) * 2;
    el.classList.add("rippling");
    var s = document.createElement("span");
    s.className = "ripple";
    s.style.width = s.style.height = size + "px";
    s.style.left = (e.clientX - r.left - size / 2) + "px";
    s.style.top = (e.clientY - r.top - size / 2) + "px";
    el.appendChild(s);
    function done() {
      s.classList.add("fade");
      setTimeout(function () { s.remove(); }, 700);
      removeEventListener("pointerup", done); removeEventListener("pointercancel", done);
    }
    addEventListener("pointerup", done); addEventListener("pointercancel", done);
  }, true);

  /* ---------- app open / close (container transform from the tapped point) ---------- */
  var current = "home";
  document.addEventListener("bunni-app-open", function (e) {
    var id = e.detail, prev = current;
    current = id;
    if (reduced() || pref("appAnim") === "none") return;
    /* Lite mode: the circle reveal repaints the whole screen every frame, so use a quick fade instead */
    if (pref("appAnim") === "fade" || lite()) {
      var fs = id !== "home" && document.querySelector('section.app[data-app="' + id + '"]');
      if (fs) { fs.classList.remove("app-fade"); void fs.offsetWidth; fs.classList.add("app-fade"); setTimeout(function () { fs.classList.remove("app-fade"); }, 600); }
      return;
    }
    var ox = lastPt.x + "px", oy = lastPt.y + "px";
    if (id !== "home") {
      var sec = document.querySelector('section.app[data-app="' + id + '"]');
      if (!sec) return;
      sec.style.setProperty("--ox", ox); sec.style.setProperty("--oy", oy);
      sec.classList.remove("app-enter"); void sec.offsetWidth; sec.classList.add("app-enter");
      setTimeout(function () { sec.classList.remove("app-enter"); }, 900);
    } else if (prev !== "home") {
      var old = document.querySelector('section.app[data-app="' + prev + '"]');
      /* shrink back into the tile that opened it, if it is on screen */
      var tile = document.querySelector('.sc[data-sc="' + prev + '"] .sc-ico');
      if (!tile || !tile.getClientRects().length) tile = document.querySelector('.tb-app[data-app="' + prev + '"]');
      if (tile) { var tr = tile.getBoundingClientRect(); ox = (tr.left + tr.width / 2) + "px"; oy = (tr.top + tr.height / 2) + "px"; }
      if (old) {
        old.style.setProperty("--ox", ox); old.style.setProperty("--oy", oy);
        old.classList.add("app-leave");
        setTimeout(function () { old.classList.remove("app-leave"); }, 460);
      }
      var desk = document.getElementById("desktop");
      desk.classList.remove("home-back"); void desk.offsetWidth; desk.classList.add("home-back");
    }
  });

  /* ---------- theme sweep (View Transitions API; plain switch where unsupported) ---------- */
  window.BunniSweep = function (fn) {
    if (reduced() || lite() || !pref("sweep") || !document.startViewTransition) return fn();
    root.style.setProperty("--vx", lastPt.x + "px");
    root.style.setProperty("--vy", lastPt.y + "px");
    document.startViewTransition(fn);
  };

  /* ---------- animation speed (Settings → Motion): scale every CSS animation + transition ---------- */
  function rate() { return Math.max(.25, (pref("motionSpeed") || 100) / 100); }
  function speedUp(e) {
    var r = rate(); if (r === 1 || !e.target.getAnimations) return;
    e.target.getAnimations().forEach(function (a) { if (a.playbackRate !== r) a.playbackRate = r; });
  }
  ["animationstart", "transitionrun"].forEach(function (ev) { document.addEventListener(ev, speedUp, true); });
  window.BunniMotion = { lite: lite, reduced: reduced, rate: rate, lastPoint: function () { return lastPt; } };

  /* ---------- background parallax + logo boing ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    var shapes = document.querySelectorAll(".bg-shape");
    if (shapes.length) {
      var raf = 0, mx = 0, my = 0;
      addEventListener("pointermove", function (e) {
        if (reduced() || lite() || !pref("parallax") || window.BunniActiveApp !== "home") return;
        mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5;
        if (raf) return;
        raf = requestAnimationFrame(function () {
          raf = 0;
          Array.prototype.forEach.call(shapes, function (s) {
            var d = +s.getAttribute("data-depth") || 20;
            s.style.transform = "translate(" + (mx * d).toFixed(1) + "px," + (my * d).toFixed(1) + "px)";
          });
        });
      });
    }
    /* Dots / Gradient: pointer-driven only, independent of automatic Lite.
       CSS does the short smoothing; no animation loop runs while idle. */
    var wall = document.getElementById("bg-shapes");
    var wallRaf = 0, wallX = 0, wallY = 0;
    var wallPointer = matchMedia("(hover: hover) and (pointer: fine)");
    var wallReduce = matchMedia("(prefers-reduced-motion: reduce)");
    function wallEnabled() {
      var kind = P && P.get("wallpaper");
      return wall && (kind === "dots" || kind === "mesh") &&
        !reduced() && P.get("perf") !== "on" && pref("parallax") &&
        !wallReduce.matches && wallPointer.matches && !document.hidden &&
        window.BunniActiveApp === "home";
    }
    addEventListener("pointermove", function (e) {
      if (!wallEnabled() || e.pointerType === "touch") return;
      var mesh = P.get("wallpaper") === "mesh";
      var x = Math.max(-.5, Math.min(.5, e.clientX / innerWidth - .5));
      var y = Math.max(-.5, Math.min(.5, e.clientY / innerHeight - .5));
      wallX = x * (mesh ? Math.min(180, innerWidth * .16) : 64);
      wallY = y * (mesh ? Math.min(140, innerHeight * .16) : 64);
      if (wallRaf) return;
      wallRaf = requestAnimationFrame(function () {
        wallRaf = 0;
        if (!wallEnabled()) return;
        wall.style.setProperty("--wall-x", wallX.toFixed(1) + "px");
        wall.style.setProperty("--wall-y", wallY.toFixed(1) + "px");
      });
    });

    var logo = document.getElementById("logo-wrap");
    if (logo) logo.addEventListener("click", function () {
      logo.classList.remove("boing"); void logo.offsetWidth; logo.classList.add("boing");
    });
  });
})();
