/* ===== Bunni intro: a ~12 second Material You trailer before setup =====
 * Plays whenever setup starts from the beginning (first visit, ?setup, Settings → Run setup again)
 * and from Settings → Motion → Watch the intro.
 * Scenes: shape morph → logo slam → five quick cuts (Watch / Browse / Play / Listen / Chat)
 * → "Everything. One place." → Material You montage (widgets, switches, chat, taskbar fly in)
 * → "Make it yours." colour flood → "Let's set it up." shape that becomes the setup card.
 * "Skip intro" is in the bottom-right corner, like the setup buttons.
 * Turn it off in Settings → Motion → Intro before setup.
 */
(function () {
  "use strict";

  var P = window.BunniPrefs;
  var I = window.BunniShell ? window.BunniShell.icons : {};
  function letters(word, cls) {
    return '<span class="in-word ' + (cls || "") + '" aria-hidden="true">' + word.split("").map(function (ch, i) {
      return '<span style="--i:' + i + '">' + (ch === " " ? "&nbsp;" : ch) + "</span>";
    }).join("") + "</span>";
  }
  var CUTS = [
    { w: "Watch.", ico: "entertainment", shape: "--cookie9", fx: "slide" },
    { w: "Browse.", ico: "browser", shape: "--flower8", fx: "zoom" },
    { w: "Play.", ico: "games", shape: "--burst", fx: "drop" },
    { w: "Listen.", ico: "music", shape: "--clover", fx: "spin" },
    { w: "Chat.", ico: "chat", shape: "--sunny", fx: "split" }
  ];
  var ORBIT = ["entertainment", "browser", "games", "music", "chat", "youtube", "discord", "about"];
  var LOGO = '<span class="logo-b in-logo"><span class="lb-p">(</span><span class="lb-3">3</span></span>';

  function build() {
    var el = document.createElement("div");
    el.className = "intro"; el.id = "intro";
    el.setAttribute("role", "img"); el.setAttribute("aria-label", "Bunni intro");
    el.innerHTML =
      '<div class="in-stage">' +
        '<section class="in-s in-s1"><span class="in-morph"></span><span class="in-morph m2"></span><p class="in-kicker">introducing</p></section>' +
        '<section class="in-s in-s2"><span class="in-ring"></span><span class="in-ring r2"></span><span class="in-ring r3"></span><span class="in-burst"></span>' + LOGO + letters("Bunni", "in-name") + "</section>" +
        CUTS.map(function (c, i) {
          return '<section class="in-s in-cut in-fx-' + c.fx + '" style="--k:' + i + '"><span class="in-fly f1" style="clip-path:var(' + c.shape + ')"></span><span class="in-fly f2"></span><span class="in-fly f3" style="clip-path:var(--cookie4)"></span>' +
            letters(c.w, "in-big") + '<span class="in-badge" style="clip-path:var(' + c.shape + ')"><span class="in-badge-ico">' + (I[c.ico] || "") + "</span></span></section>";
        }).join("") +
        '<section class="in-s in-s4"><div class="in-orbit">' + ORBIT.map(function (k, i) {
          return '<span class="in-o" style="--a:' + (i * 360 / ORBIT.length) + 'deg;--i:' + i + '"><span>' + (I[k] || "") + "</span></span>";
        }).join("") + "</div>" + LOGO + '<p class="in-line l1">' + letters("Everything.") + '</p><p class="in-line l2">' + letters("One place.") + "</p></section>" +
                '<section class="in-s in-s6"><span class="in-blob"></span><span class="in-blob b2"></span>' +
          '<div class="in-ui">' +
            '<div class="in-w in-w-clock" style="--d:0"><b>9:41</b><small>Friday 27 November</small></div>' +
            '<div class="in-w in-w-wx" style="--d:1"><span class="in-sun"></span><b>21°</b><small>Sunny</small></div>' +
            '<div class="in-w in-w-sw" style="--d:2"><span>Animations</span><i class="in-switch"><i></i></i></div>' +
            '<div class="in-w in-w-chat" style="--d:3"><p class="in-bub">snake later? 🐍</p><p class="in-bub me">bet. loser picks the music</p></div>' +
            '<div class="in-w in-w-sl" style="--d:4"><span>Corners</span><i class="in-slider"><i></i></i></div>' +
            '<div class="in-w in-w-tb" style="--d:5">' + ["home", "entertainment", "browser", "games", "music", "chat"].map(function (k) { return "<span>" + (I[k] || "") + "</span>"; }).join("") + '</div>' +
          '</div>' +
          '<p class="in-cap">' + letters("Material You.", "in-big") + '</p><p class="in-sub2">Every shape. Every colour. Every spring.</p></section>' +
'<section class="in-s in-s5">' + ["#ff4d8d", "#f5b301", "#0ea5e9", "#8b5cf6"].map(function (c, i) { return '<span class="in-flood" style="--c:' + c + ';--i:' + i + '"></span>'; }).join("") + '<div class="in-swatches">' + ["#ff4d8d", "#ff8a3d", "#f5b301", "#10b981", "#0ea5e9", "#8b5cf6"].map(function (c, i) {
          return '<span style="--c:' + c + ";--i:" + i + '"></span>';
        }).join("") + "</div>" + letters("Make it yours.", "in-big") + '<p class="in-sub">Free. Fast. Yours.</p></section>' +
        '<section class="in-s in-s7"><span class="in-card"></span>' + letters("Let's set it up.", "in-big") + '</section>' +
      "</div>" +
      '<div class="in-bars" aria-hidden="true"><i></i><i></i></div>' +
      '<div class="in-hud" aria-hidden="true"><span class="in-brand"><span class="mini-logo"><span class="lb-p">(</span><span class="lb-3">3</span></span> Bunni</span><span class="in-tag">Intro · <b class="in-count">0:12</b></span></div>' +
      '<button type="button" class="in-skip"><span>Skip intro</span><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="in-skip-track" cx="18" cy="18" r="15"/><circle class="in-skip-ring" cx="18" cy="18" r="15"/><path d="M14 12l7 6-7 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
      '<div class="in-progress" aria-hidden="true"><i></i></div>';
    document.body.appendChild(el);
    return el;
  }

  /* timeline in ms: [scene selector, start] */
  var TL = [[".in-s1", 0], [".in-s2", 1250], [".in-cut", 3150], [".in-s4", 5750], [".in-s6", 7350], [".in-s5", 9150], [".in-s7", 10650]];
  var CUT_LEN = 520, TOTAL = 11900;

  function play(done) {
    if (document.getElementById("intro")) return;
    var rate = window.BunniMotion ? window.BunniMotion.rate() : 1;
    var el = build(), timers = [], ended = false;
    var scenes = [];
    TL.forEach(function (t) {
      if (t[0] === ".in-cut") el.querySelectorAll(".in-cut").forEach(function (c, i) { scenes.push([c, t[1] + i * CUT_LEN]); });
      else scenes.push([el.querySelector(t[0]), t[1]]);
    });
    el.style.setProperty("--dur", (TOTAL / rate) + "ms");
    document.body.classList.add("intro-on");
    function at(ms, fn) { timers.push(setTimeout(fn, ms / rate)); }
    scenes.forEach(function (s, i) {
      at(s[1], function () {
        if (i > 0) { scenes[i - 1][0].classList.remove("on"); scenes[i - 1][0].classList.add("off"); }
        s[0].classList.add("on");
      });
    });
    var count = el.querySelector(".in-count");
    var secs = Math.round(TOTAL / 1000);
    for (var sec = 1; sec <= secs; sec++) (function (s) { at(s * 1000, function () { var left = Math.max(0, secs - s); count.textContent = "0:" + (left < 10 ? "0" : "") + left; }); })(sec);
    /* setup opens underneath as the trailer shrinks, so it lands on the card */
    var handed = false;
    function handOff() { if (handed) return; handed = true; try { done && done(); } catch (e) { console.error(e); } }
    at(TOTAL - 650, function () { el.classList.add("in-outro"); handOff(); });
    at(TOTAL, finish);

    function finish() {
      if (ended) return;
      ended = true;
      timers.forEach(clearTimeout);
      el.classList.add("in-end");
      document.body.classList.remove("intro-on");
      handOff();
      setTimeout(function () { el.remove(); }, 650);
    }
    el.querySelector(".in-skip").addEventListener("click", finish);
    document.addEventListener("keydown", function k(e) { if (e.key === "Escape" && !ended) { finish(); document.removeEventListener("keydown", k); } });
  }

  window.BunniIntro = {
    play: play,
    wanted: function () { return P.get("intro") && P.get("motion") !== "off"; }
  };
})();
