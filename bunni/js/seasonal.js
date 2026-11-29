/* ===== Bunni seasonal effects =====
 * Leaves, snow, turkeys, Halloween candy or New Year confetti drifting across the screen.
 * Settings → Appearance → Seasonal effects (Auto picks by date; or pick one; or Off).
 *
 * Built to be light on school Chromebooks:
 *  - one <canvas>, nothing in the page layout, never catches clicks (pointer-events: none)
 *  - every shape is drawn once into a small picture, then only copied each frame
 *  - Lite mode: a third as many pieces, 24 frames a second, no fireworks
 *  - reduced motion (or Animations → Off): one still frame, no movement
 *  - stops completely while the tab is hidden, while Games is open, and (by default) in apps
 */
(function () {
  "use strict";

  var P = window.BunniPrefs;
  if (!P) return;
  var root = document.documentElement;

  /* ---------- which season is it? ---------- */
  function thanksgiving(y) { /* US: 4th Thursday of November */
    var d = new Date(y, 10, 1), first = (4 - d.getDay() + 7) % 7 + 1;
    return new Date(y, 10, first + 21);
  }
  function dayDiff(a, b) { return Math.round((a - b) / 864e5); }
  function autoTheme(now) {
    now = now || new Date();
    var y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
    var today = new Date(y, now.getMonth(), d);
    if ((m === 12 && d === 31) || (m === 1 && d <= 2)) return "newyear";
    if ((m === 10 && d >= 20) || (m === 11 && d === 1)) return "halloween";
    var tg = dayDiff(today, thanksgiving(y));
    if (m === 11 && tg >= -6 && tg <= 2) return "turkey";
    if ((m === 9 && d >= 22) || m === 10 || m === 11) return "leaves";
    if (m === 12 || m === 1 || m === 2) return "snow";
    return "";
  }
  var NAMES = { leaves: "Falling leaves", snow: "Snow", turkey: "Turkeys", halloween: "Halloween candy", newyear: "New Year confetti" };
  function current() {
    var v = P.get("fx");
    if (v === "off") return "";
    if (v === "auto" || !NAMES[v]) return autoTheme();
    return v;
  }

  /* ---------- sprites (drawn once) ---------- */
  var S = 48; /* sprite size in px */
  function sprite(draw) {
    var c = document.createElement("canvas"); c.width = c.height = S;
    var g = c.getContext("2d"); g.translate(S / 2, S / 2); draw(g); return c;
  }
  function leaf(col, vein) {
    return sprite(function (g) {
      g.rotate(-0.5);
      g.fillStyle = col; g.beginPath();
      g.moveTo(0, -20); g.bezierCurveTo(14, -12, 15, 8, 0, 18); g.bezierCurveTo(-15, 8, -14, -12, 0, -20); g.fill();
      g.strokeStyle = vein; g.lineWidth = 1.6; g.lineCap = "round"; g.beginPath();
      g.moveTo(0, -16); g.lineTo(0, 22); g.moveTo(0, -4); g.lineTo(7, -9); g.moveTo(0, -4); g.lineTo(-7, -9);
      g.moveTo(0, 5); g.lineTo(8, 0); g.moveTo(0, 5); g.lineTo(-8, 0); g.stroke();
    });
  }
  function maple(col, vein) {
    return sprite(function (g) {
      g.fillStyle = col; g.beginPath();
      var pts = [[0,-21],[4,-11],[11,-15],[9,-5],[19,-6],[13,2],[17,6],[7,7],[8,14],[1,9],[0,15],[-1,9],[-8,14],[-7,7],[-17,6],[-13,2],[-19,-6],[-9,-5],[-11,-15],[-4,-11]];
      g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); g.fill();
      g.strokeStyle = vein; g.lineWidth = 1.5; g.lineCap = "round"; g.beginPath(); g.moveTo(0, -12); g.lineTo(0, 21); g.stroke();
    });
  }
  function flake(col) {
    return sprite(function (g) {
      g.strokeStyle = col; g.lineWidth = 2.4; g.lineCap = "round";
      for (var i = 0; i < 6; i++) {
        g.save(); g.rotate(i * Math.PI / 3); g.beginPath();
        g.moveTo(0, 0); g.lineTo(0, -18); g.moveTo(0, -10); g.lineTo(5, -15); g.moveTo(0, -10); g.lineTo(-5, -15); g.stroke(); g.restore();
      }
    });
  }
  function dot(col) {
    return sprite(function (g) {
      var r = g.createRadialGradient(0, 0, 0, 0, 0, 12); r.addColorStop(0, col); r.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = r; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill();
    });
  }
  function turkey() {
    return sprite(function (g) {
      var fan = ["#c0392b", "#e67e22", "#f1c40f", "#e67e22", "#c0392b", "#8e44ad"];
      for (var i = 0; i < 7; i++) {
        g.save(); g.rotate(-1.35 + i * 0.45); g.fillStyle = fan[i % fan.length];
        g.beginPath(); g.ellipse(0, -13, 5, 11, 0, 0, 7); g.fill(); g.restore();
      }
      g.fillStyle = "#7b4a24"; g.beginPath(); g.ellipse(0, 4, 11, 12, 0, 0, 7); g.fill();
      g.fillStyle = "#9a6334"; g.beginPath(); g.arc(0, -7, 6.5, 0, 7); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(-2.4, -8.5, 2, 0, 7); g.arc(2.4, -8.5, 2, 0, 7); g.fill();
      g.fillStyle = "#111"; g.beginPath(); g.arc(-2.2, -8.3, 1, 0, 7); g.arc(2.6, -8.3, 1, 0, 7); g.fill();
      g.fillStyle = "#f5b021"; g.beginPath(); g.moveTo(-2.5, -5.5); g.lineTo(2.5, -5.5); g.lineTo(0, -1.5); g.fill();
      g.fillStyle = "#d63031"; g.beginPath(); g.ellipse(1.6, -1.5, 1.5, 3, 0, 0, 7); g.fill();
      g.strokeStyle = "#f5b021"; g.lineWidth = 2; g.lineCap = "round"; g.beginPath();
      g.moveTo(-4, 15); g.lineTo(-5, 20); g.moveTo(4, 15); g.lineTo(5, 20); g.stroke();
    });
  }
  function candy(a, b) {
    return sprite(function (g) {
      g.rotate(-0.4); g.fillStyle = a;
      g.beginPath(); g.moveTo(-9, 0); g.lineTo(-19, -8); g.lineTo(-19, 8); g.fill();
      g.beginPath(); g.moveTo(9, 0); g.lineTo(19, -8); g.lineTo(19, 8); g.fill();
      g.beginPath(); g.ellipse(0, 0, 11, 8, 0, 0, 7); g.fill();
      g.save(); g.clip(); g.strokeStyle = b; g.lineWidth = 3;
      for (var x = -14; x < 14; x += 7) { g.beginPath(); g.moveTo(x, -9); g.lineTo(x + 8, 9); g.stroke(); }
      g.restore();
    });
  }
  function lolly(a) {
    return sprite(function (g) {
      g.strokeStyle = "#f2efe9"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(0, 4); g.lineTo(0, 22); g.stroke();
      g.fillStyle = a; g.beginPath(); g.arc(0, -6, 13, 0, 7); g.fill();
      g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 2.6; g.beginPath();
      for (var t = 0; t < 14; t += 0.3) { var r = t * 0.85; g.lineTo(Math.cos(t) * r, -6 + Math.sin(t) * r); } g.stroke();
    });
  }
  function pumpkin() {
    return sprite(function (g) {
      g.fillStyle = "#e8741c";
      [[-8, 9], [8, 9], [0, 11]].forEach(function (p) { g.beginPath(); g.ellipse(p[0], 3, p[1], 14, 0, 0, 7); g.fill(); });
      g.strokeStyle = "rgba(120,50,0,.35)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-4, -10); g.quadraticCurveTo(-7, 3, -4, 16); g.moveTo(4, -10); g.quadraticCurveTo(7, 3, 4, 16); g.stroke();
      g.fillStyle = "#3f7d20"; g.beginPath(); g.moveTo(-2, -10); g.lineTo(3, -10); g.lineTo(4, -18); g.lineTo(0, -17); g.fill();
      g.fillStyle = "#3a1d00";
      g.beginPath(); g.moveTo(-8, -1); g.lineTo(-3, -1); g.lineTo(-5.5, -6); g.fill();
      g.beginPath(); g.moveTo(8, -1); g.lineTo(3, -1); g.lineTo(5.5, -6); g.fill();
      g.beginPath(); g.moveTo(-9, 5); g.lineTo(9, 5); g.quadraticCurveTo(0, 15, -9, 5); g.fill();
    });
  }
  function candyCorn() {
    return sprite(function (g) {
      g.beginPath(); g.moveTo(0, -18); g.quadraticCurveTo(11, 8, 10, 14); g.quadraticCurveTo(0, 18, -10, 14); g.quadraticCurveTo(-11, 8, 0, -18); g.closePath();
      g.save(); g.clip();
      g.fillStyle = "#fbf6e8"; g.fillRect(-14, -20, 28, 14);
      g.fillStyle = "#f59f1d"; g.fillRect(-14, -6, 28, 11);
      g.fillStyle = "#f6d32d"; g.fillRect(-14, 5, 28, 14);
      g.restore();
    });
  }
  function confetti(col) {
    return sprite(function (g) { g.fillStyle = col; g.fillRect(-4, -9, 8, 18); });
  }
  function star(col) {
    return sprite(function (g) {
      g.fillStyle = col; g.beginPath();
      for (var i = 0; i < 8; i++) { var r = i % 2 ? 5 : 17, a = i * Math.PI / 4; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); }
      g.closePath(); g.fill();
    });
  }

  function accentCols() {
    var cs = getComputedStyle(root);
    return ["--primary", "--tert", "--sec-hue"].map(function (v) { return (cs.getPropertyValue(v) || "").trim(); }).filter(Boolean);
  }

  /* each theme: a list of sprites, plus how its pieces move */
  var THEMES = {
    leaves: function () {
      return { kinds: [leaf("#d9622b", "#9c3d12"), leaf("#e9a23b", "#a4631a"), maple("#c4372b", "#7d1e16"), maple("#e07b24", "#99470f"), leaf("#b8862f", "#7a5617")],
        size: [22, 38], fall: [0.35, 0.8], sway: 1.4, spin: 0.025, density: 1 };
    },
    snow: function () {
      /* white on dark themes; a soft icy blue on light ones so it still shows */
      var light = root.getAttribute("data-mode") === "light";
      var w = light ? "rgba(120,160,210,.9)" : "#ffffff", f1 = light ? "rgba(96,140,200,.95)" : "rgba(255,255,255,.95)", f2 = light ? "rgba(130,120,210,.9)" : "rgba(214,232,255,.95)";
      return { kinds: [dot(w), dot(w), dot(w), flake(f1), flake(f2)],
        size: [10, 26], fall: [0.25, 0.7], sway: 0.8, spin: 0.01, density: 1.4 };
    },
    turkey: function () {
      return { kinds: [turkey(), turkey(), leaf("#d9622b", "#9c3d12"), maple("#e07b24", "#99470f"), leaf("#e9a23b", "#a4631a")],
        size: [28, 46], fall: [0.35, 0.7], sway: 1.1, spin: 0.012, density: 0.8 };
    },
    halloween: function () {
      return { kinds: [candy("#ff7a1a", "#ffd23f"), candy("#8e44ad", "#d7b8f3"), candy("#2ecc71", "#c7f5d9"), lolly("#ff4f9a"), lolly("#ff8c1a"), pumpkin(), candyCorn(), candyCorn()],
        size: [22, 38], fall: [0.4, 0.85], sway: 0.9, spin: 0.03, density: 0.9 };
    },
    newyear: function () {
      var cols = accentCols().concat(["#ffd23f", "#ff5c8a", "#4fd1ff", "#7cf29a", "#ffffff"]);
      var kinds = cols.map(confetti); kinds.push(star("#ffd23f"), star("#ffffff"));
      return { kinds: kinds, size: [22, 36], fall: [0.6, 1.3], sway: 1.8, spin: 0.08, density: 1.3, flip: true, fireworks: cols };
    }
  };

  /* ---------- the canvas ---------- */
  var cvs = null, ctx = null, W = 0, H = 0, dpr = 1, parts = [], theme = null, themeId = "", raf = 0, last = 0, still = false, lite = false, bursts = [], nextBurst = 0, fullClear = true;

  function ensureCanvas() {
    if (cvs) return;
    cvs = document.createElement("canvas");
    cvs.className = "bunni-fx"; cvs.id = "bunni-fx"; cvs.setAttribute("aria-hidden", "true");
    document.body.appendChild(cvs);
    ctx = cvs.getContext("2d");
    addEventListener("resize", resize);
  }
  function resize() {
    if (!cvs) return;
    dpr = lite ? 0.5 : Math.min(window.devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight;
    cvs.width = Math.round(W * dpr); cvs.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fullClear = true;
    if (still) drawStill();
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function amount() { var a = P.get("fxAmount"); return a === "few" ? 0.55 : a === "lots" ? 1.6 : 1; }
  function count() {
    var area = Math.min(1.6, (W * H) / (1366 * 768));
    var n = Math.round(30 * area * theme.density * amount());
    if (lite) n = Math.round(n / 3);
    return Math.max(4, Math.min(lite ? 16 : 60, n));
  }
  function spawn(p, top) {
    p.k = theme.kinds[(Math.random() * theme.kinds.length) | 0];
    p.s = rnd(theme.size[0], theme.size[1]);
    p.x = rnd(-20, W + 20); p.y = top ? rnd(-H, -p.s) : rnd(-p.s, H);
    p.vy = rnd(theme.fall[0], theme.fall[1]);
    p.ph = rnd(0, 6.28); p.sw = rnd(0.4, 1) * theme.sway; p.f = rnd(0.008, 0.02);
    p.r = rnd(0, 6.28); p.vr = rnd(-1, 1) * theme.spin;
    p.a = rnd(0.75, 1);
    return p;
  }
  function build() {
    parts = []; bursts = [];
    var n = count();
    for (var i = 0; i < n; i++) parts.push(spawn({}, false));
  }

  function drawPart(p) {
    var s = p.s;
    ctx.globalAlpha = p.a;
    ctx.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr);
    ctx.rotate(p.r);
    if (theme.flip) ctx.scale(1, Math.cos(p.ph * 2));
    ctx.drawImage(p.k, -s / 2, -s / 2, s, s);
  }
  function drawBursts(dt) {
    for (var i = bursts.length - 1; i >= 0; i--) {
      var b = bursts[i]; b.t += dt;
      var k = b.t / 70; /* ~1.2 s */
      if (k >= 1) { bursts.splice(i, 1); continue; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1 - k; ctx.fillStyle = b.c;
      var r = 10 + 90 * Math.sqrt(k);
      for (var j = 0; j < 14; j++) {
        var a = j / 14 * 6.283;
        ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r + k * k * 30, 2.6 * (1 - k) + 0.6, 0, 6.283); ctx.fill();
      }
    }
  }
  function frame(t) {
    raf = 0;
    if (!active()) return;

    var dt = last ? Math.min(3, (t - last) / 16.7) : 1; last = t;
    var speed = (P.get("motionSpeed") || 100) / 100;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    /* wipe only where pieces were last frame (much less work than clearing the whole screen) */
    if (fullClear || bursts.length) { ctx.clearRect(0, 0, cvs.width, cvs.height); fullClear = !!bursts.length; }
    else for (var j = 0; j < parts.length; j++) { var q = parts[j], h = q.s * 0.75 + 2; ctx.clearRect((q.x - h) * dpr, (q.y - h) * dpr, 2 * h * dpr, 2 * h * dpr); }
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.ph += p.f * dt * speed;
      p.y += p.vy * dt * speed;
      p.x += Math.sin(p.ph) * p.sw * 0.5 * dt * speed;
      p.r += p.vr * dt * speed;
      if (p.y > H + p.s || p.x < -60 || p.x > W + 60) spawn(p, true), p.y = -p.s;
      drawPart(p);
    }
    if (theme.fireworks && !lite) {
      if (t > nextBurst) { bursts.push({ x: rnd(W * .15, W * .85), y: rnd(H * .1, H * .45), c: theme.fireworks[(Math.random() * theme.fireworks.length) | 0], t: 0 }); nextBurst = t + rnd(1800, 4200); }
      drawBursts(dt * speed);
    }
    ctx.globalAlpha = 1;
    next();
  }
  /* Lite mode: about 20 frames a second on a timer, so the browser isn't woken 60 times a second */
  function next() {
    if (lite) { raf = setTimeout(function () { raf = requestAnimationFrame(frame); }, 45); }
    else raf = requestAnimationFrame(frame);
  }
  function drawStill() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cvs.width, cvs.height);
    /* a light scatter along the top edge, like decorations */
    parts.forEach(function (p, i) { if (i % 2) return; p.y = rnd(-p.s * 0.2, Math.min(H * 0.22, 160)); drawPart(p); });
    ctx.globalAlpha = 1;
  }

  /* ---------- when to run ---------- */
  function reduced() {
    var m = P.get("motion");
    if (m === "off" || m === "reduced") return true;
    return false;
  }
  function where() { return P.get("fxWhere") === "everywhere" ? "everywhere" : "home"; }
  function appOk() {
    var a = window.BunniActiveApp || "home";
    if (a === "home") return true;
    if (where() !== "everywhere") return false;
    return a !== "games" && a !== "entertainment"; /* busy apps: let them have the whole computer */
  }
  function active() { return !!(themeId && cvs && !document.hidden && appOk() && !still); }

  function stop() { if (raf) { cancelAnimationFrame(raf); clearTimeout(raf); } raf = 0; last = 0; fullClear = true; }
  function sync() {
    var id = current();
    lite = root.getAttribute("data-lite") === "on";
    still = reduced();
    if (!id) {
      themeId = ""; stop();
      if (cvs) { cvs.remove(); cvs = null; ctx = null; removeEventListener("resize", resize); }
      root.removeAttribute("data-fx");
      return;
    }
    ensureCanvas();
    root.setAttribute("data-fx", id);
    cvs.setAttribute("data-where", where());
    var show = appOk();
    cvs.hidden = !show;
    if (id !== themeId || !theme) { themeId = id; theme = THEMES[id](); }
    resize();
    build();
    stop();
    if (!show) return;
    if (still) { drawStill(); return; }
    if (!document.hidden) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (!themeId || !cvs) return;
    var show = appOk();
    cvs.hidden = !show;
    if (!show || document.hidden) { stop(); return; }
    if (still) { drawStill(); return; }
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
  }

  document.addEventListener("visibilitychange", wake);
  document.addEventListener("bunni-app-open", wake);
  document.addEventListener("bunni-prefs", function (e) {
    var k = e.detail && e.detail.key;
    if (k === "*" || /^(fx|fxAmount|fxWhere|motion|perf)$/.test(k)) sync();
  });
  /* dark/light or accent changed: redraw the pieces that use those colours */
  try {
    var sig = "";
    new MutationObserver(function () {
      var now = root.getAttribute("data-mode") + "|" + root.style.getPropertyValue("--accent");
      if (now === sig) return; sig = now;
      if (themeId === "snow" || themeId === "newyear") { theme = null; sync(); }
    })
      .observe(root, { attributes: true, attributeFilter: ["data-mode", "style"] });
  } catch (e) {}
  if (window.matchMedia) { try { matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", sync); } catch (e) {} }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", sync); else sync();

  window.BunniSeasonal = {
    autoTheme: autoTheme, current: current, names: NAMES, sync: sync,
    label: function () { var c = current(); return c ? NAMES[c] : "Nothing right now"; },
    state: function () { return { theme: themeId, running: !!raf, still: still, lite: lite, pieces: parts.length, visible: !!(cvs && !cvs.hidden) }; }
  };
})();
