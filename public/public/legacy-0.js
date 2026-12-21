
  // ---- your settings ----
  var CFG = {
    TMDB_KEY: "2d5aada762886c88f07f75ade99534a9",   // TMDB v3 key or v4 read access token
    // Full-length playback source. Use only a source you have the rights to use.
    // Templates: {id} is the TMDB id, {season} and {episode} are for TV.
    PLAYER: { movie: "", tv: "" },
    // Optional. Leave as is to use the free keyless music source; paste your YouTube Data API key to use it instead.
    YT_KEY: "AIzaSyAdkXrtnk46nJbNc5xPd2rvRdKsBbuGmkI"
  };
  var WALLS = [
    { name: "Christmas cat", src: "/assets/988b5f0b5e858af4.jpg" }, { name: "Snowy park cat", src: "/assets/cc91cb20980c90a6.jpg" },
    { name: "Snowy forest", src: "/assets/f5f37f85cf384a7a.jpg" }, { name: "Blue and pink cats", src: "/assets/89dc1a1b98632612.jpg" }, { name: "Cherry blossoms", src: "/assets/2d9b6161f29e96af.gif" }
  ];
  var DEF = { wall: 1, petchat: true, blur: 14, bri: 80, sat: 105, vig: 40, frm: true, engine: "google", tmdb: "", pm: "", pt: "" };
  var cfg = Object.assign({}, DEF);
  try { Object.assign(cfg, JSON.parse(localStorage.getItem("sugar:cfg") || "{}")); } catch (e) {}
  var $ = function (id) { return document.getElementById(id); };
  var wall = $("wall"), panel = $("panel"), menu = $("menu"), thumbs = $("thumbs"), input = $("q");

  function save() { try { localStorage.setItem("sugar:cfg", JSON.stringify(cfg)); } catch (e) {} }
  function applyLook() {
    var s = document.documentElement.style;
    s.setProperty("--blur", cfg.blur + "px"); s.setProperty("--bri", cfg.bri / 100); s.setProperty("--sat", cfg.sat / 100);
    $("shade").style.opacity = cfg.vig / 100;
    document.body.classList.toggle("noframe", !cfg.frm);
    ["blur", "bri", "sat", "vig"].forEach(function (k) { $(k).value = cfg[k]; });
    $("frm").checked = cfg.frm;
    Array.prototype.forEach.call(document.querySelectorAll(".ks"), function (x) { x.value = cfg[x.dataset.k]; });
    var kf = document.querySelector(".kf"); if (kf) kf.checked = cfg.frm;
  }
  function paint(i, animate) {
    if (i < 0 || i >= WALLS.length) i = 0;
    cfg.wall = i;
    var go = function () {
      wall.style.backgroundImage = "url(" + WALLS[i].src + ")"; wall.classList.remove("swap");
      Array.prototype.forEach.call(document.querySelectorAll("#thumbs button, #s-thumbs button"), function (b) { b.setAttribute("aria-current", +b.dataset.i === i ? "true" : "false"); });
    };
    if (animate) { wall.classList.add("swap"); setTimeout(go, 230); } else go();
    save();
  }
  function buildThumbs() {
    ["thumbs", "s-thumbs"].forEach(function (id) {
      var box = $(id); box.innerHTML = "";
      WALLS.forEach(function (w, i) {
        var b = document.createElement("button");
        b.type = "button"; b.title = w.name; b.dataset.i = i; b.setAttribute("aria-label", w.name); b.style.backgroundImage = "url(" + w.src + ")";
        b.onclick = function () { if (i !== cfg.wall) paint(i, true); };
        box.appendChild(b);
      });
    });
  }
  buildThumbs(); applyLook(); paint(cfg.wall, false);

  ["blur", "bri", "sat", "vig"].forEach(function (k) { $(k).addEventListener("input", function (e) { cfg[k] = +e.target.value; applyLook(); save(); }); });
  $("frm").addEventListener("change", function (e) { cfg.frm = e.target.checked; applyLook(); save(); });
  $("reset").onclick = resetLook;
  window.sugarTheme = function (p) { Object.assign(cfg, p); applyLook(); save(); }; window.sugarCfg = function () { return cfg; };
  function resetLook() { var w = cfg.wall, keep = { engine: cfg.engine, tmdb: cfg.tmdb, pm: cfg.pm, pt: cfg.pt }; cfg = Object.assign({}, DEF, keep); applyLook(); paint(w < 5 ? w : 0, false); }
  $("file").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () { WALLS.push({ name: "Your wallpaper", src: r.result }); buildThumbs(); paint(WALLS.length - 1, true); };
    r.readAsDataURL(f);
  });
  function togglePanel(force) { var o = panel.classList.toggle("open", force); $("toggle").setAttribute("aria-expanded", o); }
  $("toggle").onclick = function () { togglePanel(); };

  // right-click menu
  function closeMenu() { menu.classList.remove("open"); }
  document.addEventListener("contextmenu", function (e) {
    e.preventDefault();
    menu.classList.add("open");
    var x = Math.min(e.clientX, innerWidth - menu.offsetWidth - 12), y = Math.min(e.clientY, innerHeight - menu.offsetHeight - 12);
    menu.style.left = Math.max(12, x) + "px"; menu.style.top = Math.max(12, y) + "px";
  });
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("#menu button");
    if (a) {
      var k = a.dataset.a, n = WALLS.length;
      if (k === "next") paint((cfg.wall + 1) % n, true);
      if (k === "prev") paint((cfg.wall + n - 1) % n, true);
      if (k === "customize") togglePanel(true);
      if (k === "focus") input.focus();
      if (k === "frame") { cfg.frm = !cfg.frm; applyLook(); save(); }
      if (k === "demo") demo();
      if (k === "reset") resetLook();
    }
    closeMenu();
    if (!e.target.closest("#panel, #toggle, #menu")) togglePanel(false);
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { closeMenu(); togglePanel(false); } });
  window.addEventListener("blur", closeMenu);

  // island: pages, clock, activity
  var PAGES = [["home","Home"],["games","Games"],["browser","Browser"],["movies","Movies"],["manga","Manga"],["music","Music"],["chat","Chat"],["ai","AI"],["casino","Casino"],"|",["settings","Settings"],["account","Account"],["about","About"]];
  var ROUTES = {}; // e.g. { games: "games.html" } so the buttons open your other pages
  var PAGE = document.body.dataset.page || "home";
  var nav = $("nav"), ind = $("ind"), hint = $("hint"), hintTimer;
  var SVGNS = "http://www.w3.org/2000/svg";
  function icon(id) { var s = document.createElementNS(SVGNS, "svg"), u = document.createElementNS(SVGNS, "use"); u.setAttribute("href", "#i-" + id); s.appendChild(u); s.setAttribute("aria-hidden", "true"); return s; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function setHint(t) { hint.textContent = t; }
  PAGES.forEach(function (p) {
    if (p === "|") { nav.appendChild(el("i", "sep")); return; }
    var b = el("button"); b.type = "button"; b.setAttribute("aria-label", p[1]); b.dataset.p = p[0]; b.appendChild(icon(p[0]));
    if (p[0] === PAGE) b.setAttribute("aria-current", "page");
    b.addEventListener("mouseenter", function () { ind.style.transform = "translateX(" + b.offsetLeft + "px)"; ind.style.opacity = 1; setHint(p[1]); });
    b.addEventListener("click", function () {
      go(p[0]);
    });
    nav.appendChild(b);
  });
  nav.addEventListener("mouseleave", function () { ind.style.opacity = 0; setHint(""); });

  function tick() { $("t1").textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
  tick(); setInterval(tick, 15000);

  // activity cards render only for things actually happening: window.sugar.set("music", {title, artist, playing})
  var ACT = {};
  try { ACT = JSON.parse(localStorage.getItem("sugar:activity") || "{}"); } catch (e) {}
  function card(ic, title, sub, small) { var c = el("div", "card" + (small ? " sm" : "")), i = el("span", "ic"), m = el("div", "meta"); i.appendChild(icon(ic)); m.appendChild(el("b", "", title)); if (sub) m.appendChild(el("span", "", sub)); c.appendChild(i); c.appendChild(m); return c; }
  function ctl(id, label, fn) { var b = el("button"); b.type = "button"; b.setAttribute("aria-label", label); b.appendChild(icon(id)); b.onclick = fn; return b; }
  function media(cmd) { window.dispatchEvent(new CustomEvent("sugar:media", { detail: cmd })); }
  // ---- music card + Material You wavy seek bar (shared by the island and the home screen) ----
  var RMO = matchMedia("(prefers-reduced-motion: reduce)").matches, WVS = [], wvRaf = 0, wvLast = 0;
  function wvKick() { if (!wvRaf) { wvLast = 0; wvRaf = requestAnimationFrame(wvLoop); } }
  function wvLoop(ts) {
    wvRaf = 0; var dt = Math.min(64, wvLast ? ts - wvLast : 16), busy = false; wvLast = ts;
    WVS.forEach(function (w) { if (w.draw(dt)) busy = true; });
    if (busy && !document.hidden) wvRaf = requestAnimationFrame(wvLoop);
  }
  document.addEventListener("visibilitychange", wvKick);
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function wavy(onSeek, onPreview, visible) {
    var cv = el("canvas", "wv"), cx = cv.getContext("2d"), PAD = 8, GAP = 7, WL = 26, AMP = 3,
      s = { cv: cv, col: "#d4efff", n: 0, t: 0, d: 0, play: false, amp: 0, ph: 0, w: 0, h: 0, drag: false, dp: 0, dirty: true };
    cv.tabIndex = 0; cv.setAttribute("role", "slider"); cv.setAttribute("aria-label", "Song position"); cv.setAttribute("aria-valuemin", "0");
    function size() { var d = Math.min(window.devicePixelRatio || 1, 2); s.w = cv.clientWidth; s.h = cv.clientHeight; if (!s.w) return; cv.width = Math.round(s.w * d); cv.height = Math.round(s.h * d); cx.setTransform(d, 0, 0, d, 0, 0); s.dirty = true; wvKick(); }
    if (window.ResizeObserver) new ResizeObserver(size).observe(cv); else window.addEventListener("resize", size);
    function frac() { return s.drag ? s.dp : (s.d ? clamp01(s.t / s.d) : 0); }
    s.draw = function (dt) {
      if (!s.w || (visible && !visible())) return false;
      var tgt = (s.play || s.drag) ? AMP : 0, moving = Math.abs(tgt - s.amp) > .02, flow = s.amp > 0 && !RMO;
      if (!moving && !flow && !s.dirty) return false;
      if (moving) s.amp += (tgt - s.amp) * Math.min(1, dt / 110); else s.amp = tgt;
      if (flow) s.ph += dt / 1000 * Math.PI * 2 / 1.3;
      if (s.play && !s.drag && s.d) s.t = Math.min(s.d, s.t + dt / 1000);
      if (!(s.n++ % 30)) s.col = getComputedStyle(cv).color || s.col;
      var w = s.w, h = s.h, m = h / 2, tx = PAD + frac() * (w - 2 * PAD), x1 = tx - GAP, x;
      cx.clearRect(0, 0, w, h); cx.lineCap = "round"; cx.lineJoin = "round"; cx.lineWidth = 4;
      if (tx + GAP < w - 3) { cx.strokeStyle = "rgba(255,255,255,.26)"; cx.beginPath(); cx.moveTo(tx + GAP, m); cx.lineTo(w - 3, m); cx.stroke(); }
      cx.strokeStyle = s.col;
      if (x1 > 3) {
        cx.beginPath();
        for (x = 3; ; x += 2) {
          if (x > x1) x = x1;
          var a = s.amp * Math.min(1, (x - 3) / 14);
          cx[x === 3 ? "moveTo" : "lineTo"](x, m + a * Math.sin(x / WL * Math.PI * 2 - s.ph));
          if (x >= x1) break;
        }
        cx.stroke();
      }
      cx.fillStyle = s.col; var tw = s.drag ? 3 : 5; cx.beginPath();
      if (cx.roundRect) cx.roundRect(tx - tw / 2, m - 11, tw, 22, tw / 2); else cx.rect(tx - tw / 2, m - 11, tw, 22);
      cx.fill(); s.dirty = false;
      return moving || flow;
    };
    s.set = function (t, d, play) {
      if (!s.drag) s.t = t || 0; s.d = d || 0; if (play !== undefined) s.play = !!play;
      cv.setAttribute("aria-valuemax", Math.round(s.d)); cv.setAttribute("aria-valuenow", Math.round(s.t)); s.dirty = true; wvKick();
    };
    function pos(e) { var r = cv.getBoundingClientRect(), k = r.width / (cv.clientWidth || 1) || 1; return clamp01(((e.clientX - r.left) / k - PAD) / (s.w - 2 * PAD)); }
    cv.addEventListener("pointerdown", function (e) { if (!s.d) return; try { cv.setPointerCapture(e.pointerId); } catch (x) {} s.drag = true; s.dp = pos(e); s.dirty = true; if (onPreview) onPreview(s.dp * s.d); wvKick(); });
    cv.addEventListener("pointermove", function (e) { if (!s.drag) return; s.dp = pos(e); s.dirty = true; if (onPreview) onPreview(s.dp * s.d); wvKick(); });
    function end(e) { if (!s.drag) return; s.drag = false; s.t = s.dp * s.d; s.dirty = true; onSeek(s.t); wvKick(); }
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", function () { s.drag = false; s.dirty = true; wvKick(); });
    cv.addEventListener("keydown", function (e) {
      var k = e.key === "ArrowRight" || e.key === "ArrowUp" ? 5 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -5 : 0;
      if (!k || !s.d) return; e.preventDefault(); s.t = Math.max(0, Math.min(s.d, s.t + k)); s.dirty = true; onSeek(s.t); wvKick();
    });
    WVS.push(s); return s;
  }
  function mTime(t) { t = Math.max(0, t | 0); return (t / 60 | 0) + ":" + ("0" + t % 60).slice(-2); }
  function musicToggle() { if (!ACT.music) return; ACT.music.playing = !ACT.music.playing; media("toggle"); renderAct(); persist(); }
  function musicCard(cls, visible) {
    var root = el("div", "mus " + cls), top = el("div", "mus-top"), art = el("span", "ic mus-art"), meta = el("div", "meta"), tt = el("b"), ar = el("span"),
      k = el("div", "ctl"), bar = el("div", "mus-bar"), l1 = el("small", "", "0:00"), l2 = el("small", "", "0:00"), pb = ctl("play", "Play", musicToggle), lastArt = null;
    var w = wavy(function (t) { media({ seek: t }); }, function (t) { l1.textContent = mTime(t); }, visible);
    meta.appendChild(tt); meta.appendChild(ar);
    k.appendChild(ctl("prev", "Previous", function () { media("prev"); })); k.appendChild(pb); k.appendChild(ctl("next", "Next", function () { media("next"); }));
    top.appendChild(art); top.appendChild(meta); top.appendChild(k);
    bar.appendChild(l1); bar.appendChild(w.cv); bar.appendChild(l2);
    root.appendChild(top); root.appendChild(bar); root.hidden = true;
    return {
      root: root, wv: w,
      time: function (t, d) { if (!w.drag) l1.textContent = mTime(t); l2.textContent = mTime(d); w.set(t, d); },
      update: function (m) {
        tt.textContent = m.title || "Unknown song"; ar.textContent = m.artist || ""; ar.hidden = !m.artist;
        if (lastArt !== (m.art || "")) {
          lastArt = m.art || ""; art.innerHTML = "";
          if (lastArt) { var im = el("img"); im.alt = ""; im.src = "https://i.ytimg.com/vi/" + lastArt + "/mqdefault.jpg"; im.onerror = function () { im.remove(); art.appendChild(icon("music")); }; art.appendChild(im); }
          else art.appendChild(icon("music"));
        }
        pb.replaceChildren(icon(m.playing ? "pause" : "play")); pb.setAttribute("aria-label", m.playing ? "Pause" : "Play");
        w.play = !!m.playing; w.dirty = true; wvKick();
      }
    };
  }
  var MC1 = musicCard("", function () { return $("islw").matches(":hover"); }), MC2 = musicCard("");
  $("acts").appendChild(MC1.root); $("islw").addEventListener("mouseenter", wvKick);
  function wvAll(t, d) { MC1.time(t, d); MC2.time(t, d); }

  // island: music only. everything else (games, shows, manga, chat) lives on the home screen.
  function chip(page, ic, label, title, sub, cover, open, dismiss) {
    var b = el("div", "hchip"), i = el("span", "ic"), m = el("div", "meta");
    b.tabIndex = 0; b.setAttribute("role", "button"); i.appendChild(icon(ic));
    if (cover) { var im = (typeof mgImg === "function" && /mangadex/.test(cover)) ? mgImg(cover, "", function () {}) : el("img"); if (!im.src) { im.alt = ""; im.src = cover; im.onerror = function () { im.remove(); }; } i.appendChild(im); }
    m.appendChild(el("span", "hl", label)); m.appendChild(el("b", "", title)); if (sub) m.appendChild(el("span", "", sub));
    b.appendChild(i); b.appendChild(m);
    var run = function () { if (open) open(); else go(page); };
    b.onclick = run; b.onkeydown = function (e) { if (e.key === "Enter") run(); };
    if (dismiss) { var x = el("button", "hx", "\u00d7"); x.type = "button"; x.setAttribute("aria-label", "Dismiss"); x.onclick = function (e) { e.stopPropagation(); dismiss(); }; b.appendChild(x); }
    return b;
  }
  // "continue playing / reading" remembers what you were last on, like continue watching
  // kept in memory too, so a game page that wipes localStorage can't make the card vanish
  var LG = null, MGDIS = 0;
  try { LG = JSON.parse(localStorage.getItem("sugar:lastgame") || "null"); MGDIS = +localStorage.getItem("sugar:mgdis") || 0; } catch (e) {}
  function setLastGame(g) { LG = g; try { if (g) localStorage.setItem("sugar:lastgame", JSON.stringify(g)); else localStorage.removeItem("sugar:lastgame"); } catch (e) {} }
  function lastGame() { return LG; }
  function lastBook() {
    var P = typeof MGP === "object" && MGP ? MGP : {}, ids = Object.keys(P).sort(function (a, b) { return P[b].at - P[a].at; });
    return ids.length && P[ids[0]].at > MGDIS ? P[ids[0]] : null;
  }
  function renderHome() {
    var box = $("hact"), a = ACT, sm = el("div", "hsmall"), old = box.querySelector(".hsmall"), live = typeof nowPlaying !== "undefined" && nowPlaying;
    if (!MC2.root.parentNode) box.appendChild(MC2.root);
    MC2.root.hidden = !a.music; if (a.music) MC2.update(a.music);
    if (old) old.remove();
    var lg = lastGame(), lb = lastBook();
    if (a.game) sm.appendChild(chip("games", "games", "Now playing", a.game.title, "Tap to jump back in", a.game.cover));
    else if (lg) sm.appendChild(chip("games", "games", "Continue playing?", lg[0], "Pick up where you left off", lg[2], function () { go("games"); gOpen(lg); }, function () { setLastGame(null); renderHome(); }));
    if (a.book) sm.appendChild(chip("manga", "manga", "Now reading", a.book.title, a.book.progress || "Reading", a.book.cover));
    else if (lb) sm.appendChild(chip("manga", "manga", "Continue reading?", lb.title, lb.label + " \u00b7 p " + lb.page + "/" + lb.total, lb.cover, function () { go("manga"); mgOpen(lb.id, { resume: true }); }, function () { MGDIS = Date.now(); try { localStorage.setItem("sugar:mgdis", MGDIS); } catch (e) {} renderHome(); }));
    if (a.watch && !live) sm.appendChild(chip("movies", "movies", "Now watching", a.watch.title, a.watch.sub || "Watching"));
    if (a.chat) sm.appendChild(chip("chat", "chat", "Messaging", a.chat.who, a.chat.text || "Messaging"));
    if (sm.children.length) box.appendChild(sm);
    box.hidden = !(a.music || sm.children.length);
  }
  setTimeout(function () { renderHome(); }, 0);
  function renderAct() {
    var m = ACT.music; $("acts").hidden = !m; MC1.root.hidden = !m; if (m) MC1.update(m);
    $("eq").hidden = !(m && m.playing);
    $("island").style.setProperty("--h", (48 + $("open").offsetHeight) + "px");
    renderHome();
  }
  function persist() { try { localStorage.setItem("sugar:activity", JSON.stringify(ACT)); } catch (e) {} }
  window.sugar = {
    set: function (k, d) { ACT[k] = d; renderAct(); persist(); },
    clear: function (k) { delete ACT[k]; renderAct(); persist(); }
  };
  window.addEventListener("storage", function (e) { if (e.key === "sugar:activity") { try { ACT = JSON.parse(e.newValue || "{}"); } catch (x) { ACT = {}; } renderAct(); } });
  var DEMO = null;
  window.addEventListener("sugar:media", function (e) { var c = e.detail; if (DEMO && c && typeof c === "object" && c.seek != null) { DEMO.t = c.seek; wvAll(DEMO.t, DEMO.d); } });
  function demo() {
    clearInterval(DEMO && DEMO.i); DEMO = null;
    if (Object.keys(ACT).length) { ACT = {}; }
    else {
      ACT = { music: { title: "Sugar Rush", artist: "Demo Artist", playing: true }, game: { title: "Celeste" }, book: { title: "Frieren", progress: "Chapter 12" }, watch: { title: "Dune", sub: "Movie" }, chat: { who: "Mia", text: "typing..." } };
      DEMO = { t: 42, d: 215 }; DEMO.i = setInterval(function () { if (ACT.music && ACT.music.playing) DEMO.t = (DEMO.t + .25) % DEMO.d; wvAll(DEMO.t, DEMO.d); }, 250);
    }
    renderAct(); persist(); if (DEMO) wvAll(DEMO.t, DEMO.d);
  }

  // ===== pages (all inside this one HTML file) =====
  var VIEWS = {};
  Array.prototype.forEach.call(document.querySelectorAll(".view"), function (v) { VIEWS[v.id.replace("page-", "")] = v; });
  var STUB = { games: "Your games, all in one place.", browser: "A browser built into sugar.", manga: "Your manga library.", music: "Songs and playlists.", chat: "Messages with friends.", ai: "Ask sugar anything.", casino: "Just for fun.", settings: "Make sugar yours.", account: "Your profile.", about: "What sugar is." };
  PAGES.forEach(function (p) {
    if (p === "|" || VIEWS[p[0]]) return;
    var s = el("section", "view stub"); s.id = "page-" + p[0];
    s.appendChild(icon(p[0])); s.appendChild(el("h2", "", p[1].toLowerCase())); s.appendChild(el("p", "", STUB[p[0]])); s.appendChild(el("p", "", "This page isn't built yet."));
    document.body.insertBefore(s, $("rim")); VIEWS[p[0]] = s;
  });
  function go(name, keep) {
    if (!VIEWS[name]) return; 
    PAGE = name; document.body.dataset.page = name;
    Object.keys(VIEWS).forEach(function (k) { VIEWS[k].classList.toggle("active", k === name); });
    Array.prototype.forEach.call(nav.querySelectorAll("button"), function (b) { if (b.dataset.p === name) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    VIEWS[name].scrollTop = 0;
    try { history.replaceState(null, "", "#" + name); } catch (e) {}
    if (name === "home") renderHome(); if (name !== "manga" && ACT.book) window.sugar.clear("book"); if (name === "manga") initManga(); if (name === "movies") initMovies(); if (name === "ai") aiOpen(); if (name === "games" && !GI) { GI = 1; gDraw(); } if (name === "music" && !MI) { MI = 1; mLoad(""); } if (name === "chat" && window.sugarChat) window.sugarChat(); if (name === "account" && window.sugarAcct) window.sugarAcct(); docMeta();
  }
  window.sugarGo = go;
  document.querySelector(".brand").addEventListener("click", function () { go("home"); });
  if (ACT.watch) window.sugar.clear("watch");
  window.addEventListener("pagehide", function () { window.sugar.clear("watch"); });

  // ===== settings, search engines =====
  var DEFKEY = CFG.TMDB_KEY;
  var ENGINES = { google: "https://www.google.com/search?q=", duckduckgo: "https://duckduckgo.com/?q=", bing: "https://www.bing.com/search?q=", brave: "https://search.brave.com/search?q=" };
  if (cfg.tmdb) CFG.TMDB_KEY = cfg.tmdb;
  if (cfg.pm) CFG.PLAYER.movie = cfg.pm;
  if (cfg.pt) CFG.PLAYER.tv = cfg.pt;

  // ===== continue watching (home) =====
  var CW; try { var raw = localStorage.getItem("sugar:cw"); CW = raw === null ? [] : JSON.parse(raw); } catch (e) { CW = []; }
  function saveCW() { try { localStorage.setItem("sugar:cw", JSON.stringify(CW.filter(function (x) { return !x.placeholder; }))); } catch (e) {} }
  function upsertCW(it) {
    CW = CW.filter(function (x) { return !x.placeholder && !(x.type === it.type && x.id === it.id); });
    CW.unshift({ type: it.type, id: it.id, title: it.title, season: it.season, episode: it.episode, progress: it.progress || 0, still: it.still }); CW = CW.slice(0, 8); saveCW(); renderCW();
  }
  function renderCW() {
    var box = $("cw"); box.innerHTML = "";
    if (!CW.length) { box.hidden = true; return; }
    var it = CW[0], c = el("div", "cwcard"), th = el("div", "cwth", it.title), m = el("div", "cwm"), pct = Math.round((it.progress || 0) * 100), x = el("button", "cwx", "×");
    c.tabIndex = 0; c.setAttribute("role", "button");
    if (it.still) { var im = el("img"); im.alt = ""; im.src = IMG + "w300" + it.still; th.appendChild(im); }
    else if (it.type === "tv" && !/YOUR_TMDB/.test(CFG.TMDB_KEY)) {
      api("/tv/" + it.id + "/season/" + it.season).then(function (r) { var e = (r.episodes || [])[it.episode - 1]; if (e && e.still_path) { it.still = e.still_path; var i2 = el("img"); i2.alt = ""; i2.src = IMG + "w300" + e.still_path; th.appendChild(i2); } }).catch(function () {});
    }
    var pl = el("i"); pl.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg>'; th.appendChild(pl);
    var live = nowPlaying && nowPlaying.id === it.id && nowPlaying.type === it.type; if (live) c.classList.add("live"); m.appendChild(el("b", "", live ? "Now playing: " + it.title : "Continue watching " + it.title + "?"));
    m.appendChild(el("small", "", (it.type === "tv" ? "S" + it.season + " · E" + it.episode + " · " : "") + pct + "% watched"));
    var bar = el("div", "bar"), fill = el("i"); fill.style.width = pct + "%"; bar.appendChild(fill); m.appendChild(bar);
    x.type = "button"; x.setAttribute("aria-label", "Dismiss"); x.onclick = function (e) { e.stopPropagation(); CW.shift(); saveCW(); renderCW(); };
    c.appendChild(th); c.appendChild(m); c.appendChild(x);
    var open = function () { go("movies"); openDetail(it.id, it.type, { season: it.season }); };
    c.onclick = open; c.onkeydown = function (e) { if (e.key === "Enter") open(); };
    box.appendChild(c); box.hidden = false;
  }

  // ===== movies, TV and anime (TMDB) =====
  var IMG = "https://image.tmdb.org/t/p/", mv = { type: "all", inited: false }, TODAY = new Date().toLocaleDateString("en-CA");
  var mvList = $("mv-list"), mvDetail = $("mv-detail"), mvHead = $("mv-head"), nowPlaying = null, lastSave = 0, seasonCache = {};
  function api(path, params) {
    var u = new URL("https://api.themoviedb.org/3" + path), h = {};
    u.searchParams.set("language", "en-US");
    Object.keys(params || {}).forEach(function (k) { u.searchParams.set(k, params[k]); });
    if (/^eyJ/.test(CFG.TMDB_KEY)) h.Authorization = "Bearer " + CFG.TMDB_KEY; else u.searchParams.set("api_key", CFG.TMDB_KEY);
    return fetch(u, { headers: h }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  window.sugarTMDB = function () { return api("/trending/all/week").then(function (r) { return (r.results || []).filter(function (x) { return x.poster_path; }).map(function (x) { return IMG + "w342" + x.poster_path; }); }); };
  function note(box, msg) { box.appendChild(el("p", "mv-note", msg)); }
  function fail(box) { box.innerHTML = ""; note(box, "Couldn't reach TMDB. Check your key and connection."); }
  function tag(arr, type) { return (arr || []).map(function (x) { x.media_type = x.media_type || type; return x; }).filter(function (x) { return x.media_type === "movie" || x.media_type === "tv"; }); }
  function poster(it, i) {
    var b = el("button", "poster"), t = it.title || it.name || ""; b.type = "button"; b.style.animationDelay = Math.min(i * 30, 400) + "ms";
    if (it.poster_path) { var im = el("img"); im.loading = "lazy"; im.alt = t; im.src = IMG + "w342" + it.poster_path; b.appendChild(im); } else b.appendChild(el("span", "nop", t));
    var c = el("span", "cap"); c.appendChild(el("b", "", t));
    c.appendChild(el("i", "", (it.release_date || it.first_air_date || "").slice(0, 4) + (it.media_type === "tv" ? "  ·  TV" : "") + (it.vote_average ? "  ·  ★ " + it.vote_average.toFixed(1) : ""))); b.appendChild(c);
    b.onclick = function () { openDetail(it.id, it.media_type); }; return b;
  }
  function section(title, items) {
    var s = el("section", "mv-sec"), g = el("div", "grid"); s.appendChild(el("h2", "", title));
    items.forEach(function (it, i) { g.appendChild(poster(it, i)); }); s.appendChild(g); return s;
  }
  var ANIME = { with_genres: "16", with_original_language: "ja", sort_by: "popularity.desc" };
  function loadHome() {
    mvList.innerHTML = "";
    if (/YOUR_TMDB/.test(CFG.TMDB_KEY)) { note(mvList, "Add your TMDB key in Settings (or CFG.TMDB_KEY at the top of the script) to load titles."); return; }
    var t = mv.type, jobs;
    if (t === "all") jobs = [["Trending this week", api("/trending/all/week"), ""], ["Top rated movies", api("/movie/top_rated"), "movie"], ["Top rated TV shows", api("/tv/top_rated"), "tv"]];
    else if (t === "anime") jobs = [["Popular anime", api("/discover/tv", ANIME), "tv"], ["Anime movies", api("/discover/movie", ANIME), "movie"], ["Top rated anime", api("/discover/tv", { with_genres: "16", with_original_language: "ja", sort_by: "vote_average.desc", "vote_count.gte": "300" }), "tv"]];
    else jobs = [["Trending this week", api("/trending/" + t + "/week"), t], ["Top rated", api("/" + t + "/top_rated"), t]];
    Promise.all(jobs.map(function (j) { return j[1]; })).then(function (r) {
      mvList.innerHTML = ""; jobs.forEach(function (j, i) { mvList.appendChild(section(j[0], tag(r[i].results, j[2]))); });
    }).catch(function () { fail(mvList); });
  }
  function search(q) {
    var t = mv.type, single = t === "movie" || t === "tv";
    api(single ? "/search/" + t : "/search/multi", { query: q, include_adult: "false" }).then(function (r) {
      var items = tag(r.results, single ? t : "");
      if (t === "anime") items = items.filter(function (x) { return (x.genre_ids || []).indexOf(16) > -1 && x.original_language === "ja"; });
      mvList.innerHTML = "";
      if (!items.length) note(mvList, "Nothing found for “" + q + "”."); else mvList.appendChild(section("Results for “" + q + "”", items));
    }).catch(function () { fail(mvList); });
  }
  function initMovies() { if (!mv.inited) { mv.inited = true; loadHome(); } }
  var sT, PH = { all: "Search everything", movie: "Search movies", tv: "Search TV shows", anime: "Search anime" };
  $("mq").addEventListener("input", function (e) { clearTimeout(sT); var q = e.target.value.trim(); sT = setTimeout(function () { if (q) search(q); else loadHome(); }, 350); });
  Array.prototype.forEach.call($("mv-seg").children, function (b) {
    b.onclick = function () {
      mv.type = b.dataset.t; Array.prototype.forEach.call($("mv-seg").children, function (x) { x.classList.toggle("on", x === b); });
      $("mq").value = ""; $("mq").placeholder = PH[mv.type]; closeDetail(); loadHome();
    };
  });

  function backBtn() { var b = el("button", "btn back"); b.type = "button"; b.textContent = "← Back"; b.onclick = closeDetail; return b; }
  function openDetail(id, type, opts) {
    mvList.hidden = true; mvHead.hidden = true; mvDetail.hidden = false; mvDetail.innerHTML = ""; VIEWS.movies.scrollTop = 0;
    return api("/" + type + "/" + id, { append_to_response: "videos" }).then(function (d) { renderDetail(d, type, opts || {}); }).catch(function () { mvDetail.appendChild(backBtn()); note(mvDetail, "Couldn't load that title."); });
  }
  function closeDetail() { MT = null; docMeta(); stopPlayer(); mvDetail.hidden = true; mvDetail.innerHTML = ""; mvList.hidden = false; mvHead.hidden = false; }
  function showPlayer(src, label, title) {
    var box = $("mv-player"), f = el("iframe"); box.hidden = false; box.innerHTML = ""; f.src = src; f.allowFullscreen = true;
    f.setAttribute("allow", "autoplay; fullscreen; picture-in-picture; encrypted-media"); box.appendChild(f);
    box.scrollIntoView({ behavior: "smooth", block: "center" }); window.sugar.set("watch", { title: title, sub: label });
  }
  function stopPlayer() { var b = $("mv-player"); if (b) { b.innerHTML = ""; b.hidden = true; } nowPlaying = null; window.sugar.clear("watch"); renderCW(); }
  function play(item) {
    var tpl = CFG.PLAYER[item.type], label = item.type === "tv" ? "S" + item.season + " E" + item.episode : "Movie";
    if (!tpl) { var box = $("mv-player"); box.hidden = false; box.innerHTML = ""; box.appendChild(el("p", "", "No player source is set yet. Add a URL template in Settings. The trailer button still works.")); return; }
    var ex = CW.filter(function (x) { return x.type === item.type && x.id === item.id && x.season === item.season && x.episode === item.episode; })[0];
    item.progress = ex ? ex.progress : 0; nowPlaying = item; upsertCW(item);
    showPlayer(tpl.replace("{id}", item.id).replace("{season}", item.season || "").replace("{episode}", item.episode || ""), label, item.title);
  }
  window.addEventListener("message", function (e) {
    var f = document.querySelector("#mv-player iframe"), m = e.data;
    if (!f || !nowPlaying || e.source !== f.contentWindow || !m || m.type !== "PLAYER_EVENT") return;
    var d = m.data || {};
    if (d.event === "timeupdate" && d.duration > 0) { nowPlaying.progress = d.currentTime / d.duration; if (Date.now() - lastSave > 5000) { lastSave = Date.now(); upsertCW(nowPlaying); } }
    if (d.event === "ended") { nowPlaying.progress = 1; upsertCW(nowPlaying); }
  });
  function renderDetail(d, type, opts) {
    var title = d.title || d.name, hero = el("div", "hero"), tx = el("div", "tx");
    if (d.backdrop_path) hero.style.backgroundImage = "linear-gradient(90deg, rgba(7,11,19,.93), rgba(7,11,19,.62)), url(" + IMG + "w1280" + d.backdrop_path + ")";
    if (d.poster_path) { var p = el("img", "pst"); p.src = IMG + "w500" + d.poster_path; p.alt = title; hero.appendChild(p); }
    tx.appendChild(el("h2", "", title));
    var facts = el("div", "facts");
    [(d.release_date || d.first_air_date || "").slice(0, 4), type === "movie" ? (d.runtime ? d.runtime + " min" : "") : d.number_of_seasons + " season" + (d.number_of_seasons > 1 ? "s" : ""), d.status && type === "tv" ? d.status : "", d.vote_average ? "★ " + d.vote_average.toFixed(1) : ""]
      .concat((d.genres || []).map(function (g) { return g.name; })).filter(Boolean).forEach(function (f) { facts.appendChild(el("span", "", f)); });
    tx.appendChild(facts); tx.appendChild(el("p", "", d.overview || "No description yet."));
    var acts = el("div", "acts2"), tr = ((d.videos || {}).results || []).filter(function (v) { return v.site === "YouTube" && v.type === "Trailer"; })[0];
    if (type === "movie") { var pb = el("button", "btn pri", "Play"); pb.type = "button"; pb.onclick = function () { play({ type: "movie", id: d.id, title: title, still: d.backdrop_path }); }; acts.appendChild(pb); }
    if (tr) { var tb = el("button", "btn", "Trailer"); tb.type = "button"; tb.onclick = function () { showPlayer("https://www.youtube-nocookie.com/embed/" + tr.key + "?autoplay=1", "Trailer", title); }; acts.appendChild(tb); }
    var kb = el("button", "btn"), bk = "movie:" + type + ":" + d.id, pf = d.poster_path ? IMG + "w92" + d.poster_path : null; kb.type = "button"; function ks() { kb.textContent = bmFind(bk) ? "Bookmarked" : "Bookmark"; } ks(); kb.onclick = function () { bmToggle({ t: title, u: bk, m: { id: d.id, type: type }, f: pf }); ks(); }; acts.appendChild(kb);
    tx.appendChild(acts); hero.appendChild(tx);
    mvDetail.appendChild(backBtn()); mvDetail.appendChild(hero); MT = { t: title, f: d.poster_path ? IMG + "w92" + d.poster_path : null }; docMeta();
    var pl = el("div", "player"); pl.id = "mv-player"; pl.hidden = true; mvDetail.appendChild(pl);
    if (type === "tv") renderTV(d, opts);
  }
  function fmtDate(s) { return new Date(s + "T00:00:00").toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }); }
  function unreleased(e) { return !e.air_date || e.air_date > TODAY; }
  function renderTV(d, opts) {
    var seasons = (d.seasons || []).filter(function (s) { return s.season_number > 0; }); if (!seasons.length) seasons = d.seasons || [];
    var wrap = el("section", "eps"), head = el("div", "eps-head"), chips = el("div", "chips2"), sb = el("div", "search mini"), qi = el("input"), list = el("div", "eplist"), curEps = [], qT;
    sb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
    qi.type = "text"; qi.placeholder = "Search all seasons"; qi.setAttribute("aria-label", "Search episodes in all seasons"); qi.autocomplete = "off"; sb.appendChild(qi);
    function fetchSeason(s) {
      var k = d.id + "-" + s.season_number;
      if (!seasonCache[k]) seasonCache[k] = api("/tv/" + d.id + "/season/" + s.season_number).then(function (r) {
        var eps = (r.episodes || []).slice();
        for (var n = eps.length + 1; n <= (s.episode_count || 0); n++) eps.push({ season_number: s.season_number, episode_number: n, name: "Episode " + n, overview: "", air_date: null, still_path: null });
        return eps;
      }).catch(function (x) { delete seasonCache[k]; throw x; });
      return seasonCache[k];
    }
    function row(e, across) {
      var ok = !unreleased(e), r = el("article", "ep" + (ok ? "" : " soon")), th = el("div", "th"), m = el("div"), h = el("h3", "", (across ? "S" + e.season_number + " E" : "E") + e.episode_number + " · " + (e.name || "Episode " + e.episode_number));
      if (e.still_path) { var im = el("img"); im.loading = "lazy"; im.alt = ""; im.src = IMG + "w300" + e.still_path; th.appendChild(im); }
      if (!ok) h.appendChild(el("span", "tag", "Unreleased"));
      m.appendChild(h);
      m.appendChild(el("small", "", ok ? [e.runtime ? e.runtime + " min" : "", fmtDate(e.air_date)].filter(Boolean).join("  ·  ") : (e.air_date ? "Airs " + fmtDate(e.air_date) : "Release date TBA")));
      m.appendChild(el("p", "", e.overview || "No description yet.")); r.appendChild(th); r.appendChild(m);
      if (ok) {
        var go2 = function () { play({ type: "tv", id: d.id, title: d.name, season: e.season_number, episode: e.episode_number, still: e.still_path }); };
        r.tabIndex = 0; r.setAttribute("role", "button"); r.onclick = go2; r.onkeydown = function (k) { if (k.key === "Enter") go2(); };
      }
      return r;
    }
    function show(arr, across) { arr.forEach(function (e, i) { var r = row(e, across); r.style.animationDelay = Math.min(i * 25, 300) + "ms"; list.appendChild(r); }); }
    function match(t) { return function (e) { return (e.name || "").toLowerCase().indexOf(t) > -1 || (e.overview || "").toLowerCase().indexOf(t) > -1 || String(e.episode_number) === t || ("s" + e.season_number + "e" + e.episode_number) === t.replace(/\s/g, ""); }; }
    function draw() {
      var t = qi.value.trim().toLowerCase(); list.innerHTML = "";
      if (!t) { if (!curEps.length) note(list, "No episodes yet."); show(curEps, false); return; }
      note(list, "Searching all seasons...");
      Promise.all(seasons.map(fetchSeason)).then(function (all) {
        if (qi.value.trim().toLowerCase() !== t) return;
        var flat = [].concat.apply([], all).filter(match(t)); list.innerHTML = "";
        note(list, flat.length + " result" + (flat.length === 1 ? "" : "s") + " across all seasons"); show(flat, true);
      }).catch(function () { fail(list); });
    }
    function pick(s, b) {
      Array.prototype.forEach.call(chips.children, function (x) { x.classList.toggle("on", x === b); });
      if (!qi.value.trim()) { list.innerHTML = ""; note(list, "Loading episodes..."); }
      fetchSeason(s).then(function (eps) { curEps = eps; draw(); }).catch(function () { fail(list); });
    }
    var start = 0;
    seasons.forEach(function (s, i) {
      var soon = s.season_number > 0 && (!s.air_date || s.air_date > TODAY), b = el("button", soon ? "soonc" : "", (s.season_number === 0 ? "Specials" : "Season " + s.season_number) + (soon ? " · Soon" : ""));
      b.type = "button"; b.onclick = function () { pick(s, b); }; chips.appendChild(b);
      if (opts.season === s.season_number) start = i;
    });
    qi.addEventListener("input", function () { clearTimeout(qT); qT = setTimeout(draw, 250); });
    head.appendChild(chips); head.appendChild(sb); wrap.appendChild(head); wrap.appendChild(list); mvDetail.appendChild(wrap);
    if (seasons.length) pick(seasons[start], chips.children[start]);
  }

  // ===== browser =====
  var bw = { h: [], i: -1 }, bf = $("bw-frame"), bu = $("bw-url");
  function bwGo(url, push) {
    $("bw-home").hidden = true; bf.hidden = false; bf.src = url; bu.value = url; tabInfo({ url: url, title: hostOf(url), fav: favOf(url) });
    if (push !== false) { bw.h = bw.h.slice(0, bw.i + 1); bw.h.push(url); bw.i = bw.h.length - 1; } starSync();
  }
  function bwHome() { bf.hidden = true; bf.removeAttribute("src"); $("bw-home").hidden = false; bu.value = ""; tabInfo({ url: null, title: null, fav: null }); starSync(); }
  [["Wikipedia", "https://en.wikipedia.org"], ["OpenStreetMap", "https://www.openstreetmap.org"], ["Internet Archive", "https://archive.org"], ["YouTube ↗", "https://www.youtube.com", 1], ["GitHub ↗", "https://github.com", 1], ["Reddit ↗", "https://www.reddit.com", 1]].forEach(function (s) {
    var b = el("button", "tile", s[0]); b.type = "button";
    b.onclick = function () { if (s[2]) window.open(s[1], "_blank", "noopener"); else bwGo(s[1]); }; $("bw-tiles").appendChild(b);
  });
  bu.addEventListener("keydown", function (e) { if (e.key === "Enter") { var u = toUrl(bu.value); if (u) bwGo(u); } });
  $("bw-back").onclick = function () { if (bw.i > 0) { bw.i--; bwGo(bw.h[bw.i], false); } else if (bw.i === 0) { bw.i = -1; bwHome(); } };
  $("bw-fwd").onclick = function () { if (bw.i < bw.h.length - 1) { bw.i++; bwGo(bw.h[bw.i], false); } };
  $("bw-reload").onclick = function () { if (bw.i > -1 && !bf.hidden) bf.src = bw.h[bw.i]; };
  $("bw-homebtn").onclick = bwHome;
  $("bw-ext").onclick = function () { var u = bw.i > -1 ? bw.h[bw.i] : toUrl(bu.value); if (u) window.open(u, "_blank", "noopener"); };

  // ===== settings page =====
  var sEng = $("s-eng");
  Object.keys(ENGINES).forEach(function (k) { var o = el("option", "", k === "duckduckgo" ? "DuckDuckGo" : k.charAt(0).toUpperCase() + k.slice(1)); o.value = k; sEng.appendChild(o); });
  sEng.value = cfg.engine || "google"; sEng.onchange = function () { cfg.engine = sEng.value; save(); };
  $("s-key").value = cfg.tmdb || ""; $("s-pm").value = cfg.pm || ""; $("s-pt").value = cfg.pt || "";
  $("s-key").onchange = function (e) { cfg.tmdb = e.target.value.trim(); CFG.TMDB_KEY = cfg.tmdb || DEFKEY; save(); seasonCache = {}; closeDetail(); if (mv.inited) loadHome(); renderCW(); };
  $("s-pm").onchange = function (e) { cfg.pm = e.target.value.trim(); CFG.PLAYER.movie = cfg.pm; save(); };
  $("s-pt").onchange = function (e) { cfg.pt = e.target.value.trim(); CFG.PLAYER.tv = cfg.pt; save(); };
  Array.prototype.forEach.call(document.querySelectorAll(".ks"), function (x) { x.addEventListener("input", function () { cfg[x.dataset.k] = +x.value; applyLook(); save(); }); });
  document.querySelector(".kf").addEventListener("change", function (e) { cfg.frm = e.target.checked; applyLook(); save(); });
  $("s-cw").onclick = function () { CW = []; saveCW(); renderCW(); };
  $("s-act").onclick = function () { ACT = {}; renderAct(); persist(); };
  $("s-reset").onclick = resetLook;
  renderCW();


  // ===== additions: tabs, bookmarks, music, extensions, leaves, customization =====
  var NEWD={accent:"#d4efff",glass:42,dfont:'"Unbounded","Arial Rounded MT Bold",system-ui,sans-serif',brand:"sugar",tag:"we are all using sugar right?",showtag:true,fth:14,fgl:18,anim:true,astr:50,glow:true,snow:true,snowDensity:50,snowSpeed:100,variableProximity:true,cat:true,tabs:true,isl:true,hbm:true,hcw:true,hact:true,lucky:true};
  Object.keys(NEWD).forEach(function(k){if(cfg[k]===undefined)cfg[k]=NEWD[k]});Object.assign(DEF,NEWD);
  function hostOf(u){try{return new URL(u).hostname.replace(/^www\./,"")}catch(e){return u}}
  function favOf(u){return "https://www.google.com/s2/favicons?sz=64&domain="+hostOf(u)}
  function starSync(){var b=$("bw-star"),on=!bf.hidden&&bmFind(bu.value);b.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="'+(on?"currentColor":"none")+'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-bookmarks"/></svg>'}

  // tabs
  var TABS=[{id:1,p:"browser"}],TA=0,TID=1,TB=$("tabs"),FAV=document.querySelector('link[rel=icon]'),ICO0=FAV.href;
  function pmeta(p){for(var i=0;i<PAGES.length;i++)if(PAGES[i][0]===p)return PAGES[i][1];return p}
  function ttl(t){return t.title||"New tab"}
  function symFav(p){var s=document.getElementById("i-"+p);return s?"data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#9fd8ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+s.innerHTML+'</svg>'):ICO0}
  function tabDraw(){
    TB.innerHTML="";
    TABS.forEach(function(t,i){
      var b=el("div","tab"+(i===TA?" on":"")),ic;b.tabIndex=0;b.setAttribute("role","tab");b.title=ttl(t);
      if(t.fav){ic=el("img");ic.alt="";ic.src=t.fav;ic.onerror=function(){ic.replaceWith(icon(t.p))}}else ic=icon(t.p);
      b.appendChild(ic);b.appendChild(el("span","",ttl(t)));
      var x=el("button","","\u00d7");x.type="button";x.setAttribute("aria-label","Close tab");x.onclick=function(e){e.stopPropagation();tabClose(i)};b.appendChild(x);
      b.onclick=function(){tabSel(i)};b.onkeydown=function(e){if(e.key==="Enter")tabSel(i)};TB.appendChild(b);
    });
    var n=el("button","tabnew");n.type="button";n.setAttribute("aria-label","New tab");n.appendChild(icon("plus"));n.onclick=tabNew;TB.appendChild(n);
    docMeta();
  }
  function tabNav(n){var t=TABS[TA];t.p=n;t.url=t.title=t.fav=t.mid=null;tabDraw()}
  function tabInfo(o){var t=TABS[TA];if(!t||t.p!==PAGE)return;Object.assign(t,o);tabDraw()}
  function tabSel(i){TA=i;var t=TABS[i];go("browser",true);t.url?bwGo(t.url,false):bwHome();tabDraw()}
  function tabNew(){TABS.push({id:++TID,p:"browser"});tabSel(TABS.length-1)}
  function tabClose(i){
    if(TABS.length===1){TABS[0]={id:++TID,p:"browser"};TA=0;bwHome();tabDraw();return}
    var was=TA;TABS.splice(i,1);TA=Math.min(i<was?was-1:was,TABS.length-1);tabSel(TA)}

  // bookmarks
  var BM=[];try{BM=JSON.parse(localStorage.getItem("sugar:bm")||"[]")}catch(e){}
  function bmFind(u){return BM.filter(function(b){return b.u===u})[0]}
  function bmToggle(b){var f=bmFind(b.u);if(f)BM.splice(BM.indexOf(f),1);else BM.push(b);try{localStorage.setItem("sugar:bm",JSON.stringify(BM))}catch(e){}bmDraw();starSync()}
  function bmOpen(b){if(b.m){go("movies");openDetail(b.m.id,b.m.type)}else{go("browser");bwGo(b.u)}}
  function bmTile(b,cls){var c=el("button",cls),f=b.f||(b.m?null:favOf(b.u));c.type="button";
    if(f){var i=el("img");i.alt="";i.src=f;c.appendChild(i)}else c.appendChild(icon("movies"));
    c.appendChild(el("span","",b.t));c.onclick=function(){bmOpen(b)};return c}
  function bmDraw(){var h=$("hbm");h.innerHTML="";
    BM.forEach(function(b){var w=el("div","bmw"),x=el("button","bmx","\u00d7");x.type="button";x.setAttribute("aria-label","Remove bookmark");x.onclick=function(){bmToggle(b)};w.appendChild(bmTile(b,"bmt"));w.appendChild(x);h.appendChild(w)})}
  $("bw-star").onclick=function(){var u=bf.hidden?null:bu.value;if(u)bmToggle({t:hostOf(u),u:u})};

  // extensions (placeholders)
  var EXT=[],EXS={};try{EXS=JSON.parse(localStorage.getItem("sugar:ext")||"{}")}catch(e){}
  window.sugar.extensions={register:function(x){EXT.push(x);if(EXS[x.id]&&x.enable)try{x.enable()}catch(e){}extDraw()}};
  function extDraw(){var b=$("ext-list");b.innerHTML="";
    EXT.forEach(function(x){var c=el("div","scard glass"),h=el("h3","",x.name),sw=el("label","row sw","Enabled"),k=el("input");
      k.type="checkbox";k.checked=!!EXS[x.id];
      k.onchange=function(){EXS[x.id]=k.checked;try{localStorage.setItem("sugar:ext",JSON.stringify(EXS))}catch(e){}try{var f=k.checked?x.enable:x.disable;if(f)f()}catch(e){}};
      sw.appendChild(k);if(x.placeholder)h.appendChild(el("span","tag","Placeholder"));c.appendChild(h);c.appendChild(el("p","",x.desc));c.appendChild(sw);b.appendChild(c)})}
  [["notes","Page notes","Jot notes that stay with a page. Not built yet."],["saver","Tab saver","Save a group of tabs and reopen it later. Not built yet."],["reader","Reader view","Strip a page down to its text. Not built yet."]].forEach(function(e){
    window.sugar.extensions.register({id:e[0],name:e[1],desc:e[2],placeholder:true,enable:function(){},disable:function(){}})});

  // music (YouTube Music)
  var MF=null,MR=[];try{MR=JSON.parse(localStorage.getItem("sugar:mr")||"[]")}catch(e){}
  function ytParse(s){try{var u=new URL(/^https?:\/\//i.test(s)?s:"https://"+s),v=u.searchParams.get("v"),l=u.searchParams.get("list");if(u.hostname==="youtu.be")v=u.pathname.slice(1);
    if(/youtu/.test(u.hostname)&&(v||l))return{v:v,l:l}}catch(e){}return null}
  function mSave(r){MR=MR.filter(function(x){return x.k!==r.k});MR.unshift(r);MR=MR.slice(0,8);try{localStorage.setItem("sugar:mr",JSON.stringify(MR))}catch(e){}mDraw()}
  function mDraw(){}
  var MQ=[],MX=-1,MS={t:0,d:0},LY=[],LYI=-1,LTK=0,SD=false;
  var PIP=["https://pipedapi.kavin.rocks","https://pipedapi.adminforge.de","https://api.piped.private.coffee"],MM=null,MMODE=false,MSRC=null,WARN="";
  function yc(fn,a){
    if(MMODE&&MM){if(fn==="playVideo")MM.play();else if(fn==="pauseVideo")MM.pause();else if(fn==="seekTo")MM.currentTime=a[0];else if(fn==="setVolume")MM.volume=a[0]/100;return}
    if(MF)MF.contentWindow.postMessage(JSON.stringify({event:"command",func:fn,args:a||[]}),"*")}
  function U(b,u){return u&&u.charAt(0)==="/"?b+u:u}
  function mStream(id){
    var i=0,n=PIP.length+INV.length;
    function nx(){
      if(i>=n)return Promise.reject();var k=i++,pi=k<PIP.length,b=pi?PIP[k]:INV[k-PIP.length];
      return fetch(b+(pi?"/streams/"+id:"/api/v1/videos/"+id+"?local=true")).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){
        var a,v,by=function(x,y){return y.bitrate-x.bitrate};
        if(pi){var as=d.audioStreams||[];a=as.filter(function(x){return/mp4/.test(x.mimeType||"")}).sort(by)[0]||as[0];v=(d.videoStreams||[]).filter(function(x){return!x.videoOnly&&/mp4/.test(x.mimeType||"")})[0]}
        else{a=(d.adaptiveFormats||[]).filter(function(x){return/^audio\/mp4/.test(x.type||"")}).sort(by)[0];v=(d.formatStreams||[]).filter(function(x){return/mp4/.test(x.type||"")})[0]}
        if(!a||!a.url)throw 0;return{a:U(b,a.url),v:v&&U(b,v.url)}}).catch(nx)}
    return nx()}
  function fmt(t){t=Math.max(0,t|0);return (t/60|0)+":"+("0"+t%60).slice(-2)}
  function mpState(pl){var b=$("mp-ctl").children[1];b.replaceChildren(icon(pl?"pause":"play"));b.setAttribute("aria-label",pl?"Pause":"Play")}
  function mPlayItem(i){MX=i;var it=MQ[i];mPlay(it.p||{v:it.id},dec(it.t),it.id)}
  function mNext(){if(MQ.length&&MX<MQ.length-1)mPlayItem(MX+1);else yc("nextVideo")}
  function mPrev(){if(MS.t>3)yc("seekTo",[0,true]);else if(MQ.length&&MX>0)mPlayItem(MX-1);else yc("previousVideo")}
  function mEmbed(p,web){
    var box=$("m-player"),f=el("iframe");MMODE=false;MM=null;box.innerHTML="";
    f.src="https://www.youtube.com/embed/"+(p.v||"videoseries")+"?autoplay=1&enablejsapi=1&controls=0&rel=0&playsinline=1"+(p.l?"&list="+p.l:"")+(web?"&origin="+encodeURIComponent(location.origin):"");
    f.referrerPolicy="strict-origin-when-cross-origin";f.setAttribute("allow","autoplay; encrypted-media; picture-in-picture");f.title="YouTube player";
    f.onload=function(){f.contentWindow.postMessage(JSON.stringify({event:"listening",id:1}),"*");yc("setVolume",[+$("mp-v").value])};
    box.appendChild(f);MF=f;WARN=web?"":"Open this page over http, not as a file, or YouTube blocks the embed (error 153).";$("mp-a").textContent=WARN}
  function mMedia(S,p,web){
    var box=$("m-player"),m=el("video");box.innerHTML="";MSRC=S;MMODE=true;MF=null;MM=m;WARN="";
    m.playsInline=true;m.volume=$("mp-v").value/100;m.poster="https://i.ytimg.com/vi/"+p.v+"/hqdefault.jpg";m.src=(cfg.mvid&&S.v)?S.v:S.a;
    m.addEventListener("timeupdate",function(){MS.t=m.currentTime;mpTick()});
    m.addEventListener("durationchange",function(){MS.d=isFinite(m.duration)?m.duration:0;mpTick()});
    m.addEventListener("play",function(){mpSt(1)});m.addEventListener("pause",function(){if(!m.ended)mpSt(2)});m.addEventListener("ended",function(){mpSt(0)});
    m.onerror=function(){if(MMODE&&MM===m){MMODE=false;mEmbed(p,web)}};
    box.appendChild(m);var pr=m.play();if(pr&&pr.catch)pr.catch(function(){})}
  function mPlay(p,title,art){
    var web=location.protocol.indexOf("http")===0,im=$("mp-art");
    $("mp").hidden=false;$("m-player").innerHTML="";MS={t:0,d:0};wvAll(0,0);MF=null;MMODE=false;MM=null;WARN="";
    $("mp-t").textContent=title||"YouTube Music";$("mp-a").textContent="Loading...";
    im.src=art?"https://i.ytimg.com/vi/"+art+"/mqdefault.jpg":"";im.style.display=art?"":"none";
    $("mp-lyrics").innerHTML="";LY=[];mpState(true);
    window.sugar.set("music",{title:title||"YouTube Music",artist:"",playing:true,art:art||""});
    var key=p.v||p.l,url=p.v?"https://www.youtube.com/watch?v="+p.v:"https://www.youtube.com/playlist?list="+p.l;
    if(p.v)mStream(p.v).then(function(S){mMedia(S,p,web)}).catch(function(){mEmbed(p,web)});else mEmbed(p,web);
    fetch("https://noembed.com/embed?url="+encodeURIComponent(url)).then(function(r){return r.json()}).then(function(d){
      var t=dec(d.title||title||"YouTube Music");$("mp-t").textContent=t;$("mp-a").textContent=(d.author_name||"")+(WARN?" - "+WARN:"");
      window.sugar.set("music",{title:t,artist:d.author_name||"",playing:true,art:art||""});mSave({k:key,p:p,t:t});mLyrics(t,d.author_name)
    }).catch(function(){mSave({k:key,p:p,t:title||"YouTube Music"});mLyrics(title||"","")});
  }
  function lrc(t){return t.split("\n").map(function(l){var m=/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/.exec(l);return m?{t:+m[1]*60+ +m[2],x:m[3].trim()}:null}).filter(Boolean)}
  function mLyrics(title,author){
    var tk=++LTK,box=$("mp-lyrics");LY=[];LYI=-1;box.innerHTML="";box.appendChild(el("p","","Looking for lyrics..."));
    var ti=dec(title).replace(/\s*[\(\[][^\)\]]*(official|video|audio|lyric|visuali[sz]er|remaster|hd|4k)[^\)\]]*[\)\]]/ig,"").replace(/\s*(ft\.|feat\.).*$/i,"").trim(),
      ar=(author||"").replace(/\s*-\s*Topic$|VEVO$/i,"").trim(),m=ti.split(/\s[-\u2013\u2014]\s/);
    if(m.length>1){ar=m[0].trim();ti=m[1].trim()}
    function get(u){return fetch(u).then(function(r){return r.json()})}
    get("https://lrclib.net/api/search?track_name="+encodeURIComponent(ti)+"&artist_name="+encodeURIComponent(ar)).then(function(r){return r&&r.length?r:get("https://lrclib.net/api/search?q="+encodeURIComponent(ti+" "+ar))}).then(function(r){
      if(tk!==LTK)return;box.innerHTML="";var h=null;
      (r||[]).some(function(x){if(x.syncedLyrics||x.plainLyrics){h=x;return true}});
      if(!h){box.appendChild(el("p","","No lyrics found for this song."));return}
      if(h.syncedLyrics){LY=lrc(h.syncedLyrics);LY.forEach(function(l){var p=el("p","s",l.x||"\u266a");p.onclick=function(){yc("seekTo",[l.t,true])};box.appendChild(p)})}
      else h.plainLyrics.split("\n").forEach(function(x){box.appendChild(el("p","",x||"\u00a0"))});
    }).catch(function(){if(tk===LTK){box.innerHTML="";box.appendChild(el("p","","Couldn't load lyrics."))}});
  }
  function mpTick(){
    wvAll(MS.t,MS.d);
    if(!SD){$("mp-s").value=MS.d?MS.t/MS.d*1000:0;$("mp-c").textContent=fmt(MS.t)}$("mp-d").textContent=fmt(MS.d);
    if(!LY.length)return;var k=-1,j;for(j=0;j<LY.length;j++){if(LY[j].t<=MS.t+.2)k=j;else break}
    if(k!==LYI){LYI=k;var b=$("mp-lyrics"),ps=b.children;Array.prototype.forEach.call(ps,function(p,n){p.classList.toggle("on",n===k)});
      if(k>-1)b.scrollTo({top:ps[k].offsetTop-b.clientHeight/2,behavior:"smooth"})}
  }
  function mpSt(st){
    if(st===0){mNext();return}
    if(st===1||st===2){var pl=st===1;if(ACT.music&&ACT.music.playing!==pl){ACT.music.playing=pl;renderAct();persist()}mpState(pl)}
  }
  window.addEventListener("message",function(e){
    if(!MF||e.source!==MF.contentWindow)return;var d;try{d=typeof e.data==="string"?JSON.parse(e.data):e.data}catch(x){return}
    var i=d&&d.info;if(typeof i==="number"){mpSt(i);return}if(!i)return;
    if(i.duration)MS.d=i.duration;if(typeof i.currentTime==="number"){MS.t=i.currentTime;mpTick()}if(typeof i.playerState==="number")mpSt(i.playerState)});
  window.addEventListener("sugar:media",function(e){var c=e.detail;if(c&&typeof c==="object"){if(c.seek!=null&&(MF||MM)){yc("seekTo",[c.seek,true]);MS.t=c.seek;mpTick()}}else if(c==="next")mNext();else if(c==="prev")mPrev();else yc(ACT.music&&ACT.music.playing?"playVideo":"pauseVideo")});
  (function(){var K=$("mp-ctl");
    K.appendChild(ctl("prev","Previous",mPrev));K.appendChild(ctl("play","Play",function(){yc(ACT.music&&ACT.music.playing?"pauseVideo":"playVideo")}));K.appendChild(ctl("next","Next",mNext));
    var sk=$("mp-s");sk.addEventListener("pointerdown",function(){SD=true});
    sk.addEventListener("input",function(){$("mp-c").textContent=fmt(sk.value/1000*MS.d)});
    sk.addEventListener("change",function(){yc("seekTo",[sk.value/1000*MS.d,true]);SD=false});
    $("mp-v").addEventListener("input",function(){yc("setVolume",[+this.value])});
    var v=$("mp-vid");v.checked=!!cfg.mvid;$("mp").classList.toggle("showv",v.checked);
    v.addEventListener("change",function(){$("mp").classList.toggle("showv",v.checked);cfg.mvid=v.checked;save();
      if(MMODE&&MM&&MSRC){var t=MM.currentTime,pl=!MM.paused,u=v.checked&&MSRC.v?MSRC.v:MSRC.a;if(MM.src!==u){MM.src=u;MM.addEventListener("loadedmetadata",function f(){MM.removeEventListener("loadedmetadata",f);MM.currentTime=t;if(pl)MM.play()})}}});
  })();
  if(ACT.music)window.sugar.clear("music");window.addEventListener("pagehide",function(){window.sugar.clear("music")});

  // quick search suggestions on the home bar
  var SG=$("sug"),SI=-1,SL=[];
  function sugRun(s){SG.hidden=true;input.value="";s.f()}
  function sugDraw(){
    var q=input.value.trim().toLowerCase();SG.innerHTML="";SL=[];SI=-1;
    if(q){
      PAGES.forEach(function(p){if(p!=="|"&&p[1].toLowerCase().indexOf(q)>-1)SL.push({t:p[1],s:"Page",f:function(){go(p[0])}})});
      BM.forEach(function(b){if((b.t+" "+b.u).toLowerCase().indexOf(q)>-1)SL.push({t:b.t,s:"Bookmark",f:function(){bmOpen(b)}})});
      TABS.forEach(function(t,i){if(i!==TA&&ttl(t).toLowerCase().indexOf(q)>-1)SL.push({t:ttl(t),s:"Open tab",f:function(){tabSel(i)}})});
      EXT.forEach(function(x){if(x.name.toLowerCase().indexOf(q)>-1)SL.push({t:x.name,s:"Extension",f:function(){go("browser");$("extpop").classList.add("open")}})});
      SL=SL.slice(0,6);
    }
    SG.hidden=!SL.length;
    SL.forEach(function(s){var b=el("button");b.type="button";b.appendChild(el("b","",s.t));b.appendChild(el("i","",s.s));b.onmousedown=function(e){e.preventDefault();sugRun(s)};SG.appendChild(b)});
  }
  input.addEventListener("input",sugDraw);input.addEventListener("blur",function(){SG.hidden=true});
  input.addEventListener("keydown",function(e){
    if(!SL.length||SG.hidden)return;
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();SI=(SI+(e.key==="ArrowDown"?1:-1)+SL.length)%SL.length;Array.prototype.forEach.call(SG.children,function(c,i){c.classList.toggle("on",i===SI)})}
    else if(e.key==="Enter"&&SI>-1){e.stopImmediatePropagation();sugRun(SL[SI])}});
  window.addEventListener("keydown",function(e){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();go("home");input.focus()}});

  // wallpaper motion: parallax and cursor glow
  var PW=$("wall"),PQ=0,PX=0,PY=0;
  window.addEventListener("pointermove",function(e){
    if(!cfg.anim)return;PX=e.clientX;PY=e.clientY;
    if(!PQ)PQ=requestAnimationFrame(function(){PQ=0;var x=PX/innerWidth-.5,y=PY/innerHeight-.5,k=cfg.astr*.22;
      PW.style.setProperty("--px",-x*k+"px");PW.style.setProperty("--py",-y*k+"px")})},{passive:true});

  // PixelSnow is managed by React. No legacy particle loop remains.
  function lstart() {}

  // customization
  var CT={};
  function extra(){
    var s=document.documentElement.style,b=document.body.classList,h=document.querySelector(".brand h1"),t=document.querySelector(".tagline");
    s.setProperty("--ice",cfg.accent);if(cfg.soft)s.setProperty("--ice-soft",cfg.soft);else s.removeProperty("--ice-soft");s.setProperty("--glass","rgba(12,18,30,"+cfg.glass/100+")");s.setProperty("--display",cfg.dfont);
    s.setProperty("--ft",cfg.fth+"px");s.setProperty("--fa",cfg.fgl/100);s.setProperty("--go",cfg.anim&&cfg.glow?1:0);
    if(!cfg.anim){PW.style.setProperty("--px","0px");PW.style.setProperty("--py","0px")}
    b.toggle("nocat",!cfg.cat);b.toggle("notabs",!cfg.tabs);b.toggle("noisl",!cfg.isl);b.toggle("nohbm",!cfg.hbm);b.toggle("nocw",!cfg.hcw);b.toggle("nolucky",!cfg.lucky);b.toggle("nohact",!cfg.hact);b.toggle("notag",!cfg.showtag);
    if(h&&!h.dataset.reactTitle&&h.textContent!==(cfg.brand||"sugar"))h.textContent=cfg.brand||"sugar";
    if(t&&t.textContent!==cfg.tag)t.textContent=cfg.tag;
    Object.keys(CT).forEach(function(k){var c=CT[k];if(c[1]==="chk")c[0].checked=!!cfg[k];else if(c[0].value!=cfg[k])c[0].value=cfg[k]});
    lstart();
  }
  function cbuild(){
    var g=document.querySelector("#page-settings .sgrid"),
    G=[["Appearance",[["variableProximity","VariableProximity title","chk"],["accent","Accent color","color"],["glass","Glass","range",10,90],["dfont","Heading font","sel",[["Unbounded",'"Unbounded","Arial Rounded MT Bold",system-ui,sans-serif'],["Manrope",'"Manrope",system-ui,sans-serif'],["Serif","Georgia,serif"],["Mono","ui-monospace,monospace"]]],["brand","Name","text"],["tag","Tagline","text"],["showtag","Show tagline","chk"]]],
    ["Frame and motion",[["fth","Frame width","range",6,30],["fgl","Frame glass","range",0,50],["anim","Wallpaper motion","chk"],["astr","Motion strength","range",0,100]]],
    ["Pixel snow",[["snow","Pixel snow","chk"],["snowDensity","Density","range",0,100],["snowSpeed","Speed","range",20,200]]],
    ["Layout and extras",[["cat","Oneko cat","chk"],["petchat","Meowity chat button (bottom left)","chk"],["tabs","Tab bar","chk"],["isl","Dynamic island","chk"],["hbm","Bookmarks bar","chk"],["hcw","Now playing on home","chk"],["hact","Playing and reading on home","chk"],["lucky","Feeling lucky on home","chk"]]]];
    G.forEach(function(gr){
      var c=el("div","scard glass");c.appendChild(el("h3","",gr[0]));
      gr[1].forEach(function(f){
        var k=f[0],t=f[2],l=el("label",t==="chk"?"row sw":t==="range"?"row":"col",f[1]),i;
        if(t==="sel"){i=el("select");f[3].forEach(function(o){var op=el("option","",o[0]);op.value=o[1];i.appendChild(op)})}
        else{i=el("input");i.type=t==="chk"?"checkbox":t;if(t==="range"){i.min=f[3];i.max=f[4]}}
        i.addEventListener(t==="text"||t==="range"||t==="color"?"input":"change",function(){cfg[k]=t==="chk"?i.checked:t==="range"?+i.value:i.value;applyLook();save()});
        l.appendChild(i);c.appendChild(l);CT[k]=[i,t]});
      g.appendChild(c)});
  }
  cbuild();var _al=applyLook;applyLook=function(){_al();extra()};applyLook();
  bmDraw();extDraw();mDraw();tabDraw();


  // ---- music in the tab, browser-only tabs ----
  var MT=null,MI=0,INV=["https://inv.nadeko.net","https://yewtu.be","https://invidious.nerdvpn.de"];
  function docMeta(){
    var t=TABS[TA],ti,fv;
    if(PAGE==="browser"){ti=t.title||"New tab";fv=t.fav||symFav("browser")}
    else if(PAGE==="movies"&&MT){ti=MT.t;fv=MT.f||symFav("movies")}
    else if(PAGE==="home"){ti="Sugar";fv=ICO0}
    else{ti=pmeta(PAGE);fv=symFav(PAGE)}
    document.title=PAGE==="home"?"Sugar":ti+" \u00b7 Sugar";FAV.removeAttribute("type");FAV.href=fv}
  $("bw-extb").onclick=function(){$("extpop").classList.toggle("open")};
  document.addEventListener("click",function(e){if(!e.target.closest("#extpop,#bw-extb"))$("extpop").classList.remove("open")});
  function dec(s){var e=document.createElement("textarea");e.innerHTML=s;return e.value}
  function mFetch(q){
    var K=/^YOUR_/.test(CFG.YT_KEY||"")?"":(CFG.YT_KEY||"");
    if(K){
      var u=q?"search?part=snippet&type=video&videoCategoryId=10&maxResults=24&q="+encodeURIComponent(q):"videos?part=snippet&chart=mostPopular&videoCategoryId=10&maxResults=24&regionCode=US";
      return fetch("https://www.googleapis.com/youtube/v3/"+u+"&key="+K).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){return d.items.map(function(x){return{id:x.id.videoId||x.id,t:x.snippet.title,a:x.snippet.channelTitle}})});
    }
    var i=0;
    function nx(){if(i>=INV.length)return Promise.reject();var b=INV[i++];
      return fetch(b+(q?"/api/v1/search?type=video&q="+encodeURIComponent(q):"/api/v1/trending?type=music")).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){if(!d.length)throw 0;return d.filter(function(x){return x.videoId}).map(function(x){return{id:x.videoId,t:x.title,a:x.author}})}).catch(nx)}
    return nx();
  }
  function mSec(h,items){
    var s=el("section","mv-sec"),g=el("div","grid");s.appendChild(el("h2","",h));
    items.forEach(function(it,n){
      var b=el("button","mc"),im=el("img");b.type="button";im.alt="";im.loading="lazy";im.src="https://i.ytimg.com/vi/"+(it.id||"")+"/mqdefault.jpg";im.onerror=function(){im.style.visibility="hidden"};
      b.appendChild(im);b.appendChild(el("b","",dec(it.t)));b.appendChild(el("span","",dec(it.a||"")));
      b.onclick=function(){MQ=items;mPlayItem(n);$("mp").scrollIntoView({behavior:"smooth",block:"start"})};g.appendChild(b)});
    s.appendChild(g);return s}
  function mLoad(q){
    var L=$("m-list");L.innerHTML="";
    var rec=!q&&MR.length?mSec("Recently played",MR.map(function(r){return{t:r.t,p:r.p,id:r.p.v}})):null;
    mFetch(q).then(function(it){L.innerHTML="";if(rec)L.appendChild(rec);L.appendChild(mSec(q?"Results for \u201c"+q+"\u201d":"Popular music",it))}).catch(function(){
      L.innerHTML="";if(rec)L.appendChild(rec);
      L.appendChild(el("p","mv-note","Couldn't load music right now. Check your connection and try again, or set CFG.YT_KEY at the top of the script."))})}
  var mT;
  $("m-q").addEventListener("input",function(){clearTimeout(mT);var v=this.value.trim();if(ytParse(v))return;mT=setTimeout(function(){mLoad(v)},400)});
  $("m-q").addEventListener("keydown",function(e){if(e.key!=="Enter")return;var v=this.value.trim(),p=ytParse(v);
    if(p){MQ=[];mPlay(p);$("mp").scrollIntoView({behavior:"smooth",block:"center"})}else{clearTimeout(mT);mLoad(v)}});
  tabDraw();


  // ---- games (from the games folder next to this file) ----
  var GAMES=[["1","1.html","games/covers/truffled/1.webp"],["1 On 1 Soccer","1on1soccer2.html","games/covers/ckv/1on1soccer.jpg"],["1 On 1 Tennis","1on1tennis2.html","games/covers/ckv/1on1tennis.jpg"],["1 V 1 Lol","1v1lol2.html","games/covers/seraph/1v1lol.jpg"],["10 Minute Still Dawn","10minutestilldawn2.html","games/covers/ckv/10minutestilldawn.jpg"],["12 Mini Battles","12minibattles2.html","games/covers/ckv/12minibattles.jpg"],["2 Doom","2doom.html","games/covers/ckv/2doom.jpg"],["20 Minute Still Dawn","20minutestilldawn2.html","games/covers/ckv/20minutestilldawn.jpg"],["2048","2048.html","games/covers/ckv/2048.png"],["2048 Merge Run","2048mergerun2.html","games/covers/ckv/2048mergerun.jpg"],["3 D Bowling","3dbowling2.html","games/covers/ckv/3dbowling.jpg"],["3 Dash","3dash2.html","games/covers/ckv/3dash.webp"],["500 Caliber Contract Z","500calibercontractz2.html","games/covers/ckv/500calibercontractz.webp"],["60 Second Burger Run","60secondburgerrun2.html","games/covers/ckv/60secondburgerrun.jpg"],["8 Ball Classic","8ballclassic2.html","games/covers/ckv/8ballclassic.jpg"],["8 Ball Pool","8ballpool2.html","games/covers/ckv/8ballpool.jpg"],["99 Balls","99balls2.html","games/covers/ckv/99balls.png"],["99 Nights In The Forest","99nightsintheforest.html",""],["A Bite At Freddy S","abiteatfreddys2.html","games/covers/ckv/abiteatfreddys.jpg"],["A Dance Of Fire And Ice","adanceoffireandice2.html","games/covers/ckv/adanceoffireandice.jpg"],["A Difficult Game About Climbing","adifficultgameaboutclimbing2.html","games/covers/ckv/adifficultgameaboutclimbing.jpg"],["A Game About Feeding A Black Hole","agameaboutfeedingablackhole2.html","games/covers/ckv/agameaboutfeedingablackhole.jpg"],["A I","ai.html","games/covers/ckv/ai.png"],["A Small Worldcup","asmallworldcup2.html","games/covers/ckv/asmallworldcup.jpg"],["Abandoned","abandoned.html","games/covers/ckv/abandoned.jpg"],["Abandoned 3","abandoned32.html","games/covers/ckv/abandoned3.jpg"],["Academy Tale","academytale.html","games/covers/ckv/academytale.png"],["Achievement Unlocked","achievementunlocked22.html","games/covers/ckv/achievementunlocked.jpg"],["Achievement Unlocked 2","achievementunlocked2.html","games/covers/ckv/achievementunlocked2.png"],["Achievement Unlocked 3","achievementunlocked32.html","games/covers/ckv/achievementunlocked3.png"],["Achievement Unlocked 4","achievementunlocked4.html",""],["Adventure Capitalist","adventurecapitalist2.html","games/covers/ckv/adventurecapitalist.jpg"],["Adventure Drivers","adventuredrivers2.html","games/covers/ckv/adventuredrivers.jpg"],["Aga Rio","agario2.html","games/covers/ckv/agario.jpg"],["Age Of Empires","ageofempires2.html","games/covers/ckv/ageofempires.jpg"],["Ages Of Conflict","agesofconflict2.html","games/covers/ckv/agesofconflict.jpg"],["Alien Hominid","alienhominid2.html","games/covers/ckv/alienhominid.jpg"],["Amanda The Adventurer","amandatheadventurer2.html","games/covers/ckv/amandatheadventurer.jpg"],["Amaze","amaze.html","games/covers/ckv/amaze.png"],["Amazing Strange Rope Police","amazingstrangeropepolice2.html","games/covers/ckv/amazingstrangeropepolice.jpg"],["Among Us","amongus2.html","games/covers/ckv/amongus.png"],["Andys Apple Farm","andysapplefarm2.html","games/covers/ckv/andysapplefarm.jpg"],["Angry Birds","angrybirds2.html","games/covers/ckv/angrybirds.jpg"],["Angry Birds Chrome","angrybirdschrome2.html","games/covers/ckv/angrybirdschrome.jpg"],["Angry Birds Epic","angrybirdsepic2.html","games/covers/ckv/angrybirdsepic.jpg"],["Angry Birds Online","angrybirdsonline2.html","games/covers/ckv/angrybirdsonline.jpg"],["Angry Birds Showdown 2","angrybirdsshowdown2.html",""],["Animal Crossing","animalcrossing2.html","games/covers/ckv/animalcrossing.jpg"],["Animal Crossing Wild World","animalcrossingwildworld2.html","games/covers/ckv/animalcrossingwildworld.jpg"],["Anton Blast","antonblast.html","games/covers/ckv/antonblast.jpg"],["Apes Vs Helium","apesvshelium2.html","games/covers/ckv/apesvshelium.jpg"],["Aqua Park Io","aquaparkio2.html","games/covers/ckv/aquaparkio.jpg"],["Archery World Tour","archeryworldtour2.html","games/covers/ckv/archeryworldtour.jpg"],["Arthur S Nightmare 2","arthursnightmare2.html",""],["Asteroids","asteroids.html","games/covers/ckv/asteroids.jpg"],["Attack Hole","attackhole2.html","games/covers/ckv/attackhole.jpg"],["Awesome Tanks","awesometanks22.html","games/covers/ckv/awesometanks.jpg"],["Awesome Tanks 2","awesometanks2.html","games/covers/ckv/awesometanks2.jpg"],["Awesome Tanks 3","awesometanks3.html",""],["B Loons Tower Defense 1","bloonstowerdefense1.html",""],["B Loons Tower Defense 2","bloonstowerdefense2.html",""],["B Loons Tower Defense 3","bloonstowerdefense3.html",""],["B Loons Tower Defense 4","bloonstowerdefense4.html",""],["B Loons Tower Defense 5","bloonstowerdefense5.html",""],["B Lox Orz","bloxorz.html","games/covers/ckv/bloxorz.png"],["Back Rooms","backrooms.html","games/covers/ckv/backrooms.jpg"],["Bacon May Die","baconmaydie2.html","games/covers/ckv/baconmaydie.jpg"],["Bad Icecream","badicecream22.html","games/covers/ckv/badicecream.jpg"],["Bad Icecream 2","badicecream2.html","games/covers/ckv/badicecream2.jpg"],["Bad Icecream 3","badicecream32.html","games/covers/ckv/badicecream3.jpg"],["Bad Icecream 4","badicecream4.html",""],["Bad Monday Simulator","badmondaysimulator2.html","games/covers/ckv/badmondaysimulator.jpg"],["Bad Parenting 12","badparenting12.html",""],["Bad Piggies","badpiggies2.html","games/covers/ckv/badpiggies.webp"],["Bad Time Simulator","badtimesimulator2.html","games/covers/ckv/badtimesimulator.jpg"],["Bala Tro","balatro.html","games/covers/ckv/balatro.jpg"],["Bald Is Basics","baldisbasics2.html","games/covers/ckv/baldisbasics.jpg"],["Bald Is Basics Classic Remastered","baldisbasicsclassicremastered2.html","games/covers/ckv/baldisbasicsclassicremastered.jpg"],["Bald Is Basics Plus 2","baldisbasicsplus2.html",""],["Baldur S Gate 2","baldursgate22.html","games/covers/ckv/baldursgate2.webp"],["Ball Blast","ballblast2.html","games/covers/ckv/ballblast.webp"],["Banjo Kazooie","banjokazooie2.html","games/covers/ckv/banjokazooie.webp"],["Bank Robbery 2","bankrobbery2.html","games/covers/ckv/bankrobbery2.webp"],["Bank Robbery 2","bankrobbery22.html","games/covers/ckv/bankrobbery2.webp"],["Bank Robbery 3","bankrobbery32.html","games/covers/ckv/bankrobbery3.jpg"],["Bank Robbery 4","bankrobbery4.html",""],["Bart Bash","bartbash2.html","games/covers/ckv/bartbash.jpg"],["Bart Blast","bartblast2.html","games/covers/ckv/bartblast.jpg"],["Baseball Bros","baseballbros2.html","games/covers/ckv/baseballbros.jpg"],["Basket Battle","basketbattle2.html","games/covers/ckv/basketbattle.jpg"],["Basket Bros","basketbros2.html","games/covers/ckv/basketbros.jpg"],["Basket Random","basketrandom.html","games/covers/ckv/basketrandom.jpg"],["Basketball Fr Vr","basketballfrvr2.html","games/covers/ckv/basketballfrvr.jpg"],["Basketball Stars","basketballstars2.html","games/covers/ckv/basketballstars.jpg"],["Battle Simulator","battlesimulator2.html","games/covers/ckv/battlesimulator.webp"],["Bazooka Boy","bazookaboy2.html","games/covers/ckv/bazookaboy.jpg"],["Beat Block","beatblock2.html","games/covers/ckv/beatblock.jpg"],["Bend Y And The Ink Machine","bendyandtheinkmachine.html",""],["Bergen Truck","bergentruck.html","games/covers/ckv/bergentruck.jpg"],["Bf Dia 5 B","bfdia5b2.html","games/covers/truffled/bfdia5b.webp"],["Bf Dia 5 B 5302","bfdia5b5302.html",""],["Big Ice Tower Tiny Square","bigicetowertinysquare2.html","games/covers/ckv/bigicetowertinysquare.jpg"],["Big Neon Tower Tiny Square","bigneontowertinysquare.html","games/covers/ckv/bigneontowertinysquare.jpg"],["Big Tower Tiny Square","bigtowertinysquare22.html","games/covers/ckv/bigtowertinysquare.jpg"],["Big Tower Tiny Square 2","bigtowertinysquare2.html","games/covers/ckv/bigtowertinysquare2.jpg"],["Big Tower Tiny Square 3","bigtowertinysquare3.html",""],["Binding Of Issac Wrath Of The Lamb","bindingofissacwrathofthelamb.html",""],["Bit Gun Io","bitgunio2.html","games/covers/ckv/bitgunio.jpg"],["Bit Life","bitlife2.html","games/covers/ckv/bitlife.png"],["Bit Planes","bitplanes.html","games/covers/ckv/bitplanes.jpg"],["Blackjack","blackjack.html","games/covers/ckv/blackjack.jpg"],["Blade Ball","bladeball2.html","games/covers/ckv/bladeball.jpg"],["Block Blast","blockblast2.html","games/covers/ckv/blockblast.jpg"],["Block Post","blockpost.html","games/covers/ckv/blockpost.jpg"],["Blocky Snakes","blockysnakes2.html","games/covers/ckv/blockysnakes.jpg"],["Blood Money","bloodmoney2.html","games/covers/ckv/bloodmoney.jpg"],["Blum G Is Lime","blumgislime2.html","games/covers/ckv/blumgislime.jpg"],["Blum Gi Racers","blumgiracers2.html","games/covers/ckv/blumgiracers.avif"],["Blum Gi Rocket","blumgirocket2.html","games/covers/ckv/blumgirocket.jpg"],["Bob The Robber 2","bobtherobber22.html","games/covers/ckv/bobtherobber2.jpg"],["Bomberman World","bombermanworld2.html","games/covers/ckv/bombermanworld.jpg"],["Boom Slingers Re Boom","boomslingersreboom2.html","games/covers/ckv/boomslingersreboom.jpg"],["Bottle Jump 3 D","bottlejump3d2.html","games/covers/ckv/bottlejump3d.jpg"],["Bounce Masters","bouncemasters2.html","games/covers/ckv/bouncemasters.jpg"],["Bow Masters","bowmasters2.html","games/covers/ckv/bowmasters.jpg"],["Boxing Random","boxingrandom2.html","games/covers/ckv/boxingrandom.webp"],["Brawl Guys Io","brawlguysio2.html","games/covers/ckv/brawlguysio.jpg"],["Brawl Stars","brawlstars2.html","games/covers/ckv/brawlstars.jpg"],["Bridge Race","bridgerace2.html","games/covers/ckv/bridgerace.jpg"],["Brot A To","brotato.html","games/covers/ckv/brotato.jpg"],["Buckshot Roulette","buckshotroulette2.html","games/covers/ckv/buckshotroulette.jpg"],["Build A Big Army","buildabigarmy2.html","games/covers/ckv/buildabigarmy.jpg"],["Build A Plane","buildaplane2.html","games/covers/ckv/buildaplane.jpg"],["Build A Queen","buildaqueen2.html","games/covers/ckv/buildaqueen.jpg"],["Build Now Gg","buildnowgg2.html","games/covers/ckv/buildnowgg.jpg"],["Bullet Force","bulletforce.html","games/covers/ckv/bulletforce.jpg"],["Burrito Bison","burritobison2.html","games/covers/ckv/burritobison.jpg"],["Busta Loop","bustaloop2.html","games/covers/ckv/bustaloop.jpg"],["Buster Jam","busterjam2.html","games/covers/ckv/busterjam.jpg"],["C Irc Loo","circloo.html","games/covers/ckv/circloo.jpg"],["C Irc Loo","circloo22.html","games/covers/ckv/circloo.jpg"],["Call Of Duty 4 Modern Warfare","callofduty4modernwarfare.html",""],["Call Of Duty Black Ops","callofdutyblackops2.html","games/covers/ckv/callofdutyblackops.jpg"],["Call Of Duty World At War","callofdutyworldatwar2.html","games/covers/ckv/callofdutyworldatwar.jpg"],["Camouflage And Sniper","camouflageandsniper2.html","games/covers/ckv/camouflageandsniper.jpg"],["Candy Crush","candycrush2.html","games/covers/ckv/candycrush.jpg"],["Cannon Basketball","cannonbasketball22.html","games/covers/ckv/cannonbasketball.jpg"],["Cannon Basketball 2","cannonbasketball2.html","games/covers/ckv/cannonbasketball2.jpg"],["Cannon Basketball 3","cannonbasketball3.html",""],["Cannonballs 3 D","cannonballs3d2.html","games/covers/ckv/cannonballs3d.jpg"],["Capybara Click Er","capybaraclicker2.html","games/covers/ckv/capybaraclicker.jpg"],["Car Rom Clash","carromclash2.html","games/covers/ckv/carromclash.jpg"],["Car Survival 3 D","carsurvival3d2.html","games/covers/ckv/carsurvival3d.jpg"],["Castlevania The Adventure","castlevaniatheadventure2.html","games/covers/ckv/castlevaniatheadventure.jpg"],["Cat Connection","catconnection2.html","games/covers/ckv/catconnection.png"],["Cat Gunner Super Zombie Shoot","catgunnersuperzombieshoot.html",""],["Cave Story","cavestory2.html","games/covers/ckv/cavestory.jpg"],["Celeste","celeste.html","games/covers/ckv/celeste.jpg"],["Celeste Pico","celestepico2.html","games/covers/ckv/celestepico.png"],["Cg Fc 25","cgfc252.html","games/covers/ckv/cgfc25.jpg"],["Chat","chat.html",""],["Cheese Chomper S 3 D","cheesechompers3d2.html","games/covers/ckv/cheesechompers3d.jpg"],["Cheese Rolling","cheeserolling2.html","games/covers/ckv/cheeserolling.jpg"],["Chess","chess.html","games/covers/ckv/chess.jpg"],["Chess Classic","chessclassic2.html","games/covers/ckv/chessclassic.jpg"],["Chi I Kawa Puzzle","chiikawapuzzle2.html","games/covers/ckv/chiikawapuzzle.jpg"],["Choppy Or C","choppyorc2.html","games/covers/ckv/choppyorc.png"],["City Defense","citydefense2.html","games/covers/ckv/citydefense.jpg"],["City Smash","citysmash2.html","games/covers/ckv/citysmash.jpg"],["Clash Of Vikings","clashofvikings2.html","games/covers/ckv/clashofvikings.jpg"],["Class Of 09","classof09.html","games/covers/ckv/classof09.jpg"],["Class Of 09 The Flipside","classof09theflipside2.html","games/covers/ckv/classof09theflipside.jpg"],["Class Of 09 There Up","classof09thereup.html",""],["Clothing Shop 3 D","clothingshop3d2.html","games/covers/ckv/clothingshop3d.jpg"],["Clover Pit","cloverpit2.html","games/covers/ckv/cloverpit.jpg"],["Cluster Rush","clusterrush2.html","games/covers/ckv/clusterrush.jpg"],["Color Match","colormatch2.html","games/covers/ckv/colormatch.jpg"],["Color Water Sort 3 D","colorwatersort3d2.html","games/covers/ckv/colorwatersort3d.jpg"],["Command Conquer","commandconquer.html",""],["Cookie Clicker","cookieclicker2.html","games/covers/ckv/cookieclicker.jpg"],["Cool Cars Run 3 D","coolcarsrun3d2.html","games/covers/ckv/coolcarsrun3d.jpg"],["Core Ball","coreball.html","games/covers/ckv/coreball.jpg"],["Count Masters Stick Man Games","countmastersstickmangames2.html","games/covers/ckv/countmastersstickmangames.jpg"],["Counter Strike 082","counterstrike082.html",""],["Counter Strike 16","counterstrike16.html",""],["Counter Striked S","counterstrikeds2.html","games/covers/ckv/counterstrikeds.jpg"],["Crash Bandicoot","crashbandicoot22.html","games/covers/ckv/crashbandicoot.jpg"],["Crash Bandicoot 2","crashbandicoot2.html","games/covers/ckv/crashbandicoot2.jpg"],["Crash Bandicoot 3","crashbandicoot32.html","games/covers/ckv/crashbandicoot3.jpg"],["Crash Bandicoot 4","crashbandicoot4.html",""],["Crazy Cars","crazycars2.html","games/covers/ckv/crazycars.jpg"],["Crazy Cattle 3 D","crazycattle3d2.html","games/covers/ckv/crazycattle3d.jpg"],["Crazy Chicken 3 D","crazychicken3d2.html","games/covers/ckv/crazychicken3d.jpg"],["Crazy Kitty 3 D","crazykitty3d2.html","games/covers/ckv/crazykitty3d.jpg"],["Cross Y Road","crossyroad2.html","games/covers/ckv/crossyroad.jpg"],["Crush Cars 3 D","crushcars3d2.html","games/covers/ckv/crushcars3d.jpg"],["Cs Go Click Er","csgoclicker2.html","games/covers/ckv/csgoclicker.jpg"],["Cube Field","cubefield.html","games/covers/ckv/cubefield.jpg"],["Cup Head","cuphead.html","games/covers/ckv/cuphead.png"],["Customer Support","customersupport2.html","games/covers/ckv/customersupport.jpg"],["Cut The Rope","cuttherope2.html","games/covers/ckv/cuttherope.jpg"],["Cut The Rope 1","cuttherope12.html","games/covers/ckv/cuttherope1.jpg"],["Cut The Rope Holiday Gift","cuttheropeholidaygift.html",""],["Cut The Rope Time Travel","cuttheropetimetravel2.html","games/covers/ckv/cuttheropetimetravel.jpg"],["Da Dish","dadish.html","games/covers/ckv/dadish.jpg"],["Da Dish","dadish22.html","games/covers/ckv/dadish.jpg"],["Da Dish 3","dadish32.html","games/covers/ckv/dadish3.jpg"],["Da Dish 3 D","dadish3d2.html","games/covers/ckv/dadish3d.jpg"],["Daily Da Dish","dailydadish2.html","games/covers/ckv/dailydadish.jpg"],["Dal Gona Candy Honeycomb Cookie","dalgonacandyhoneycombcookie2.html","games/covers/ckv/dalgonacandyhoneycombcookie.jpg"],["Dan The Man","dantheman2.html","games/covers/ckv/dantheman.jpg"],["Dang An Ron Pa","danganronpa.html","games/covers/ckv/danganronpa.jpg"],["Dead Plate","deadplate2.html","games/covers/ckv/deadplate.jpg"],["Dead Tapes","deadtapes2.html","games/covers/ckv/deadtapes.jpg"],["Death Run 3 D","deathrun3d2.html","games/covers/ckv/deathrun3d.jpg"],["Delta Rune","deltarune.html","games/covers/ckv/deltarune.png"],["Delta Traveler","deltatraveler.html","games/covers/ckv/deltatraveler.webp"],["Destiny Run 3 D","destinyrun3d2.html","games/covers/ckv/destinyrun3d.jpg"],["Destroy The Car 3 D","destroythecar3d2.html","games/covers/ckv/destroythecar3d.jpg"],["Diablo","diablo.html","games/covers/ckv/diablo.jpg"],["Diamond Seeker","diamondseeker2.html","games/covers/ckv/diamondseeker.jpg"],["Dice A Million","diceamillion2.html","games/covers/ckv/diceamillion.jpg"],["Dig Deep","digdeep2.html","games/covers/ckv/digdeep.jpg"],["Do Not Take This Cat Home","donottakethiscathome2.html","games/covers/ckv/donottakethiscathome.jpg"],["Doge Miner","dogeminer22.html","games/covers/ckv/dogeminer.png"],["Doge Miner 2","dogeminer2.html","games/covers/ckv/dogeminer2.jpg"],["Doge Miner 3","dogeminer3.html",""],["Doki Doki Literature Club","dokidokiliteratureclub.html",""],["Donkey Kong","donkeykong2.html","games/covers/ckv/donkeykong.webp"],["Dont You Lecture Me","dontyoulectureme2.html","games/covers/ckv/dontyoulectureme.jpg"],["Doodle Jump","doodlejump2.html","games/covers/ckv/doodlejump.jpg"],["Doom","doom.html","games/covers/seraph/doom.jpg"],["Doom","doom22.html","games/covers/seraph/doom.jpg"],["Doom 3","doom32.html","games/covers/ckv/doom3.jpg"],["Doom 64","doom642.html","games/covers/ckv/doom64.jpg"],["Dragon Vs Bricks","dragonvsbricks2.html","games/covers/ckv/dragonvsbricks.jpg"],["Draw Climber","drawclimber2.html","games/covers/ckv/drawclimber.jpg"],["Draw Joust","drawjoust2.html","games/covers/ckv/drawjoust.jpg"],["Draw The Hill","drawthehill2.html","games/covers/ckv/drawthehill.jpg"],["Draw The Line","drawtheline2.html","games/covers/ckv/drawtheline.jpg"],["Dread Head Parkour","dreadheadparkour2.html","games/covers/ckv/dreadheadparkour.jpg"],["Drift Boss","driftboss2.html","games/covers/ckv/driftboss.jpg"],["Drift Hunters","drifthunters2.html","games/covers/ckv/drifthunters.jpg"],["Drive Mad","drivemad2.html","games/covers/ckv/drivemad.jpg"],["Driven Wild","drivenwild2.html","games/covers/ckv/drivenwild.jpg"],["Duck Life","ducklife22.html","games/covers/seraph/ducklife.jpg"],["Duck Life 1","ducklife12.html","games/covers/ckv/ducklife1.jpg"],["Duck Life 3","ducklife32.html","games/covers/ckv/ducklife3.jpg"],["Duck Life 4","ducklife42.html","games/covers/ckv/ducklife4.jpg"],["Duck Life 5","ducklife52.html","games/covers/ckv/ducklife5.jpg"],["Duck Life 6 Space","ducklife6space2.html","games/covers/ckv/ducklife6space.jpg"],["Duck Life 7 Battle","ducklife7battle2.html","games/covers/ckv/ducklife7battle.jpg"],["Duck Life 8","ducklife82.html","games/covers/ckv/ducklife8.jpg"],["Dumb Ways To Die","dumbwaystodie2.html","games/covers/ckv/dumbwaystodie.jpg"],["Egg Y Car","eggycar2.html","games/covers/ckv/eggycar.jpg"],["Elastic Man","elasticman2.html","games/covers/ckv/elasticman.jpg"],["Emulator Js","emulatorjs2.html","games/covers/ckv/emulatorjs.png"],["End Roll","endroll.html","games/covers/ckv/endroll.png"],["Endo Parasitic","endoparasitic.html","games/covers/ckv/endoparasitic.jpg"],["Endo Parasitic","endoparasitic22.html","games/covers/ckv/endoparasitic.jpg"],["Escape Road","escaperoad22.html","games/covers/ckv/escaperoad.jpg"],["Escape Road 2","escaperoad2.html","games/covers/ckv/escaperoad2.jpg"],["Escape Road 3","escaperoad32.html","games/covers/ckv/escaperoad3.jpg"],["Escape Road 4","escaperoad4.html",""],["Evil Glitch","evilglitch2.html","games/covers/ckv/evilglitch.jpg"],["Evo War Sio","evowarsio2.html","games/covers/ckv/evowarsio.jpg"],["Evolving Bombs 3 D","evolvingbombs3d2.html","games/covers/ckv/evolvingbombs3d.jpg"],["F Naf 2","fnaf2.html","games/covers/ckv/fnaf2.webp"],["F Naf 3","fnaf3.html","games/covers/ckv/fnaf3.jpg"],["F Naf 4","fnaf4.html","games/covers/ckv/fnaf4.webp"],["F Naf 4 Halloween","fnaf4halloween.html","games/covers/ckv/fnaf4halloween.jpg"],["F Naf Pizza Sim","fnafpizzasim.html","games/covers/ckv/fnafpizzasim.jpg"],["F Naf Sister Location","fnafsisterlocation.html","games/covers/ckv/fnafsisterlocation.jpg"],["F Naf World","fnafworld.html","games/covers/ckv/fnafworld.jpg"],["Fallout","fallout.html","games/covers/truffled/fallout.webp"],["Fallout","fallout22.html","games/covers/truffled/fallout.webp"],["Fancy Pants Adventure","fancypantsadventure22.html","games/covers/ckv/fancypantsadventure.jpg"],["Fancy Pants Adventure 2","fancypantsadventure2.html","games/covers/ckv/fancypantsadventure2.jpg"],["Fancy Pants Adventure 3","fancypantsadventure32.html","games/covers/ckv/fancypantsadventure3.jpg"],["Fancy Pants Adventure 4","fancypantsadventure4.html",""],["Fancy Pants Adventure 4 Part 1","fancypantsadventure4part12.html","games/covers/ckv/fancypantsadventure4part1.jpg"],["Fancy Pants Adventure 4 Part 2","fancypantsadventure4part22.html","games/covers/ckv/fancypantsadventure4part2.jpg"],["Fashion Battle","fashionbattle2.html","games/covers/ckv/fashionbattle.jpg"],["Fears To Fathom Home Alone","fearstofathomhomealone.html",""],["Final Earth 2","finalearth22.html","games/covers/ckv/finalearth2.png"],["Final Fantasy Vii","finalfantasyvii2.html","games/covers/ckv/finalfantasyvii.jpg"],["Find The Alien","findthealien2.html","games/covers/ckv/findthealien.jpg"],["Fire And Frost Master","fireandfrostmaster2.html","games/covers/ckv/fireandfrostmaster.jpg"],["Fire Boy And Water Girl","fireboyandwatergirl22.html","games/covers/ckv/fireboyandwatergirl.jpg"],["Fire Boy And Water Girl 2","fireboyandwatergirl2.html","games/covers/ckv/fireboyandwatergirl2.jpg"],["Fire Boy And Water Girl 3","fireboyandwatergirl32.html","games/covers/ckv/fireboyandwatergirl3.jpg"],["Fire Boy And Water Girl 4","fireboyandwatergirl4.html",""],["Fish","fish.html","games/covers/ckv/fish.jpg"],["Fitness Empire","fitnessempire2.html","games/covers/ckv/fitnessempire.jpg"],["Five Nights At Candy S","fivenightsatcandys22.html","games/covers/ckv/fivenightsatcandys.jpg"],["Five Nights At Candy S 2","fivenightsatcandys2.html","games/covers/ckv/fivenightsatcandys2.jpg"],["Five Nights At Candy S 3","fivenightsatcandys3.html",""],["Five Nights At Epstein S","fivenightsatepsteins2.html","games/covers/ckv/fivenightsatepsteins.jpg"],["Five Nights At Freddy S","fivenightsatfreddys.html",""],["Five Nights At Freddy S 2","fivenightsatfreddys2.html",""],["Five Nights At Freddy S 3","fivenightsatfreddys3.html",""],["Five Nights At Freddy S 4","fivenightsatfreddys4.html",""],["Five Nights At Freddy S 4 Halloween","fivenightsatfreddys4halloween.html",""],["Five Nights At Freddy S Pizza Simulator","fivenightsatfreddyspizzasimulator.html",""],["Five Nights At Freddy S Sister Location","fivenightsatfreddyssisterlocation.html",""],["Five Nights At Freddy S Ultimate Custom Night","fivenightsatfreddysultimatecustomnight.html",""],["Five Nights At Freddy S World","fivenightsatfreddysworld.html",""],["Five Nights At Winston S","fivenightsatwinstons2.html","games/covers/ckv/fivenightsatwinstons.jpg"],["Flap Py Bird","flappybird2.html","games/covers/ckv/flappybird.jpg"],["Flap Py Dunk","flappydunk2.html","games/covers/ckv/flappydunk.png"],["Flick Goal","flickgoal2.html","games/covers/ckv/flickgoal.jpg"],["Flip Master","flipmaster2.html","games/covers/ckv/flipmaster.jpg"],["Flying Gorilla 3 D","flyinggorilla3d2.html","games/covers/ckv/flyinggorilla3d.jpg"],["Fna Fu Cn","fnafucn.html","games/covers/ckv/fnafucn.jpg"],["Football Bros","footballbros2.html","games/covers/ckv/footballbros.jpg"],["For Kn Sausage","forknsausage2.html","games/covers/ckv/forknsausage.jpg"],["Fort Zone Battle Royale","fortzonebattleroyale2.html","games/covers/ckv/fortzonebattleroyale.jpg"],["Friday Night Funk In","fridaynightfunkin.html",""],["Friday Night Funk In Vs Hat Sun Emi Ku","fridaynightfunkinvshatsunemiku.html",""],["Fruit Ninja","fruitninja2.html","games/covers/ckv/fruitninja.webp"],["Funny Shooter 2","funnyshooter22.html","games/covers/ckv/funnyshooter2.jpg"],["Fused 240","fused2402.html","games/covers/ckv/fused240.jpg"],["Ga Cha Life","gachalife2.html","games/covers/ckv/gachalife.webp"],["Ga Cha Verse","gachaverse2.html","games/covers/ckv/gachaverse.webp"],["Game Page","gamepage.html",""],["Generic Fighter Maybe","genericfightermaybe2.html","games/covers/ckv/genericfightermaybe.png"],["Geometry Dash","geometrydash2.html","games/covers/ckv/geometrydash.jpg"],["Geometry Dash Lite","geometrydashlite2.html","games/covers/ckv/geometrydashlite.jpg"],["Geometry Dash Sub Zero","geometrydashsubzero2.html","games/covers/ckv/geometrydashsubzero.jpg"],["Geometry Dash World","geometrydashworld2.html","games/covers/ckv/geometrydashworld.webp"],["Get Yoked","getyoked2.html","games/covers/ckv/getyoked.jpg"],["Getaway Shootout","getawayshootout2.html","games/covers/ckv/getawayshootout.jpg"],["Getting Over It","gettingoverit2.html","games/covers/ckv/gettingoverit.jpg"],["Giant Wanted","giantwanted2.html","games/covers/ckv/giantwanted.jpg"],["Gimme The Air Pod","gimmetheairpod2.html","games/covers/ckv/gimmetheairpod.jpg"],["Glad I Hoppers","gladihoppers.html","games/covers/ckv/gladihoppers.jpg"],["Gobble","gobble.html","games/covers/ckv/gobble.jpg"],["Goblin Goop Max Xing","goblingoopmaxxing2.html","games/covers/ckv/goblingoopmaxxing.jpg"],["Gods Flesh","godsflesh2.html","games/covers/ckv/godsflesh.jpg"],["Godzilla Dai Kai Ju Battle Royale 2","godzilladaikaijubattleroyale2.html",""],["Going Balls","goingballs2.html","games/covers/ckv/goingballs.jpg"],["Google Baseball","googlebaseball2.html","games/covers/ckv/googlebaseball.jpg"],["Google Dino","googledino2.html","games/covers/ckv/googledino.png"],["Google Feud","googlefeud2.html","games/covers/ckv/googlefeud.jpg"],["Gorilla Tag","gorillatag2.html","games/covers/ckv/gorillatag.jpg"],["Grand Theft Auto","grandtheftauto.html",""],["Grand Theft Auto 2","grandtheftauto2.html",""],["Grand Theft Auto Advance","grandtheftautoadvance.html",""],["Grand Theft Auto Chinatown Wars","grandtheftautochinatownwars.html",""],["Grand Theft Auto Iii","grandtheftautoiii2.html","games/covers/ckv/grandtheftautoiii.jpg"],["Grand Theft Auto Iv","grandtheftautoiv2.html","games/covers/ckv/grandtheftautoiv.jpg"],["Grand Theft Auto Vice City","grandtheftautovicecity.html",""],["Grand Theft Autos An Andreas","grandtheftautosanandreas2.html","games/covers/ckv/grandtheftautosanandreas.jpg"],["Granny","granny.html","games/covers/ckv/granny.jpg"],["Granny","granny22.html","games/covers/ckv/granny.jpg"],["Granny 3","granny32.html","games/covers/ckv/granny3.jpg"],["Gro On Gro On Babe Y","groongroonbabey2.html","games/covers/ckv/groongroonbabey.png"],["Grow De Nio","growdenio2.html","games/covers/ckv/growdenio.jpg"],["Guess Their Answer","guesstheiranswer2.html","games/covers/ckv/guesstheiranswer.jpg"],["Gun Clone","gunclone2.html","games/covers/ckv/gunclone.jpg"],["Gun Spin","gunspin.html","games/covers/ckv/gunspin.jpg"],["Gunrunner","gunrunner2.html","games/covers/ckv/gunrunner.jpg"],["Half Life","halflife2.html","games/covers/ckv/halflife.jpg"],["Half Life Opposing Force","halflifeopposingforce2.html","games/covers/ckv/halflifeopposingforce.jpg"],["Happy Sheep Ies","happysheepies2.html","games/covers/ckv/happysheepies.jpg"],["Happy Wheels","happywheels2.html","games/covers/ckv/happywheels.png"],["Harvest Io","harvestio2.html","games/covers/ckv/harvestio.jpg"],["Helios Browser","heliosbrowser2.html","games/covers/ckv/heliosbrowser.png"],["Helix Jump","helixjump2.html","games/covers/ckv/helixjump.jpg"],["Hell Taker","helltaker.html","games/covers/ckv/helltaker.jpg"],["Henry Stick Min Breaking The Bank","henrystickminbreakingthebank.html",""],["Henry Stick Min Escaping The Prison","henrystickminescapingtheprison.html",""],["Henry Stick Min Fleeing The Complex","henrystickminfleeingthecomplex.html",""],["Henry Stick Min Infiltrating The Airship","henrystickmininfiltratingtheairship.html",""],["Henry Stick Min Stealing The Diamond","henrystickminstealingthediamond.html",""],["Hiden Seek","hidenseek2.html","games/covers/ckv/hidenseek.jpg"],["High Heels","highheels2.html","games/covers/ckv/highheels.jpg"],["Highway Racer","highwayracer22.html","games/covers/ckv/highwayracer.jpg"],["Highway Racer 2","highwayracer2.html","games/covers/ckv/highwayracer2.jpg"],["Highway Racer 2 Remastered","highwayracer2remastered2.html","games/covers/ckv/highwayracer2remastered.jpg"],["Highway Racer 3","highwayracer3.html",""],["Hill Climb Racing Lite","hillclimbracinglite.html",""],["Hollow Knight","hollowknight2.html","games/covers/ckv/hollowknight.jpg"],["Hollow Knight Silk Song","hollowknightsilksong2.html","games/covers/ckv/hollowknightsilksong.jpg"],["Hotline Miami","hotlinemiami2.html","games/covers/ckv/hotlinemiami.jpg"],["House Of Hazards","houseofhazards2.html","games/covers/ckv/houseofhazards.jpg"],["Hula Hoop Race","hulahooprace2.html","games/covers/ckv/hulahooprace.jpg"],["Human Expenditure Program","humanexpenditureprogram2.html","games/covers/ckv/humanexpenditureprogram.jpg"],["Hy Pper Sandbox","hyppersandbox2.html","games/covers/ckv/hyppersandbox.png"],["I Have No Mouth And I Must Scream","ihavenomouthandimustscream2.html","games/covers/ckv/ihavenomouthandimustscream.png"],["I Woke Up Next To You Again","iwokeupnexttoyouagain2.html","games/covers/ckv/iwokeupnexttoyouagain.png"],["Ice Dodo","icedodo2.html","games/covers/ckv/icedodo.png"],["Idle Breakout","idlebreakout2.html","games/covers/ckv/idlebreakout.jpg"],["Idle Lumber Inc","idlelumberinc2.html","games/covers/ckv/idlelumberinc.jpg"],["Idle Mining Empire","idleminingempire2.html","games/covers/ckv/idleminingempire.jpg"],["Idled Ice","idledice2.html","games/covers/ckv/idledice.jpg"],["In Fin Imo Es","infinimoes.html","games/covers/ckv/infinimoes.jpg"],["Infinite Craft","infinitecraft2.html","games/covers/ckv/infinitecraft.jpg"],["Iron Lung","ironlung2.html","games/covers/ckv/ironlung.jpg"],["Jelly Drift","jellydrift2.html","games/covers/ckv/jellydrift.jpg"],["Jelly Mario","jellymario2.html","games/covers/ckv/jellymario.jpg"],["Jelly Restaurant","jellyrestaurant2.html","games/covers/ckv/jellyrestaurant.jpg"],["Jetpack Joyride","jetpackjoyride2.html","games/covers/ckv/jetpackjoyride.jpg"],["Johnny Trigger","johnnytrigger2.html","games/covers/ckv/johnnytrigger.jpg"],["Jojo S Bizarre Adventure","jojosbizarreadventure.html",""],["Journey Downhill","journeydownhill2.html","games/covers/ckv/journeydownhill.jpg"],["Just Fall Lol","justfalllol2.html","games/covers/ckv/justfalllol.jpg"],["Kaj I Run","kajirun2.html","games/covers/ckv/kajirun.jpg"],["Karlson","karlson.html","games/covers/ckv/karlson.jpg"],["Kindergarten","kindergarten.html",""],["Kindergarten 2","kindergarten22.html","games/covers/ckv/kindergarten2.jpg"],["Kindergarten 3","kindergarten32.html","games/covers/ckv/kindergarten3.jpg"],["Kirby S Adventure","kirbysadventure2.html","games/covers/ckv/kirbysadventure.webp"],["Kirby Soft Wet","kirbysoftwet.html",""],["Kitchen Bazar","kitchenbazar2.html","games/covers/ckv/kitchenbazar.jpg"],["Kitty Toy","kittytoy2.html","games/covers/ckv/kittytoy.jpg"],["Kou Rio","kourio2.html","games/covers/ckv/kourio.jpg"],["Lacey S Flash Games","laceysflashgames2.html","games/covers/ckv/laceysflashgames.jpg"],["Layers Roll","layersroll2.html","games/covers/ckv/layersroll.jpg"],["Lazy Jumper","lazyjumper2.html","games/covers/ckv/lazyjumper.jpg"],["Learn To Fly","learntofly22.html","games/covers/ckv/learntofly.jpg"],["Learn To Fly 2","learntofly2.html","games/covers/ckv/learntofly2.jpg"],["Learn To Fly 3","learntofly32.html","games/covers/ckv/learntofly3.webp"],["Learn To Fly 4","learntofly4.html",""],["Learn To Fly Idle","learntoflyidle2.html","games/covers/ckv/learntoflyidle.jpg"],["Legend Of Zelda Links Awakening","legendofzeldalinksawakening.html",""],["Legends Of Zelda Ocarina Of Time","legendsofzeldaocarinaoftime.html",""],["Lego Batman 2 Dc Superheroes","legobatman2dcsuperheroes2.html","games/covers/ckv/legobatman2dcsuperheroes.jpg"],["Lego Batman The Videogame","legobatmanthevideogame2.html","games/covers/ckv/legobatmanthevideogame.webp"],["Level Devil","leveldevil2.html","games/covers/ckv/leveldevil.jpg"],["Line Rider","linerider2.html","games/covers/ckv/linerider.jpg"],["Little Alchemy","littlealchemy22.html","games/covers/ckv/littlealchemy.png"],["Little Alchemy 2","littlealchemy2.html","games/covers/ckv/littlealchemy2.png"],["Little Alchemy 3","littlealchemy3.html",""],["Little Run Mo","littlerunmo2.html","games/covers/ckv/littlerunmo.jpg"],["Littlebigplanet","littlebigplanet2.html","games/covers/ckv/littlebigplanet.jpg"],["Look Outside","lookoutside2.html","games/covers/ckv/lookoutside.jpg"],["Love Letters","loveletters2.html","games/covers/ckv/loveletters.jpg"],["Mad Al In Stunt Cars 2","madalinstuntcars22.html","games/covers/ckv/madalinstuntcars2.jpg"],["Mad Al In Stunt Cars 3","madalinstuntcars32.html","games/covers/ckv/madalinstuntcars3.jpg"],["Madness Combat Project Nexus Classic","madnesscombatprojectnexusclassic.html",""],["Magic Tiles 3","magictiles32.html","games/covers/ckv/magictiles3.jpg"],["Make A Super Boat","makeasuperboat2.html","games/covers/ckv/makeasuperboat.jpg"],["Make Overrun","makeoverrun2.html","games/covers/ckv/makeoverrun.jpg"],["Man Runner 2048","manrunner20482.html","games/covers/ckv/manrunner2048.jpg"],["Mario Tennis","mariotennis2.html","games/covers/ckv/mariotennis.jpg"],["Max Payne","maxpayne2.html","games/covers/ckv/maxpayne.jpg"],["Maze Speedrun","mazespeedrun2.html","games/covers/ckv/mazespeedrun.jpg"],["Meat Boy","meatboy.html","games/covers/ckv/meatboy.jpg"],["Mega Car Jumps","megacarjumps2.html","games/covers/ckv/megacarjumps.jpg"],["Melon Playground","melonplayground2.html","games/covers/ckv/melonplayground.jpg"],["Merge Harvest","mergeharvest2.html","games/covers/ckv/mergeharvest.jpg"],["Metal Gear Solid","metalgearsolid2.html","games/covers/ckv/metalgearsolid.jpg"],["Metroid Zero Mission","metroidzeromission2.html","games/covers/ckv/metroidzeromission.jpg"],["Mi Side","miside.html","games/covers/ckv/miside.jpg"],["Midnight Shift","midnightshift2.html","games/covers/ckv/midnightshift.jpg"],["Milk Inside A Bag Of Milk Inside A Bag Of Milk","milkinsideabagofmilkinsideabagofmilk.html",""],["Milk Outside A Bag Of Milk Outside A Bag Of Milk","milkoutsideabagofmilkoutsideabagofmilk.html",""],["Mind Wave","mindwave.html","games/covers/ckv/mindwave.jpg"],["Minecraft 1122","minecraft1122.html",""],["Minecraft 1214","minecraft1214.html",""],["Minecraft 152","minecraft152.html",""],["Minecraft 188","minecraft188.html",""],["Minecraft Alpha 126","minecraftalpha126.html",""],["Minecraft Beta 13","minecraftbeta13.html",""],["Minecraft Beta 173","minecraftbeta173.html",""],["Minecraft In Dev 2","minecraftindev2.html",""],["Minecraft Pocket Edition","minecraftpocketedition2.html","games/covers/ckv/minecraftpocketedition.jpg"],["Minesweeper Mania","minesweepermania2.html","games/covers/ckv/minesweepermania.jpg"],["Minesweeper Plus","minesweeperplus2.html","games/covers/ckv/minesweeperplus.jpg"],["Mini Crosswords","minicrosswords2.html","games/covers/ckv/minicrosswords.png"],["Mob Control","mobcontrol2.html","games/covers/ckv/mobcontrol.jpg"],["Mobile","mobile.html",""],["Money Rush","moneyrush2.html","games/covers/ckv/moneyrush.jpg"],["Monkey Mart","monkeymart2.html","games/covers/ckv/monkeymart.jpg"],["Monster Box 3 D","monsterbox3d2.html","games/covers/ckv/monsterbox3d.jpg"],["Monster Tracks","monstertracks2.html","games/covers/ckv/monstertracks.jpg"],["Mortal Kombat Advance","mortalkombatadvance2.html","games/covers/ckv/mortalkombatadvance.jpg"],["Moto X 3 M","motox3m22.html","games/covers/ckv/motox3m.jpg"],["Moto X 3 M 2","motox3m2.html","games/covers/ckv/motox3m2.jpg"],["Moto X 3 M 3","motox3m32.html","games/covers/ckv/motox3m3.jpg"],["Moto X 3 M 4","motox3m4.html",""],["Moto X 3 M Pool Party","motox3mpoolparty2.html","games/covers/ckv/motox3mpoolparty.png"],["Moto X 3 M Spooky","motox3mspooky2.html","games/covers/ckv/motox3mspooky.jpg"],["Moto X 3 M Winter","motox3mwinter2.html","games/covers/ckv/motox3mwinter.jpg"],["Mountain Bike Racer","mountainbikeracer2.html","games/covers/ckv/mountainbikeracer.png"],["Mutilate A Doll 2","mutilateadoll22.html","games/covers/ckv/mutilateadoll2.png"],["My Teardrop","myteardrop.html","games/covers/ckv/myteardrop.png"],["Nautili Sos 2","nautilisos2.html",""],["Nazi Zombies Portable","nazizombiesportable.html",""],["Needy Streamer Overload","needystreameroverload2.html","games/covers/ckv/needystreameroverload.jpg"],["New Super Mario Bros","newsupermariobros2.html","games/covers/ckv/newsupermariobros.jpg"],["Newgrounds Rumble","newgroundsrumble2.html","games/covers/ckv/newgroundsrumble.jpg"],["Ng On","ngon2.html","games/covers/ckv/ngon.png"],["Nickelodeon Super Brawl 2","nickelodeonsuperbrawl22.html","games/covers/ckv/nickelodeonsuperbrawl2.webp"],["Ninja Vs Evil Corp","ninjavsevilcorp2.html","games/covers/ckv/ninjavsevilcorp.jpg"],["Nub By S Number Factory","nubbysnumberfactory2.html","games/covers/ckv/nubbysnumberfactory.jpg"],["Nut Simulator","nutsimulator2.html","games/covers/ckv/nutsimulator.jpg"],["Off","off.html","games/covers/ckv/off.png"],["Off Road Mountain Bike","offroadmountainbike2.html","games/covers/ckv/offroadmountainbike.jpg"],["Office Fight","officefight2.html","games/covers/ckv/officefight.jpg"],["Om Nom Run","omnomrun2.html","games/covers/ckv/omnomrun.jpg"],["Omori","omori.html","games/covers/ckv/omori.jpg"],["One Piece","onepiece2.html","games/covers/ckv/onepiece.jpg"],["One Piece Fighting","onepiecefighting2.html","games/covers/ckv/onepiecefighting.jpg"],["One Shot","oneshot.html","games/covers/ckv/oneshot.jpg"],["Only Up","onlyup.html","games/covers/ckv/onlyup.jpg"],["Orange Roulette","orangeroulette2.html","games/covers/ckv/orangeroulette.png"],["Os Hio Shi Punch","oshioshipunch2.html","games/covers/ckv/oshioshipunch.jpg"],["Osu","osu2.html","games/covers/ckv/osu.jpg"],["Out Hold","outhold.html","games/covers/ckv/outhold.jpg"],["Overburden","overburden.html","games/covers/ckv/overburden.jpg"],["Ovo","ovo.html","games/covers/seraph/ovo.jpg"],["Ovo","ovo22.html","games/covers/seraph/ovo.jpg"],["Ovo 3 Dimensions","ovo3dimensions2.html","games/covers/ckv/ovo3dimensions.jpg"],["P Link O","plinko.html","games/covers/ckv/plinko.jpg"],["Pacman","pacman2.html","games/covers/ckv/pacman.jpg"],["Pacman Horror","pacmanhorror2.html","games/covers/ckv/pacmanhorror.jpg"],["Pacman Super Fast","pacmansuperfast2.html","games/covers/ckv/pacmansuperfast.jpg"],["Pacman World","pacmanworld22.html","games/covers/ckv/pacmanworld.jpg"],["Pacman World 2","pacmanworld2.html","games/covers/ckv/pacmanworld2.jpg"],["Pacman World 3","pacmanworld3.html",""],["Papas Baker I A","papasbakeria2.html","games/covers/ckv/papasbakeria.webp"],["Papas Burger I A","papasburgeria2.html","games/covers/ckv/papasburgeria.jpg"],["Papas Cheese Ria","papascheeseria2.html","games/covers/ckv/papascheeseria.jpg"],["Papas Cupcake Ria","papascupcakeria2.html","games/covers/ckv/papascupcakeria.jpg"],["Papas Don Uteri A","papasdonuteria2.html","games/covers/ckv/papasdonuteria.webp"],["Papas Freezer I A","papasfreezeria2.html","games/covers/ckv/papasfreezeria.jpg"],["Papas Hotdog Geri A","papashotdoggeria2.html","games/covers/ckv/papashotdoggeria.jpg"],["Papas Pancake Ria","papaspancakeria2.html","games/covers/ckv/papaspancakeria.jpg"],["Papas Past Aria","papaspastaria2.html","games/covers/ckv/papaspastaria.webp"],["Papas Pizzeria","papaspizzeria2.html","games/covers/ckv/papaspizzeria.webp"],["Papas Scooper I A","papasscooperia2.html","games/covers/ckv/papasscooperia.webp"],["Papas Sushi Ria","papassushiria2.html","games/covers/ckv/papassushiria.webp"],["Papas Taco Mia","papastacomia2.html","games/covers/ckv/papastacomia.jpg"],["Papas Winger I A","papaswingeria2.html","games/covers/ckv/papaswingeria.jpg"],["Paper Io 2","paperio2.html","games/covers/seraph/paperio2.jpg"],["Paper Mario","papermario2.html","games/covers/ckv/papermario.jpg"],["Papers Please","papersplease2.html","games/covers/ckv/papersplease.jpg"],["Papery Planes","paperyplanes2.html","games/covers/ckv/paperyplanes.jpg"],["Parappa The Rapper","parappatherapper2.html","games/covers/ckv/parappatherapper.jpg"],["Parking Fury 3 D","parkingfury3d2.html","games/covers/ckv/parkingfury3d.jpg"],["Parking Rush","parkingrush2.html","games/covers/ckv/parkingrush.jpg"],["Peaks Of Yore","peaksofyore2.html","games/covers/ckv/peaksofyore.jpg"],["Pegg Le","peggle.html","games/covers/ckv/peggle.jpg"],["People Playground","peopleplayground2.html","games/covers/ckv/peopleplayground.jpg"],["Person A","persona.html",""],["Person A 2","persona22.html","games/covers/ckv/persona2.jpg"],["Pixel Gun Survival","pixelgunsurvival2.html","games/covers/ckv/pixelgunsurvival.jpg"],["Pixel Shooter","pixelshooter2.html","games/covers/ckv/pixelshooter.jpg"],["Pizza Tower","pizzatower2.html","games/covers/ckv/pizzatower.png"],["Pizza Tower Scout Di Go","pizzatowerscoutdigo2.html","games/covers/ckv/pizzatowerscoutdigo.jpg"],["Plague Inc","plagueinc2.html","games/covers/ckv/plagueinc.jpg"],["Plants Vs Zombies","plantsvszombies.html",""],["Plants Vs Zombies 2","plantsvszombies2.html",""],["Play Js","playjs2.html","games/covers/ckv/playjs.jpg"],["Please Dont Touch Anything","pleasedonttouchanything.html","games/covers/ckv/pleasedonttouchanything.jpg"],["Po U","pou.html","games/covers/ckv/pou.png"],["Pokemon Black","pokemonblack22.html","games/covers/ckv/pokemonblack.webp"],["Pokemon Black 2","pokemonblack2.html","games/covers/ckv/pokemonblack2.jpg"],["Pokemon Black 3","pokemonblack3.html",""],["Pokemon Blue","pokemonblue2.html","games/covers/ckv/pokemonblue.jpg"],["Pokemon Crystal","pokemoncrystal2.html","games/covers/ckv/pokemoncrystal.jpg"],["Pokemon Diamond","pokemondiamond2.html","games/covers/ckv/pokemondiamond.jpg"],["Pokemon Dream Stone Mysteries","pokemondreamstonemysteries2.html","games/covers/ckv/pokemondreamstonemysteries.jpg"],["Pokemon Emerald","pokemonemerald2.html","games/covers/ckv/pokemonemerald.jpg"],["Pokemon Firered","pokemonfirered2.html","games/covers/ckv/pokemonfirered.jpg"],["Pokemon Flora Sky","pokemonflorasky2.html","games/covers/ckv/pokemonflorasky.webp"],["Pokemon Gaia","pokemongaia2.html","games/covers/ckv/pokemongaia.jpg"],["Pokemon Gold","pokemongold2.html","games/covers/ckv/pokemongold.webp"],["Pokemon Heartgold","pokemonheartgold2.html","games/covers/ckv/pokemonheartgold.jpg"],["Pokemon Leafgreen","pokemonleafgreen2.html","games/covers/ckv/pokemonleafgreen.jpg"],["Pokemon Mega Moe Mon","pokemonmegamoemon2.html","games/covers/ckv/pokemonmegamoemon.jpg"],["Pokemon Pearl","pokemonpearl2.html","games/covers/ckv/pokemonpearl.jpg"],["Pokemon Platinum","pokemonplatinum2.html","games/covers/ckv/pokemonplatinum.jpg"],["Pokemon Quetzal","pokemonquetzal2.html","games/covers/ckv/pokemonquetzal.jpg"],["Pokemon Red","pokemonred2.html","games/covers/ckv/pokemonred.jpg"],["Pokemon Ruby","pokemonruby2.html","games/covers/ckv/pokemonruby.webp"],["Pokemon Sapphire","pokemonsapphire2.html","games/covers/ckv/pokemonsapphire.jpg"],["Pokemon Shiny Gold Sigma","pokemonshinygoldsigma2.html","games/covers/ckv/pokemonshinygoldsigma.jpg"],["Pokemon Silver","pokemonsilver2.html","games/covers/ckv/pokemonsilver.jpg"],["Pokemon Snap","pokemonsnap2.html","games/covers/ckv/pokemonsnap.jpg"],["Pokemon Soulsilver","pokemonsoulsilver2.html","games/covers/ckv/pokemonsoulsilver.jpg"],["Pokemon Stadium","pokemonstadium22.html","games/covers/ckv/pokemonstadium.jpg"],["Pokemon Stadium 2","pokemonstadium2.html","games/covers/ckv/pokemonstadium2.jpg"],["Pokemon Stadium 3","pokemonstadium3.html",""],["Pokemon Tower Defense","pokemontowerdefense2.html","games/covers/ckv/pokemontowerdefense.webp"],["Pokemon Ultraviolet","pokemonultraviolet2.html","games/covers/ckv/pokemonultraviolet.jpg"],["Pokemon Unbound","pokemonunbound2.html","games/covers/ckv/pokemonunbound.jpg"],["Pokemon White","pokemonwhite22.html","games/covers/ckv/pokemonwhite.jpg"],["Pokemon White 2","pokemonwhite2.html","games/covers/ckv/pokemonwhite2.jpg"],["Pokemon White 3","pokemonwhite3.html",""],["Pokemon Yellow","pokemonyellow2.html","games/covers/ckv/pokemonyellow.jpg"],["Pokemons Word And Shield Ultimate Plus","pokemonswordandshieldultimateplus2.html","games/covers/ckv/pokemonswordandshieldultimateplus.jpg"],["Pokey Ball","pokeyball2.html","games/covers/ckv/pokeyball.jpg"],["Poly Track","polytrack2.html","games/covers/ckv/polytrack.jpg"],["Porta Boy","portaboy2.html","games/covers/ckv/portaboy.jpg"],["Portal","portal.html","games/covers/ckv/portal.jpg"],["Postal","postal.html","games/covers/ckv/postal.jpg"],["Pottery Master","potterymaster2.html","games/covers/ckv/potterymaster.jpg"],["Power Hover","powerhover2.html","games/covers/ckv/powerhover.jpg"],["Pretend Its Not There","pretenditsnotthere2.html","games/covers/ckv/pretenditsnotthere.jpg"],["Pro Tek Tor","protektor.html","games/covers/ckv/protektor.jpg"],["Puppet Master","puppetmaster2.html","games/covers/ckv/puppetmaster.jpg"],["Quake Iii Arena","quakeiiiarena.html",""],["Race Master 3 D","racemaster3d2.html","games/covers/ckv/racemaster3d.jpg"],["Raft","raft.html","games/covers/ckv/raft.jpg"],["Raft Wars","raftwars22.html","games/covers/ckv/raftwars.jpg"],["Raft Wars 2","raftwars2.html","games/covers/ckv/raftwars2.jpg"],["Raft Wars 3","raftwars3.html",""],["Ragdoll Archers","ragdollarchers2.html","games/covers/ckv/ragdollarchers.jpg"],["Ragdoll Hit","ragdollhit2.html","games/covers/ckv/ragdollhit.jpg"],["Rainbow Ob By","rainbowobby2.html","games/covers/ckv/rainbowobby.jpg"],["Real Flight Simulator","realflightsimulator2.html","games/covers/ckv/realflightsimulator.jpg"],["Recoil","recoil.html","games/covers/ckv/recoil.jpg"],["Red Ball","redball22.html","games/covers/ckv/redball.jpg"],["Red Ball 2","redball2.html","games/covers/ckv/redball2.jpg"],["Red Ball 3","redball32.html","games/covers/ckv/redball3.jpg"],["Red Ball 4","redball42.html","games/covers/ckv/redball4.jpg"],["Red Ball 4 Vol 2","redball4vol22.html","games/covers/ckv/redball4vol2.jpg"],["Red Ball 4 Vol 3","redball4vol32.html","games/covers/ckv/redball4vol3.jpg"],["Red Ball 5","redball5.html",""],["Repo","repo2.html","games/covers/ckv/repo.webp"],["Rerun","rerun2.html","games/covers/ckv/rerun.jpg"],["Resident Evil","residentevil22.html","games/covers/ckv/residentevil.jpg"],["Resident Evil 2","residentevil2.html","games/covers/ckv/residentevil2.jpg"],["Resident Evil 3","residentevil32.html","games/covers/ckv/residentevil3.jpg"],["Resident Evil 4","residentevil4.html",""],["Retro Bowl","retrobowl2.html","games/covers/ckv/retrobowl.png"],["Retro Bowl College","retrobowlcollege2.html","games/covers/ckv/retrobowlcollege.png"],["Rich Run 3 D","richrun3d2.html","games/covers/ckv/richrun3d.jpg"],["Riddle School","riddleschool22.html","games/covers/ckv/riddleschool.jpg"],["Riddle School 2","riddleschool2.html","games/covers/ckv/riddleschool2.jpg"],["Riddle School 3","riddleschool32.html","games/covers/ckv/riddleschool3.jpg"],["Riddle School 4","riddleschool42.html","games/covers/ckv/riddleschool4.jpg"],["Riddle School 5","riddleschool52.html","games/covers/ckv/riddleschool5.jpg"],["Riddle School 6","riddleschool6.html",""],["Riddle Transfer","riddletransfer22.html","games/covers/ckv/riddletransfer.jpg"],["Riddle Transfer 2","riddletransfer2.html","games/covers/ckv/riddletransfer2.jpg"],["Riddle Transfer 3","riddletransfer3.html",""],["Rig Bmx","rigbmx.html","games/covers/ckv/rigbmx.jpg"],["Rig Bmx","rigbmx22.html","games/covers/ckv/rigbmx.jpg"],["Rio Rex 2","riorex2.html",""],["Road Of Fury","roadoffury2.html","games/covers/ckv/roadoffury.jpg"],["Robot Invasion","robotinvasion2.html","games/covers/ckv/robotinvasion.jpg"],["Rocket Soccer Derby","rocketsoccerderby2.html","games/covers/ckv/rocketsoccerderby.jpg"],["Rogue Sergeant The Final Operation","roguesergeantthefinaloperation2.html","games/covers/ckv/roguesergeantthefinaloperation.png"],["Roll Y Vortex","rollyvortex2.html","games/covers/ckv/rollyvortex.jpg"],["Rolling Sky","rollingsky2.html","games/covers/ckv/rollingsky.png"],["Rooftop Snipers","rooftopsnipers22.html","games/covers/ckv/rooftopsnipers.webp"],["Rooftop Snipers 2","rooftopsnipers2.html","games/covers/ckv/rooftopsnipers2.jpg"],["Rooftop Snipers 3","rooftopsnipers3.html",""],["Room Click Er","roomclicker2.html","games/covers/ckv/roomclicker.jpg"],["Room Sort","roomsort2.html","games/covers/ckv/roomsort.jpg"],["Royal Towers Medieval Td","royaltowersmedievaltd.html",""],["Ruffle","ruffle.html","games/covers/ckv/ruffle.jpg"],["Run","run22.html","games/covers/seraph/run.jpg"],["Run 1","run12.html","games/covers/ckv/run1.png"],["Run 3","run32.html","games/covers/ckv/run3.jpg"],["S And Spiel","sandspiel.html","games/covers/ckv/sandspiel.jpg"],["S And Tr Is","sandtris.html","games/covers/ckv/sandtris.jpg"],["S Lend Y Tubb Ies 1","slendytubbies12.html","games/covers/ckv/slendytubbies1.jpg"],["S Lend Y Tubb Ies 2","slendytubbies22.html","games/covers/ckv/slendytubbies2.jpg"],["S Lend Y Tubb Ies 2 D","slendytubbies2d2.html","games/covers/ckv/slendytubbies2d.jpg"],["S Pel U Nky Classic Hd","spelunkyclassichd2.html","games/covers/ckv/spelunkyclassichd.jpg"],["S Prunk I","sprunki.html","games/covers/ckv/sprunki.png"],["S Tacky Dash","stackydash2.html","games/covers/ckv/stackydash.jpg"],["Sandbox City","sandboxcity2.html","games/covers/ckv/sandboxcity.jpg"],["Sandbox Els","sandboxels2.html","games/covers/ckv/sandboxels.webp"],["Sandstone Proxy","sandstoneproxy.html",""],["Schoolboy Runaway","schoolboyrunaway2.html","games/covers/ckv/schoolboyrunaway.jpg"],["Scrap Metal 3","scrapmetal32.html","games/covers/ckv/scrapmetal3.jpg"],["Scratch Inc","scratchinc2.html","games/covers/ckv/scratchinc.jpg"],["Seat Jam 3 D","seatjam3d2.html","games/covers/ckv/seatjam3d.jpg"],["Serial Experiments La In","serialexperimentslain.html","games/covers/ckv/serialexperimentslain.jpg"],["Shape Zio","shapezio2.html","games/covers/ckv/shapezio.jpg"],["Shark Game","sharkgame.html","games/covers/ckv/sharkgame.jpg"],["Ship O Io","shipoio2.html","games/covers/ckv/shipoio.jpg"],["Shooting Master","shootingmaster2.html","games/covers/ckv/shootingmaster.jpg"],["Shovel 3 D","shovel3d2.html","games/covers/ckv/shovel3d.jpg"],["Side Effects","sideeffects2.html","games/covers/ckv/sideeffects.jpg"],["Silent Hill","silenthill2.html","games/covers/ckv/silenthill.jpg"],["Silk","silk.html","games/covers/ckv/Silk.webp"],["Sky Riders","skyriders2.html","games/covers/ckv/skyriders.jpg"],["Slender The Eight Pages","slendertheeightpages.html",""],["Slice It All","sliceitall2.html","games/covers/ckv/sliceitall.jpg"],["Slime Io","slimeio2.html","games/covers/ckv/slimeio.jpg"],["Slime Rancher","slimerancher2.html","games/covers/ckv/slimerancher.jpg"],["Slither Io","slitherio2.html","games/covers/ckv/slitherio.jpg"],["Slope","slope22.html","games/covers/seraph/slope.jpg"],["Slope 1","slope12.html","games/covers/ckv/slope1.png"],["Slope 3","slope32.html","games/covers/ckv/slope3.jpg"],["Slow Roads","slowroads2.html","games/covers/ckv/slowroads.webp"],["Smash Karts","smashkarts2.html","games/covers/ckv/smashkarts.webp"],["Snow Battle Io","snowbattleio2.html","games/covers/ckv/snowbattleio.jpg"],["Snow Rider 3 D","snowrider3d2.html","games/covers/ckv/snowrider3d.webp"],["Snowball Io 2","snowballio2.html",""],["Soccer Random","soccerrandom2.html","games/covers/ckv/soccerrandom.jpg"],["Solar Smash","solarsmash2.html","games/covers/ckv/solarsmash.jpg"],["Solitaire","solitaire.html","games/covers/ckv/solitaire.jpg"],["Son Ice Razor","sonicerazor2.html","games/covers/ckv/sonicerazor.png"],["Sonic Advance 2","sonicadvance2.html","games/covers/seraph/sonicadvance2.jpg"],["Sonic Cd","soniccd2.html","games/covers/ckv/soniccd.jpg"],["Sonic Classic Collection","sonicclassiccollection2.html","games/covers/ckv/sonicclassiccollection.jpg"],["Sonic Exe","sonicexe2.html","games/covers/ckv/sonicexe.png"],["Sonic Exe Original","sonicexeoriginal2.html","games/covers/ckv/sonicexeoriginal.png"],["Sonic Mania","sonicmania2.html","games/covers/ckv/sonicmania.jpg"],["Sonic The Hedgehog 2 Community S Cut","sonicthehedgehog2communityscut2.html","games/covers/ckv/sonicthehedgehog2communityscut.jpg"],["Sonic The Hedgehog 3 Angel Island Remastered","sonicthehedgehog3angelislandremastered2.html","games/covers/ckv/sonicthehedgehog3angelislandremastered.png"],["Sort The Court","sortthecourt2.html","games/covers/ckv/sortthecourt.jpg"],["Soundboard","soundboard.html","games/covers/ckv/soundboard.jpg"],["Space Bar Click Er","spacebarclicker2.html","games/covers/ckv/spacebarclicker.jpg"],["Space Funeral","spacefuneral2.html","games/covers/ckv/spacefuneral.jpg"],["Space Invaders","spaceinvaders2.html","games/covers/ckv/spaceinvaders.png"],["Space Waves","spacewaves2.html","games/covers/ckv/spacewaves.jpg"],["Spaceflight Simulator","spaceflightsimulator2.html","games/covers/ckv/spaceflightsimulator.jpg"],["Speed Stars","speedstars2.html","games/covers/ckv/speedstars.jfif"],["Spider Doll","spiderdoll.html","games/covers/ckv/spiderdoll.jpg"],["Spiral Roll","spiralroll2.html","games/covers/ckv/spiralroll.jpg"],["Spongebob Squarepants Krabby Kat Ch","spongebobsquarepantskrabbykatch2.html","games/covers/ckv/spongebobsquarepantskrabbykatch.png"],["Stack Tr Is","stacktris.html","games/covers/ckv/stacktris.jpg"],["Star Dew Valley","stardewvalley2.html","games/covers/ckv/stardewvalley.jpg"],["State Io","stateio2.html","games/covers/ckv/stateio.jpg"],["Station 141","station1412.html","games/covers/ckv/station141.jpg"],["Station Saturn","stationsaturn2.html","games/covers/ckv/stationsaturn.jpg"],["Steal A Brain Rot","stealabrainrot2.html","games/covers/ckv/stealabrainrot.jpg"],["Steal Brain Rot Online","stealbrainrotonline2.html","games/covers/ckv/stealbrainrotonline.jpg"],["Stealth Master","stealthmaster.html",""],["Stick Man And Guns","stickmanandguns2.html","games/covers/ckv/stickmanandguns.jpg"],["Stick Man Boost","stickmanboost2.html","games/covers/ckv/stickmanboost.jpg"],["Stick Man Climb","stickmanclimb2.html","games/covers/ckv/stickmanclimb.jpg"],["Stick Man Destruction","stickmandestruction2.html","games/covers/ckv/stickmandestruction.jpg"],["Stick Man Fight Ragdoll","stickmanfightragdoll2.html","games/covers/ckv/stickmanfightragdoll.jpg"],["Stick Man Golf","stickmangolf2.html","games/covers/ckv/stickmangolf.jpg"],["Stick Man Hook","stickmanhook2.html","games/covers/ckv/stickmanhook.jpg"],["Stick With It","stickwithit2.html","games/covers/ckv/stickwithit.jpg"],["Stone Grass Mowing Simulator","stonegrassmowingsimulator2.html","games/covers/ckv/stonegrassmowingsimulator.jpg"],["Subway Surfers","subwaysurfers2.html","games/covers/ckv/subwaysurfers.jpg"],["Sui Ka Game","suikagame2.html","games/covers/ckv/suikagame.webp"],["Super Hot","superhot.html","games/covers/ckv/superhot.jpg"],["Super Liquid Soccer","superliquidsoccer2.html","games/covers/ckv/superliquidsoccer.webp"],["Super Mario 63","supermario632.html","games/covers/ckv/supermario63.jpg"],["Super Mario 64","supermario642.html","games/covers/ckv/supermario64.jpg"],["Super Mario Bros","supermariobros22.html","games/covers/ckv/supermariobros.jpg"],["Super Mario Bros 2","supermariobros2.html","games/covers/ckv/supermariobros2.jpg"],["Super Mario Bros 3","supermariobros32.html","games/covers/ckv/supermariobros3.jpg"],["Super Mario Bros 4","supermariobros4.html",""],["Super Mario Galaxy Ds","supermariogalaxyds2.html","games/covers/ckv/supermariogalaxyds.jpg"],["Super Monkey Ball 12","supermonkeyball12.html",""],["Super Monkey Ball Jr","supermonkeyballjr2.html","games/covers/ckv/supermonkeyballjr.jpg"],["Super Smash Bros","supersmashbros2.html","games/covers/ckv/supersmashbros.webp"],["Super Smash Flash","supersmashflash2.html","games/covers/ckv/supersmashflash.jpg"],["Supermarket 3 D","supermarket3d2.html","games/covers/ckv/supermarket3d.jpg"],["Superstar Car","superstarcar2.html","games/covers/ckv/superstarcar.jpg"],["Supreme Duelist","supremeduelist2.html","games/covers/ckv/supremeduelist.webp"],["Survival Race","survivalrace2.html","games/covers/ckv/survivalrace.jpg"],["Survive To Victory","survivetovictory2.html","games/covers/ckv/survivetovictory.jpg"],["Survivor Io","survivorio2.html","games/covers/truffled/survivorio.webp"],["Sushi Roll","sushiroll2.html","games/covers/ckv/sushiroll.jpg"],["Sword Fight","swordfight2.html","games/covers/ckv/swordfight.jpg"],["Swords And Souls","swordsandsouls2.html","games/covers/ckv/swordsandsouls.jpg"],["T We Rk Race 3 D","twerkrace3d2.html","games/covers/ckv/twerkrace3d.jpg"],["Tag","tag.html","games/covers/ckv/tag.webp"],["Taiko Not At Sujin","taikonotatsujin2.html","games/covers/ckv/taikonotatsujin.jpg"],["Tall Man Run","tallmanrun2.html","games/covers/ckv/tallmanrun.jpg"],["Tanuki Sunset","tanukisunset2.html","games/covers/ckv/tanukisunset.jpg"],["Tattle Tail","tattletail.html","games/covers/ckv/tattletail.jpg"],["Teen Titans Go Jump Jousts","teentitansgojumpjousts22.html","games/covers/ckv/teentitansgojumpjousts.png"],["Teen Titans Go Jump Jousts 2","teentitansgojumpjousts2.html","games/covers/ckv/teentitansgojumpjousts2.jpg"],["Teen Titans Go Jump Jousts 3","teentitansgojumpjousts3.html",""],["Telekinesis","telekinesis.html","games/covers/ckv/telekinesis.jpg"],["Telekinesis Attack","telekinesisattack2.html","games/covers/ckv/telekinesisattack.jpg"],["Telekinesis Car","telekinesiscar2.html","games/covers/ckv/telekinesiscar.jpg"],["Telekinesis Drive","telekinesisdrive2.html","games/covers/ckv/telekinesisdrive.jpg"],["Temple Run 2","templerun22.html","games/covers/ckv/templerun2.jpg"],["Terraria","terraria.html","games/covers/ckv/terraria.jpg"],["Territorial Io","territorialio2.html","games/covers/ckv/territorialio.webp"],["Tetris","tetris.html","games/covers/ckv/tetris.jpg"],["That S Not My Neighbor","thatsnotmyneighbor.html",""],["The Back Rooms","thebackrooms2.html","games/covers/ckv/thebackrooms.webp"],["The Binding Of Isaac 2","thebindingofisaac2.html",""],["The Binding Of Isaac Rebirth","thebindingofisaacrebirth2.html","games/covers/ckv/thebindingofisaacrebirth.webp"],["The Binding Of Isaac Wrath Of The Lamb Eternal","thebindingofisaacwrathofthelambeternal.html","games/covers/ckv/thebindingofisaacwrathofthelambeternal.jpg"],["The Dead Seat","thedeadseat2.html","games/covers/ckv/thedeadseat.jpg"],["The Elder Scrolls 2 Dagger Fall","theelderscrolls2daggerfall.html",""],["The Elder Scrolls Arena","theelderscrollsarena.html",""],["The Impossible Quiz 2","theimpossiblequiz2.html","games/covers/seraph/theimpossiblequiz2.jpg"],["The Legend Of Zelda","thelegendofzelda2.html","games/covers/ckv/thelegendofzelda.jpg"],["The Legend Of Zelda Major As Mask","thelegendofzeldamajorasmask2.html","games/covers/ckv/thelegendofzeldamajorasmask.jpg"],["The Legend Of Zelda Oracle Of Seasons","thelegendofzeldaoracleofseasons2.html","games/covers/ckv/thelegendofzeldaoracleofseasons.jpg"],["The Legend Of Zelda Phantom Hourglass","thelegendofzeldaphantomhourglass2.html","games/covers/ckv/thelegendofzeldaphantomhourglass.jpg"],["The Legend Of Zelda Spirit Tracks","thelegendofzeldaspirittracks2.html","games/covers/ckv/thelegendofzeldaspirittracks.jpg"],["The Legend Of Zelda Them In Ish Cap","thelegendofzeldatheminishcap2.html","games/covers/ckv/thelegendofzeldatheminishcap.jpg"],["The Man From The Window","themanfromthewindow2.html","games/covers/ckv/themanfromthewindow.jpg"],["The Oregon Trail","theoregontrail2.html","games/covers/ckv/theoregontrail.jpg"],["The Worlds Hardest Game","theworldshardestgame2.html","games/covers/ckv/theworldshardestgame.jpg"],["The Worlds Hardest Game 3","theworldshardestgame32.html","games/covers/ckv/theworldshardestgame3.jpg"],["The Worlds Hardest Game 4","theworldshardestgame42.html","games/covers/ckv/theworldshardestgame4.jpg"],["They Are Coming","theyarecoming2.html","games/covers/ckv/theyarecoming.jpg"],["Thing Thing Arena 3","thingthingarena32.html","games/covers/ckv/thingthingarena3.jpg"],["This Is The Only Level","thisistheonlylevel22.html","games/covers/ckv/thisistheonlylevel.png"],["This Is The Only Level 2","thisistheonlylevel2.html","games/covers/ckv/thisistheonlylevel2.jpg"],["This Is The Only Level 3","thisistheonlylevel3.html",""],["Three Goblets","threegoblets2.html","games/covers/ckv/threegoblets.jpg"],["Tile Topi A","tiletopia.html","games/covers/ckv/tiletopia.jpg"],["Time Shooter 1","timeshooter12.html","games/covers/ckv/timeshooter1.jpg"],["Time Shooter 2","timeshooter22.html","games/covers/ckv/timeshooter2.jpg"],["Time Shooter 3","timeshooter32.html","games/covers/ckv/timeshooter3.jpg"],["Tiny Fishing","tinyfishing2.html","games/covers/ckv/tinyfishing.jpg"],["To The Core","tothecore2.html","games/covers/ckv/tothecore.webp"],["To U Hou 1 Re Ii Den","touhou1reiiden.html",""],["To U Hou 2 Fu Uma Roku","touhou2fuumaroku.html",""],["To U Hou 3 Yume Ji Ku U","touhou3yumejikuu.html",""],["To U Hou 4 Gens Ok You","touhou4gensokyou.html",""],["To U Hou 5 Kai Kid An","touhou5kaikidan.html",""],["To U Hou Luminous Strike","touhouluminousstrike2.html","games/covers/ckv/touhouluminousstrike.jpg"],["To U Hou Mother","touhoumother2.html","games/covers/ckv/touhoumother.png"],["Tom Clancy S Rainbow Six","tomclancysrainbowsix2.html","games/covers/ckv/tomclancysrainbowsix.jpg"],["Tomb Of The Mask","tombofthemask2.html","games/covers/ckv/tombofthemask.png"],["Tomo Dachi Collection","tomodachicollection2.html","games/covers/ckv/tomodachicollection.jpg"],["Tony Hawk Pro Skater 4","tonyhawkproskater4.html",""],["Toss The Turtle","tosstheturtle2.html","games/covers/ckv/tosstheturtle.jpg"],["Totally Accurate Battle Simulator","totallyaccuratebattlesimulator2.html","games/covers/ckv/totallyaccuratebattlesimulator.jpg"],["Tower Crash 3 D","towercrash3d2.html","games/covers/ckv/towercrash3d.jpg"],["Toy Rider","toyrider2.html","games/covers/ckv/toyrider.png"],["Traffic Jam 3 D","trafficjam3d2.html","games/covers/ckv/trafficjam3d.jpg"],["Traffic Rider","trafficrider2.html","games/covers/ckv/trafficrider.jpg"],["Triple Match 3 D","triplematch3d2.html","games/covers/ckv/triplematch3d.jpg"],["Trivia Crack","triviacrack2.html","games/covers/ckv/triviacrack.jpg"],["Tube Jumpers","tubejumpers2.html","games/covers/ckv/tubejumpers.jpg"],["Tug Of War With Cars","tugofwarwithcars2.html","games/covers/ckv/tugofwarwithcars.jpg"],["Tung S A Hur Horror","tungsahurhorror2.html","games/covers/ckv/tungsahurhorror.jpg"],["Tunnel Rush","tunnelrush2.html","games/covers/ckv/tunnelrush.jpg"],["Turbostar S","turbostars2.html","games/covers/ckv/turbostars.jpg"],["Twins Hot 2","twinshot2.html","games/covers/seraph/twinshot2.jpg"],["Twisted Rope 3 D","twistedrope3d2.html","games/covers/ckv/twistedrope3d.jpg"],["Ultimate Car Driving Simulator","ultimatecardrivingsimulator2.html","games/covers/ckv/ultimatecardrivingsimulator.jpg"],["Ultra Kill","ultrakill.html","games/covers/ckv/ultrakill.jpg"],["Um Jammer Lam My","umjammerlammy2.html","games/covers/ckv/umjammerlammy.jpg"],["Under Tale","undertale.html","games/covers/ckv/undertale.png"],["Under Tale Yellow","undertaleyellow2.html","games/covers/ckv/undertaleyellow.png"],["Under Wheels","underwheels.html","games/covers/ckv/underwheels.png"],["Uno","uno.html","games/covers/ckv/uno.jpg"],["Untitled Goose Game","untitledgoosegame2.html","games/covers/ckv/untitledgoosegame.webp"],["Vampire Survivors","vampiresurvivors2.html","games/covers/ckv/vampiresurvivors.jpg"],["Vapor Trails","vaportrails2.html","games/covers/ckv/vaportrails.png"],["Ve Xx 3 M","vexx3m22.html","games/covers/ckv/vexx3m.jpg"],["Ve Xx 3 M 2","vexx3m2.html","games/covers/ckv/vexx3m2.jpg"],["Ve Xx 3 M 3","vexx3m3.html",""],["Vex","vex22.html","games/covers/seraph/vex.jpg"],["Vex 1","vex12.html","games/covers/ckv/vex1.jpg"],["Vex 3","vex32.html","games/covers/ckv/vex3.jpg"],["Vex 3 Xmas","vex3xmas2.html","games/covers/ckv/vex3xmas.jpg"],["Vex 4","vex42.html","games/covers/ckv/vex4.jpg"],["Vex 5","vex52.html","games/covers/ckv/vex5.jpg"],["Vex 6","vex62.html","games/covers/ckv/vex6.jpg"],["Vex 7","vex72.html","games/covers/ckv/vex7.jpg"],["Vex 8","vex82.html","games/covers/ckv/vex8.jpg"],["Vex Challenges","vexchallenges2.html","games/covers/ckv/vexchallenges.jpg"],["Volley Random","volleyrandom2.html","games/covers/ckv/volleyrandom.jpg"],["Wall Crawl Er","wallcrawler2.html","games/covers/ckv/wallcrawler.jpg"],["War Regions","warregions2.html","games/covers/ckv/warregions.jpg"],["War The Knights","wartheknights2.html","games/covers/ckv/wartheknights.jpg"],["Waterworks","waterworks2.html","games/covers/ckv/waterworks.jpg"],["Wave Dash","wavedash2.html","games/covers/ckv/wavedash.jpg"],["Weapon Craft Run","weaponcraftrun2.html","games/covers/ckv/weaponcraftrun.jpg"],["Weapon Scale","weaponscale2.html","games/covers/ckv/weaponscale.jpg"],["Weapon Upgrade Rush","weaponupgraderush2.html","games/covers/ckv/weaponupgraderush.jpg"],["Web Fishing","webfishing.html","games/covers/ckv/webfishing.jpg"],["Whack The Thief","whackthethief2.html","games/covers/ckv/whackthethief.jpg"],["Whack Your Boss","whackyourboss2.html","games/covers/ckv/whackyourboss.png"],["Wheel Y","wheely.html","games/covers/ckv/wheely.jpg"],["Wheel Y","wheely22.html","games/covers/ckv/wheely.jpg"],["Wheel Y 3","wheely32.html","games/covers/ckv/wheely3.jpg"],["Wheel Y 4","wheely42.html","games/covers/ckv/wheely4.jpg"],["Wheel Y 5","wheely52.html","games/covers/ckv/wheely5.jpg"],["Wheel Y 6","wheely62.html","games/covers/ckv/wheely6.jpg"],["Wheel Y 7","wheely72.html","games/covers/ckv/wheely7.jpg"],["Wheel Y 8","wheely82.html","games/covers/ckv/wheely8.jpg"],["Who S Your Daddy","whosyourdaddy2.html","games/covers/ckv/whosyourdaddy.jpg"],["Witch S Heart","witchsheart2.html","games/covers/ckv/witchsheart.jpg"],["Wolfenstein 3 D","wolfenstein3d2.html","games/covers/ckv/wolfenstein3d.jpg"],["Word Le","wordle.html","games/covers/ckv/wordle.png"],["World Box","worldbox2.html","games/covers/ckv/worldbox.jpg"],["Y And Ere Simulator","yanderesimulator2.html","games/covers/ckv/yanderesimulator.jpg"],["Yoh Oho Io","yohohoio2.html","games/covers/ckv/yohohoio.jpg"],["Your Only Move Is Hustle","youronlymoveishustle2.html","games/covers/ckv/youronlymoveishustle.jpg"],["Yume Nikki","yumenikki.html","games/covers/ckv/yumenikki.png"],["Z Doom","zdoom.html","games/covers/ckv/zdoom.jpg"]],GI=0,GF=GAMES,GN=0,GO=null;
  var UGS=[["10 Bullets","cl10bullets.html","games/covers/ugs/cl10bullets.jpg","ugs"],["2048 (Infinite)","cl9007199254740992.html","","ugs"],["2048 Cupcakes","cl2048cupcakes.html","","ugs"],["2D Doom","cl2doom.html","games/covers/ugs/cl2doom.jpg","ugs"],["2D Shooting","cl2Dshooting.html","","ugs"],["3 Slices 2","cl3slices2.html","","ugs"],["4th and Goal","cl4thandgoal.html","","ugs"],["60 Seconds: Burger Run","cl60secondsburgerrun.html","","ugs"],["60 Seconds: Santa Run","cl60secondssantarun.html","","ugs"],["99% Will Lose Obby","clobby-99-will-lose.html","","ugs"],["A Dark Room","clADarkRoom.html","","ugs"],["A Day in the Office","cladayintheoffice.html","","ugs"],["Ace Combat 2","clacecombat2.html","","ugs"],["Ace Combat 3","clacecombat3.html","","ugs"],["Ace Gangster Taxi","clacegangstertaxi.html","","ugs"],["Achievement Unlocked 1","clachievmentunlocked.html","","ugs"],["Achilles 2","clachillies2.html","","ugs"],["Advance Wars","cladvancewars.html","games/covers/ugs/cladvancewars.jpg","ugs"],["Advance Wars 2","cladvancewars2.html","games/covers/ugs/cladvancewars2.jpg","ugs"],["Advent Neon","cladventneon.html","","ugs"],["Agar.io Lite","clagariolite.html","","ugs"],["Age of War","clageofwar.html","games/covers/ugs/clageofwar.jpg","ugs"],["Age of War 2","clageofwar2.html","games/covers/ugs/clageofwar2.jpg","ugs"],["Ahoy Survival","clahoysurvival.html","","ugs"],["AI Simulator","clai.html","games/covers/ugs/clai.jpg","ugs"],["Akumano Gaiden","clakumanorgaiden.html","","ugs"],["Alien Hominid (Classic)","clormmimastickwithclsoitcanberememberedoyeahclalienhominid.html","","ugs"],["Alien Hominid (GBA)","clalienhominidgba.html","","ugs"],["Alien Sky Invasion","clalienskyinvasion.html","","ugs"],["Alien Transporter","clalientransporter.html","","ugs"],["Alien vs Predator","clalienvspredator.html","","ugs"],["Allocation","clallocation.html","","ugs"],["Amidst the Sky","clamidstthesky.html","","ugs"],["Amigo Pancho","clamigopancho.html","","ugs"],["Amigo Pancho 2","clamigopancho2.html","","ugs"],["Amigo Pancho 3","clamigopancho3.html","","ugs"],["Amigo Pancho 4","clamigopancho4.html","","ugs"],["Amigo Pancho 5","clamigopancho5.html","","ugs"],["Amigo Pancho 6","clamigopancho6.html","","ugs"],["Amigo Pancho 7","clamigopancho7.html","","ugs"],["Amorphous+","clamorphous.html","games/covers/ugs/clamorphous.jpg","ugs"],["Ancient Sins","clancientsins.html","","ugs"],["Angry Birds Showdown","clangrybirdsshowdown.html","games/covers/ugs/clangrybirdsshowdown.jpg","ugs"],["Another World","clanotherworld.html","","ugs"],["Apotris","clapotris.html","","ugs"],["Apple Shooter","clappleshooter.html","","ugs"],["Apple Worm","clappleworm.html","","ugs"],["Armor Mayhem 2","clarmormayhem2.html","","ugs"],["Arsonate","clarsonate.html","","ugs"],["Ascent","clascent.html","","ugs"],["Asteroids (Alt)","clasteroidsALT.html","","ugs"],["Avalanche","clavalanche.html","","ugs"],["Awesome Pirates","clAwesomePirates.html","","ugs"],["Awesome Planes","clawesomeplanes.html","","ugs"],["Babel Tower","clbabeltower.html","","ugs"],["Baby Chicco Adventure","clbabychiccoadventure.html","","ugs"],["Baby Kaizo World","clbabykaizo.html","","ugs"],["Backrooms 2D","clbackrooms2D.html","games/covers/ugs/clbackrooms2D.jpg","ugs"],["Backyard Baseball","clbackyardbaseball.html","","ugs"],["Backyard Baseball '09","clbackyardbaseball09.html","","ugs"],["Backyard Baseball '10","clbackyardbaseball10.html","","ugs"],["Backyard Soccer","clbackyardsoccer.html","","ugs"],["Bad Parenting","clbadparenting.html","games/covers/ugs/clbadparenting.jpg","ugs"],["Bad Time Simulator (Sans)","clbadtimesimulator.html","games/covers/ugs/clbadtimesimulator.jpg","ugs"],["Baldi's Basics (Decomp)","clbaldidecomp.html","","ugs"],["Baldi's Basics Remastered","clbaldisbasicsremaster.html","","ugs"],["Baldi's Fun New School Ultimate","clbaldisfunnewschoolultimate.html","","ugs"],["Balls and Bricks","clballsandbricks.html","","ugs"],["Balls and Bricks (Best)","clballsandbricksgood.html","","ugs"],["Banana Simulator","clbananasimulator.html","","ugs"],["Bandit Gunslingers","clbanditgunslingers.html","","ugs"],["Banjo-Tooie","clbanjotooie.html","games/covers/ugs/clbanjotooie.jpg","ugs"],["Bank Breakout 2","clbankbreakout2.html","","ugs"],["Barry Has a Secret","clbarryhasasecret.html","","ugs"],["BAS","clbas.html","","ugs"],["Basket Random (Best)","clbasketrandomgood.html","","ugs"],["Basket Slam Dunk 2","clbasketslamdunk2.html","","ugs"],["Basketball Legends","clbasketballlegends.html","","ugs"],["Batter Up!","clbatterup.html","","ugs"],["Battles","clbattles.html","","ugs"],["Battlezone","clbattlezone.html","","ugs"],["Beam Rider","clbeamrider.html","","ugs"],["Bearbarians","clbearbarians.html","","ugs"],["Ben 10: Alien Force","clben10alienforce.html","","ugs"],["Ben 10: Omniverse","clben10omniverse.html","","ugs"],["Ben 10: Protector of Earth","clben10protector.html","","ugs"],["Ben 10: Racing","clben10racing.html","","ugs"],["Ben 10: Ultimate Alien","clben10ultimatealien.html","","ugs"],["Big Time Butter Baron","clBig_Time_Butter_Baron.html","","ugs"],["Big Tower Tiny Square (Raw)","clgoodbigtowertinysquare.html","","ugs"],["Big Tower Tiny Square 2 (Alt)","clbigtowertinysquare2good.html","","ugs"],["Big Tower Tiny Square 2 (Raw)","clgoodbigtowertinysquare2.html","","ugs"],["Binding of Isaac: Lamb Eternal","cltboilambeternal.html","","ugs"],["Binding of Isaac: Sheep Time","clbindingofisaccsheeptime.html","","ugs"],["Bio Evil 4","clbioevil4.html","","ugs"],["BitLife (Clean)","clbitlifeencrypted.html","","ugs"],["Blackjack Battle","clblackjackbattle.html","","ugs"],["Blacksmith Lab","clblacksmithlab.html","","ugs"],["Blastronaut","clblastronaut.html","","ugs"],["Bleach vs Naruto","clbleachvsnaruto.html","","ugs"],["Blightborne","clblightborne.html","","ugs"],["Blobs Story 2","clblobsstory2.html","","ugs"],["Block Craft Parkour","clblockcraftparkour.html","","ugs"],["Block Craft Shooter","clblockcraftshooter.html","","ugs"],["Block the Pig","clblockthepig.html","","ugs"],["Blood Tournament","clbloodtournament.html","","ugs"],["Bloons","clbloons.html","games/covers/ugs/clbloons.jpg","ugs"],["Bloons 2","clbloons2.html","","ugs"],["Bloons Player Pack 1","clbloonspp1.html","","ugs"],["Bloons Player Pack 2","clbloonspp2.html","","ugs"],["Bloons Player Pack 3","clbloonspp3.html","","ugs"],["Bloons Player Pack 4","clbloonspp4.html","","ugs"],["Bloons Player Pack 5","clbloonspp5.html","","ugs"],["Bloons TD 1","clBTD1.html","games/covers/ugs/clBTD1.jpg","ugs"],["Bloons TD 2","clbloonsTD2.html","games/covers/ugs/clbloonsTD2.jpg","ugs"],["Bloons TD 3","clbloonsTD3.html","games/covers/ugs/clbloonsTD3.jpg","ugs"],["Bloons TD 4","clbloonsTD4.html","games/covers/ugs/clbloonsTD4.jpg","ugs"],["Bloons TD 5","clbloonsTD5.html","games/covers/ugs/clbloonsTD5.jpg","ugs"],["Bloons TD 6 (Scratch)","clbloonsTD6scratch.html","","ugs"],["BMX Pro 2","clBMX2.html","","ugs"],["BNTTS","clbntts.html","","ugs"],["Bob the Robber","clbobtherobber.html","","ugs"],["Bob the Robber 5","clbobtherobber5.html","","ugs"],["Bolly Beat","clbollybeat.html","","ugs"],["Bomberman","clbomberman.html","games/covers/ugs/clbomberman.jpg","ugs"],["Bomberman 2","clbomberman2.html","games/covers/ugs/clbomberman2.jpg","ugs"],["Bottle Cracks","clbottlecracks.html","","ugs"],["Bottle Flip 3D","clbottleflip3d.html","","ugs"],["Bounce Back","clbounceback.html","","ugs"],["Bouncy Motors","clbouncymotors.html","","ugs"],["Bounty of One","clBountyOfOne.html","","ugs"],["Bowling (Alt)","clbowlalt.html","","ugs"],["Boxhead 2 Play Rooms","clboxhead2playrooms.html","","ugs"],["Boxhead Nightmare","clboxheadnightmare.html","","ugs"],["Boxing Live 2","clboxinglive2.html","","ugs"],["BTTS","clbtts.html","","ugs"],["BTTS 2","clbtts2.html","","ugs"],["Bubble Shooter","clbubbleshooter.html","","ugs"],["Bubble Shooter Pirate","clbubbleshooterpirate.html","","ugs"],["Bubble Tanks","clbubbletanks.html","","ugs"],["Bubble Tanks 2","clbubbletanks2.html","games/covers/ugs/clbubbletanks2.jpg","ugs"],["Bubble Tanks 3","clbubbletanks3.html","","ugs"],["Bubble Tanks Arenas","clbubbletanksarenas.html","","ugs"],["Bubble Tanks TD","clbubbletankstd.html","","ugs"],["Bubsy","clbubsy.html","","ugs"],["Bunnyland","clbunnyland.html","","ugs"],["Burger & Frights","clburgerandfrights.html","games/covers/ugs/clburgerandfrights.jpg","ugs"],["Burrito Bison 2","clburritobison2.html","","ugs"],["Burrito Bison Revenge","clburritobisonrevenge.html","","ugs"],["Burrito Bison: Launcha Libre","clburritobisonlaunchalibre.html","games/covers/ugs/clburritobisonlaunchalibre.jpg","ugs"],["Bushido Blade","clbushidoblade.html","","ugs"],["Cactus McCoy","clcactusmccoy.html","games/covers/ugs/clcactusmccoy.jpg","ugs"],["Cactus McCoy 2","clcactusmccoy2.html","games/covers/ugs/clcactusmccoy2.jpg","ugs"],["Call of Duty 4","clcod4.html","","ugs"],["Call of Duty: Defiance","clcoddefiance.html","","ugs"],["Call of Duty: Modern Warfare","clcodmodernwarfare.html","","ugs"],["Cannon Fodder","clcannonfodder.html","","ugs"],["Car Crash 3","clcarcrash3.html","","ugs"],["Car Drawing","clcardrawing.html","","ugs"],["Car Eats Car 2 Deluxe","clcareatscar2deluxe.html","","ugs"],["Car King Arena","clcarkingarena.html","","ugs"],["Car Mods","clcarmods.html","","ugs"],["Car Stunts Driving","clcarstuntsdriving.html","","ugs"],["Castle Wars Modern","clcastlewarsmodern.html","","ugs"],["Castlevania","clcastlevania.html","games/covers/ugs/clcastlevania.jpg","ugs"],["Castlevania (NES)","clcastlevanianes.html","","ugs"],["Castlevania 2","clcastlevania2.html","","ugs"],["Castlevania 3","clcastlevania3.html","","ugs"],["Castlevania: Aria of Sorrow","clcastlevaniaariaofsorrow.html","games/covers/ugs/clcastlevaniaariaofsorrow.jpg","ugs"],["Cat Mario","clcatmario.html","","ugs"],["Cat Mario (Best)","clcatmariogood.html","","ugs"],["Cats Love Cake 2","clcatslovecake2.html","","ugs"],["Celeste (Classic)","clceleste.html","games/covers/ugs/clceleste.jpg","ugs"],["Celeste 2: Lani's Trek","clceleste2.html","","ugs"],["Cellar Door","clcellardoor.html","","ugs"],["Chaos Faction 2","clchaosfaction2.html","","ugs"],["Checkers","clcheckers.html","","ugs"],["Cheshire in a Chatroom","clcheshireinachatroom.html","","ugs"],["Chibi Knight","clchibiknight.html","games/covers/ugs/clchibiknight.jpg","ugs"],["Chicken Scream","clchickenscream.html","","ugs"],["Chicken War","clchickenwar.html","","ugs"],["Chips Challenge","clchipschallenge.html","","ugs"],["Chrono Trigger","clchronotrigger.html","games/covers/ugs/clchronotrigger.jpg","ugs"],["CircloO 2","clCircloO2.html","games/covers/ugs/clCircloO2.jpg","ugs"],["Civiballs","clciviballs.html","","ugs"],["Civiballs 2","clciviballs2.html","","ugs"],["CleanUp.io","clcleanupio.html","","ugs"],["Clear Vision","clclearvision.html","","ugs"],["Clear Vision 2","clclearvision2.html","","ugs"],["Clear Vision 3","clclearvision3.html","","ugs"],["Clear Vision 4","clclearvision4.html","","ugs"],["Clear Vision 5","clclearvision5.html","","ugs"],["CN Table Tennis Tournament","clCartoonNetworkTableTennisUltimateTournament.html","","ugs"],["Codename: Gordon","clcodenamegordon.html","","ugs"],["Coffee Maker","clcoffeemaker.html","","ugs"],["Colin McRae Rally","clmcraerally.html","","ugs"],["Color Burst 3D","clcolorburst3d.html","","ugs"],["Combo Pool","clcombopool.html","","ugs"],["Commander Keen 4","clcommanderkeen4.html","","ugs"],["Commander Keen 5","clcommanderkeen5.html","","ugs"],["Commander Keen 6","clcommanderkeen6.html","","ugs"],["Conker's Bad Fur Day","clconkersbadfurday.html","","ugs"],["Contra","clcontra.html","games/covers/ugs/clcontra.jpg","ugs"],["Cookie Clicker","clcookie-clicker.html","games/covers/gn/82.jpg","ugs"],["Cookie Clicker (Old)","clcookieclickergood.html","","ugs"],["Cooking Mama","clcookingmama.html","games/covers/ugs/clcookingmama.jpg","ugs"],["Cooking Mama 2","clcookingmama2.html","games/covers/ugs/clcookingmama2.jpg","ugs"],["Cooking Mama 3","clcookingmama3.html","games/covers/ugs/clcookingmama3.jpg","ugs"],["Crash Team Racing","clcrashteamracing.html","","ugs"],["Crunchball 3000","clcrunchball3000.html","","ugs"],["Cult of the Lamb (Classic)","clcotlk.html","","ugs"],["Curve Ball","clcurveball.html","","ugs"],["Cyber Bung Racing","clcyberbungracing.html","","ugs"],["Dad 'n Me","cldadnme.html","","ugs"],["Dank Tomb","cldanktomb.html","","ugs"],["DBZ Devolution","cldbzdevolution.html","","ugs"],["DBZ Super Warriors","cldbzsuperwarriorssonic.html","","ugs"],["DBZ: Attack of the Saiyans","cldbzattacksaiyans.html","","ugs"],["DBZ: Legacy of Goku","clDragonBallZTheLegacyofGoku.html","","ugs"],["De Blob 2","cldeblob2.html","","ugs"],["Dead Estate","cldeadestate.html","","ugs"],["Dead Zed","cldeadzed.html","","ugs"],["Dead Zed 2","cldeadzed2.html","","ugs"],["Decision","cldecision.html","","ugs"],["Decision 2","cldecision2.html","","ugs"],["Decision 3","cldecision3.html","","ugs"],["Decision Medieval","cldecisionmedieval.html","","ugs"],["Deep Sleep","cldeepsleep.html","","ugs"],["Deeper Sleep","cldeepersleep.html","","ugs"],["Deepest Sword","cldeepestsword.html","","ugs"],["Defend Your Castle","cldefendyourcastle.html","","ugs"],["Defend Your Nuts","cldefendyournuts.html","","ugs"],["Defend Your Nuts 2","cldefendyournuts2.html","","ugs"],["Dementium","cldementium.html","","ugs"],["Diamond Hollow","cldiamondhollow.html","","ugs"],["Diamond Hollow 2","cldiamondhollow2.html","","ugs"],["Die in the Dungeon","cldieinthedungeon.html","","ugs"],["Dig Dug","cldigdug.html","","ugs"],["Dig Dug (Atari)","cldigdug26.html","","ugs"],["Dig Dug 2","cldigdug2.html","","ugs"],["Dig to China","cldigtochina.html","","ugs"],["Dino Dudes","cldinodudes.html","","ugs"],["Dire Decks","cldiredecks.html","","ugs"],["Don't Escape","cldontescape.html","","ugs"],["Don't Escape 2","cldontescape2.html","","ugs"],["Don't Escape 3","cldontescape3.html","","ugs"],["Donkey Kong (NES)","cldonkeykongnes.html","","ugs"],["Donkey Kong 64","cldonkeykong64.html","games/covers/ugs/cldonkeykong64.jpg","ugs"],["Donkey Kong Country","cldonkeykongcountry.html","games/covers/ugs/cldonkeykongcountry.jpg","ugs"],["Donkey Kong Country 2","cldonkeykongcountry2.html","games/covers/ugs/cldonkeykongcountry2.jpg","ugs"],["Donkey Kong Country 3","cldonkeykongcountry3.html","games/covers/ugs/cldonkeykongcountry3.jpg","ugs"],["Doodle Jump (Goober)","cldoodlejumpgoober.html","","ugs"],["Doom (PSX Alt)","cldoompsalt.html","","ugs"],["Doom (PSX)","cldoomps.html","","ugs"],["Doom (Raw)","cldoomemscripten.html","","ugs"],["Doom 2","cldoom2.html","games/covers/ugs/cldoom2.jpg","ugs"],["Doom 3 Pack","cldoom3pack.html","","ugs"],["Doomz.io","cldoomzio.html","","ugs"],["Douchebag Life","cldouchebaglife.html","","ugs"],["Down the Mountain","cldownthemountain.html","","ugs"],["Dr. Mario","cldrmario.html","games/covers/ugs/cldrmario.jpg","ugs"],["Dragon Ball Advance","cldragonballadvance.html","","ugs"],["Dragon Ball Origins","cldborigins.html","","ugs"],["Dragon Ball Origins 2","cldborigins2.html","","ugs"],["Dreadore","cldreader.html","","ugs"],["Dubstep","cldubstep.html","","ugs"],["Duck Hunt","clduckhunt.html","","ugs"],["Duck Life 2","clducklife2.html","games/covers/ugs/clducklife2.jpg","ugs"],["DUD","cldud.html","","ugs"],["Duke Nukem 3D","cldukenukem3d.html","","ugs"],["Dungeon Raid","cldungeonraid.html","","ugs"],["Dunk Shot","cldunkshot.html","","ugs"],["Dusk Child","clduskchild.html","","ugs"],["Dying Dreams","cldyingdreams.html","","ugs"],["E.T.","clet.html","","ugs"],["Eagle Ride","cleagleride.html","","ugs"],["Earth Taken","clearthtaken.html","","ugs"],["Earth Taken 2","clearthtaken2.html","","ugs"],["Earth Taken 3","clearthtaken3.html","","ugs"],["Earthbound (Mother 2)","clearthbound.html","games/covers/ugs/clearthbound.jpg","ugs"],["Earthworm Jim","clearthwormjim.html","","ugs"],["Earthworm Jim 2","clearthwormjim2.html","","ugs"],["Eddys Car Simulator","cledyscarsimulator.html","","ugs"],["Edelweiss","cledelweiss.html","","ugs"],["Effing Hail","cleffinghail.html","","ugs"],["Effing Machines","cleffingmachines.html","","ugs"],["Effing Worms","cleffingworms.html","","ugs"],["Effing Zombies","cleffingzombies.html","","ugs"],["Elastic Face","clelasticface.html","","ugs"],["Electric Man 2","clelectricman2.html","games/covers/ugs/clelectricman2.jpg","ugs"],["Enchain","clenchain.html","","ugs"],["Endless War 4","clendlesswar4.html","","ugs"],["Endless War 5","clendlesswar5.html","","ugs"],["Endless War 5 (Special)","clendlesswar5wow.html","","ugs"],["Endless War 7","clendlesswar7.html","","ugs"],["Enduro","clenduro.html","","ugs"],["Epic Battle Fantasy 5","clepicbattlefantasy5.html","","ugs"],["Escalating Duel","clescalatingduel.html","","ugs"],["Etrian Odyssey","cletrianoddyssey.html","","ugs"],["Evolution","clevolution.html","","ugs"],["Excitebike 64","clexcitebike64.html","games/covers/ugs/clexcitebike64.jpg","ugs"],["F I F A 2 0 0 0( 1)","clFIFA2000(1).html","","ugs"],["F-Zero","clfzero.html","games/covers/ugs/clfzero.jpg","ugs"],["F-Zero X","clfzerox.html","games/covers/ugs/clfzerox.jpg","ugs"],["Factory Balls","clfactoryballs.html","games/covers/ugs/clfactoryballs.jpg","ugs"],["Factory Balls 2","clfactoryballs2.html","","ugs"],["Factory Balls 3","clfactoryballs3.html","","ugs"],["Factory Balls 4","clfactoryballs4.html","","ugs"],["Fairy Tale vs One Piece","clfairytalevsonepiece.html","","ugs"],["Famidash","clfamidash.html","games/covers/ugs/clfamidash.jpg","ugs"],["Fancy Pants 4: Part 1","clfpa4p1.html","","ugs"],["Fancy Pants 4: Part 2","clfpa4p2.html","","ugs"],["Fancy Snowboarding","clfancysnowboarding.html","","ugs"],["Fatty Genius","clfattygenius.html","","ugs"],["Feed Us","clfeedus.html","","ugs"],["Feed Us 2","clfeedus2.html","","ugs"],["Feed Us 3","clfeedus3.html","","ugs"],["Feed Us 4","clfeedus4.html","","ugs"],["Feed Us 5","clfeedus5.html","","ugs"],["FIFA 06","clFIFAsoccer06.html","","ugs"],["FIFA 07","clFIFA07.html","","ugs"],["FIFA 10","clFIFA10.html","games/covers/ugs/clFIFA10.jpg","ugs"],["FIFA 11","clFIFA11.html","games/covers/ugs/clFIFA11.jpg","ugs"],["FIFA 2000","clfifa2000.html","","ugs"],["FIFA 95","clFIFAsoccer95.html","","ugs"],["FIFA 96","clFIFAsoccer96.html","","ugs"],["FIFA 97","clFIFAsoccer97.html","","ugs"],["FIFA 98","clFIFAroadtoworldcup98.html","","ugs"],["FIFA 99","clFIFA99.html","","ugs"],["FIFA International Soccer","clFIFAinternationalsoccer.html","","ugs"],["FIFA Street 2","clFIFAstreet2.html","","ugs"],["Final Fantasy","clfinalfantasy.html","","ugs"],["Final Fantasy II","clfinalfantasyII.html","","ugs"],["Final Fantasy Mystic Quest","clffmysticquest.html","","ugs"],["Final Fantasy Sonic X1","clFFsonic1.html","","ugs"],["Final Fantasy Sonic X2","clFFsonic2.html","","ugs"],["Final Fantasy Sonic X3","clFFsonic3.html","","ugs"],["Final Fantasy Sonic X4","clFFsonic4.html","","ugs"],["Final Fantasy Sonic X5","clFFsonic5.html","","ugs"],["Final Fantasy Sonic X6-1","clFFsonic61.html","","ugs"],["Final Fantasy Sonic X6-2","clFFsonic62.html","","ugs"],["Final Fantasy Tactics","clfinalfantasytactics.html","","ugs"],["Final Fantasy VI","clff6.html","","ugs"],["Final Fantasy VII (Part 1)","clfinalfantasyVII.html","games/covers/ugs/clfinalfantasyVII.jpg","ugs"],["Final Fantasy VII (Part 2)","clfinalfantasyVIId2.html","","ugs"],["Final Fantasy VII (Part 3)","clfinalfantasyVIId3.html","","ugs"],["Final Fantasy VII: Other Tetrr","clfinalfantasyVIItheothertetrr.html","","ugs"],["Final Ninja","clfinalninja.html","games/covers/ugs/clfinalninja.jpg","ugs"],["Fire Blob","clfireblob.html","","ugs"],["Fire Emblem","clfireemblem.html","games/covers/ugs/clfireemblem.jpg","ugs"],["Fireboy & Watergirl 1","clfireboyandwatergirl.html","games/covers/ugs/clfireboyandwatergirl.jpg","ugs"],["Fireboy & Watergirl 2","clfireboyandwatergirl2.html","games/covers/ugs/clfireboyandwatergirl2.jpg","ugs"],["Fireboy & Watergirl 3","clfireboyandwatergirl3.html","games/covers/ugs/clfireboyandwatergirl3.jpg","ugs"],["Fireboy & Watergirl 5","clfireboyandwatergirl5.html","","ugs"],["Fireboy & Watergirl 6","clfireboyandwatergirl6.html","","ugs"],["Fisquarium","clfisquarium.html","","ugs"],["Five Nights at Baldi's","clfivenightsatbaldisredone.html","","ugs"],["Five Nights at Shrek's Hotel","clfivenightsatshrekshotel.html","games/covers/ugs/clfivenightsatshrekshotel.jpg","ugs"],["Flood Runner","clfloodrunner.html","","ugs"],["Flood Runner 2","clfloodrunner2.html","games/covers/ugs/clfloodrunner2.jpg","ugs"],["Flood Runner 4","clfloodrunner4.html","","ugs"],["Fluidism","clfluidism.html","","ugs"],["FNaF 4: Halloween Edition","clfnaf4halloween.html","games/covers/ugs/clfnaf4halloween.jpg","ugs"],["FNaF Animatronics","clfnafanimatronics.html","","ugs"],["FNaF: Pizzeria Simulator","clfnafps.html","","ugs"],["FNaF: Ultimate Custom Night","clfnafucn.html","games/covers/ugs/clfnafucn.jpg","ugs"],["FNF: VS Garcello","clgarcello.html","","ugs"],["Focus","clfocus.html","","ugs"],["Folder Dungeon","clfolderdungeon.html","","ugs"],["Football Legends","clfootballlegends.html","","ugs"],["Fort Zone","clfortzone.html","","ugs"],["Free Gemas","clfreegemas.html","","ugs"],["Free Rider","clfreerider.html","","ugs"],["Free Rider 2","clfreerider2.html","","ugs"],["Free Rider 3","clfreerider3.html","","ugs"],["Friday Night Funkin': B-Side","clfnfbside.html","","ugs"],["Friday Night Funkin': Mid-Fight Masses","clfnfmidfight.html","","ugs"],["Friday Night Funkin': NEO","clfnfneo.html","games/covers/ugs/clfnfneo.jpg","ugs"],["Friday Night Funkin': VS Hex","clfnfhex.html","games/covers/ugs/clfnfhex.jpg","ugs"],["Friday Night Funkin': VS Miku","clfnfmiku.html","","ugs"],["Friday Night Funkin': VS Tricky","clfnftricky.html","games/covers/ugs/clfnftricky.jpg","ugs"],["Friday Night Funkin': VS Whitty","clfnfwhitty.html","games/covers/ugs/clfnfwhitty.jpg","ugs"],["Galaga","clgalaga.html","","ugs"],["Game & Watch Collection","clgameandwatchcollection.html","","ugs"],["Gangsta Bean","clgangstabean.html","","ugs"],["Gangsta Bean 2","clgangstabean2.html","","ugs"],["Gangster Bros","clgangsterbros.html","","ugs"],["General Chaos","clgeneralchaos.html","","ugs"],["Geometry Vibes","clgeometryvibes.html","","ugs"],["Get on Top","clgetontop.html","","ugs"],["Get to the Top!","clGettothetopalthoughthereisnotop.html","","ugs"],["Ghost Trick","clghosttrick.html","","ugs"],["Gladdihoppers","clgladdihoppers.html","","ugs"],["Glory Hunters","clgloryhunters.html","","ugs"],["Glover","clglover.html","","ugs"],["Goal South Africa","clgoalsouthafrica.html","","ugs"],["Gold Digger FRVR","clgolddiggerfrvr.html","games/covers/ugs/clgolddiggerfrvr.jpg","ugs"],["Golden Sun","clgoldensun.html","games/covers/ugs/clgoldensun.jpg","ugs"],["GoldenEye 007","clgoldeneye007.html","games/covers/ugs/clgoldeneye007.jpg","ugs"],["Golf Orbit","clgolforbit.html","","ugs"],["Golf Sunday","clgolfsunday.html","","ugs"],["Goodboy Galaxy","clgoodboygalaxy.html","","ugs"],["Google Dino Run","clgoogledino.html","games/covers/ugs/clgoogledino.jpg","ugs"],["Gorescript Classic","clgorescriptclassic.html","","ugs"],["Gran Turismo 2","clgranturismo2.html","","ugs"],["Grand Theft Auto 2 (Alt)","clgta22.html","","ugs"],["Grand Theft Auto 2 (Legacy)","clgta2alt.html","","ugs"],["Granny 2","clgranny2.html","games/covers/ugs/clgranny2.jpg","ugs"],["Granny 2 (Alt)","clgranny22.html","","ugs"],["Gravity Mod","clgravitymod.html","","ugs"],["Grey Box Testing","clgrey-box-testing.html","","ugs"],["Grimace's Birthday","clgrimacebirthday.html","","ugs"],["Grindcraft","clgrindcraft.html","","ugs"],["GRN","clgrn.html","","ugs"],["GTA Advance","clgrandtheftautoadvance.html","games/covers/ugs/clgrandtheftautoadvance.jpg","ugs"],["GTA Chinatown Wars","clgtachina.html","games/covers/ugs/clgtachina.jpg","ugs"],["Gun Knight","clgunknight.html","","ugs"],["Gun Mayhem","clgunmayhem.html","games/covers/ugs/clgunmayhem.jpg","ugs"],["Gun Mayhem 2","clgunmayhem2.html","games/covers/ugs/clgunmayhem2.jpg","ugs"],["Gun Mayhem 2 (Alt)","clgunmayhem2goof.html","","ugs"],["Gun Mayhem Redux","clgunmayhemredux.html","games/covers/ugs/clgunmayhemredux.jpg","ugs"],["Gun Night","clgunnight.html","","ugs"],["Gun.Smoke","clgunsmoke.html","","ugs"],["Gunblood","clgunblood.html","","ugs"],["Guncho","clguncho.html","","ugs"],["Gym Stack","clgymstack.html","","ugs"],["Hajime no Ippo","clhajimeippo.html","","ugs"],["Half-Life 2 (Doom Edition)","clhl2doom.html","","ugs"],["Halo: Combat Devolved","clhalocombatdevolved.html","","ugs"],["Handshakes","clhandshakes.html","","ugs"],["Handulum","clhandulum.html","","ugs"],["Hanger 2","clhanger2.html","","ugs"],["Happy Room","clhappyroom.html","","ugs"],["Hardware Tycoon","clhardwaretycoon.html","","ugs"],["Harold's Bad Day","clHaroldsbadday.html","","ugs"],["Harvest Moon","clharvestmoon.html","games/covers/ugs/clharvestmoon.jpg","ugs"],["Harvest Moon 64","clharvestmoon64.html","games/covers/ugs/clharvestmoon64.jpg","ugs"],["Haunt the House","clhauntthehouse.html","","ugs"],["Hei$t","clhei$t.html","","ugs"],["Hextris","clhextris.html","","ugs"],["High Stakes","clhighstakes.html","","ugs"],["Highway Traffic 3D","clhighwaytraffic3d.html","","ugs"],["HiNoHomo","clHiNoHomo.html","","ugs"],["Hipster Kickball","clhipsterkickball.html","","ugs"],["Hit Single Real","clhitsinglereal.html","","ugs"],["Hitbox","clhit8ox.html","","ugs"],["Hobo","clhobo.html","","ugs"],["Hobo 2","clhobo2.html","games/covers/ugs/clhobo2.jpg","ugs"],["Hobo 3","clhobo3.html","games/covers/ugs/clhobo3.jpg","ugs"],["Hobo 4","clhobo4.html","games/covers/ugs/clhobo4.jpg","ugs"],["Hobo 5","clhobo5.html","games/covers/ugs/clhobo5.jpg","ugs"],["Hobo 6","clhobo6.html","games/covers/ugs/clhobo6.jpg","ugs"],["Hobo 7","clhobo7.html","games/covers/ugs/clhobo7.jpg","ugs"],["Hobo vs Zombies","clhobovszombies.html","","ugs"],["Hole.io","clholeio.html","games/covers/ugs/clholeio.jpg","ugs"],["Hollow Knight (Classic)","clhollowknight.html","games/covers/ugs/clhollowknight.jpg","ugs"],["Hover Racer Drive","clhoverracerdrive.html","","ugs"],["Hungry Knight","clhungryknight.html","","ugs"],["Hungry Lamu","clhungrylamu.html","games/covers/ugs/clhungrylamu.jpg","ugs"],["Ice Age Baby","clice age baby.html","","ugs"],["Icy Purple Head","clicypurplehead.html","","ugs"],["Idle Idle Game Dev","clidleidlegamedev.html","","ugs"],["Idle Miner","clidleminorzamnshes12.html","","ugs"],["Idle Miner Tycoon","clidleminertycoon.html","","ugs"],["Indian Truck Simulator","clindiantrucksimiulator.html","","ugs"],["Innkeeper","clinnkeeper.html","","ugs"],["Inside Story","clinsidestory.html","","ugs"],["Interactive Buddy","clinteractivebuddy.html","","ugs"],["Into Ruins","clintoruins.html","","ugs"],["Into Space","clintospace.html","","ugs"],["Into Space 2","clintospace2.html","games/covers/ugs/clintospace2.jpg","ugs"],["Into Space 3","clintospace3.html","","ugs"],["Intrusion","clintrusion.html","","ugs"],["IQ Ball","cliqball.html","","ugs"],["Iron Snout","clironsnout.html","games/covers/ugs/clironsnout.jpg","ugs"],["Iron Soldier","clironsoldier.html","","ugs"],["Jacksmith","cljacksmithencryptedorsmthn.html","","ugs"],["Jacksmith (Flash)","cljacksmith.html","","ugs"],["Jailbreak Obby","cljailbreakobbbobob.html","","ugs"],["James Bond: Nightfire","clnightfire.html","","ugs"],["Jefflings","cljefflings.html","","ugs"],["Jelly Truck","cljellytruckgood.html","","ugs"],["Jelly Truck (Flash)","cljellytruck.html","","ugs"],["Jet Force Gemini","cljetforcegemini.html","games/covers/ugs/cljetforcegemini.jpg","ugs"],["Jet Rush","cljetrush.html","","ugs"],["Johnny Upgrade","cljohnnyupgrade.html","","ugs"],["JUMP","clJUMP.html","","ugs"],["Jumping Shell","cljumpingshell.html","","ugs"],["Just One Boss","cljustoneboss.html","","ugs"],["Kaizo Mario World","clkaizomarioworld.html","","ugs"],["Kalikan","clkalikan.html","","ugs"],["Karate Bros","clkaratebros.html","","ugs"],["Kart Bros","clkartbros.html","","ugs"],["Killer Instinct","clkillerinstinct.html","","ugs"],["Kingdom Hearts: 358/2 Days","clkingdomheartsdays.html","","ugs"],["Kingdom Hearts: Re:coded","clkingdomheartsrecoded.html","","ugs"],["Kingdom Hearts: Re:coded (Alt)","clkingdomheartsrecodedalt.html","","ugs"],["Kirby & Amazing Mirror","clkirbyandtheamzingmirror.html","games/covers/ugs/clkirbyandtheamzingmirror.jpg","ugs"],["Kirby 64","clkirby64.html","games/covers/ugs/clkirby64.jpg","ugs"],["Kirby Squeak Squad","clkirbysqueaksquad.html","games/covers/ugs/clkirbysqueaksquad.jpg","ugs"],["Kirby Super Star","clkirbysuperstar.html","","ugs"],["Kirby Super Star Ultra","clkirbysuperstarultra.html","games/covers/ugs/clkirbysuperstarultra.jpg","ugs"],["Kirby's Dreamland","clkirbysdreamland.html","games/covers/ugs/clkirbysdreamland.jpg","ugs"],["Kirby's Dreamland 3","clkirbysdreamland3.html","","ugs"],["Kitten Cannon","clkittencannon.html","","ugs"],["Klifur","clklifur.html","","ugs"],["Knife Hit","clknifehit.html","games/covers/ugs/clknifehit.jpg","ugs"],["Knightmare Tower","clknightmaretower.html","","ugs"],["Koopa's Revenge","clakoopasrevenge.html","","ugs"],["Koopa's Revenge (Old)","clkoopasrevenge.html","","ugs"],["Koopa's Revenge 2","clakoopasrevenge2.html","","ugs"],["Last Horizon","cllasthorizon.html","","ugs"],["Leader Strike","clleaderstrike.html","","ugs"],["Learn to Die","clearntodie.html","","ugs"],["Learn to Die 2","clearntodie2.html","","ugs"],["LEGO Batman","cllegobatman.html","games/covers/ugs/cllegobatman.jpg","ugs"],["LEGO Batman 2","cllegobatman2superheroes.html","","ugs"],["LEGO Indiana Jones","cllegoindianajones.html","","ugs"],["LEGO Indiana Jones 2","cllegoindianajones2.html","","ugs"],["LEGO Ninjago","cllegoninjago.html","","ugs"],["LEGO Star Wars","cllegostarwars.html","games/covers/ugs/cllegostarwars.jpg","ugs"],["Lemmings","cllemmings.html","","ugs"],["Lever Warriors","clleverwarriors.html","","ugs"],["Light It Up","cllightitup.html","","ugs"],["Little Runmo (Alt)","cllilrunmo.html","","ugs"],["Lock the Door","cllockthedoor.html","","ugs"],["Lode Runner","clloderunner.html","","ugs"],["Lonewolf","cllonewolf.html","","ugs"],["Los Angeles Shark","cllosangelesshark.html","","ugs"],["Low Knight","cllowknight.html","","ugs"],["Lucky Block Obby","cluckyblockobbyEUOPHRATESRIVER.html","","ugs"],["Lucky Blocks","clluckyblocks.html","","ugs"],["Mad Skills Motocross 2","clmadskillsmotocross2.html","","ugs"],["Madalin Stunt Cars","clmadalinstuntcars.html","","ugs"],["Madalin Stunt Cars (Alt)","clmadalinstuntcarsgood.html","","ugs"],["Madalin Stunt Cars (Multiplayer)","clmadalinstuntcarsmultiplayerfixed.html","","ugs"],["Madden '93","clmadden93.html","","ugs"],["Madden '94","clmadden94.html","","ugs"],["Madden '95","clmadden95.html","","ugs"],["Madden '96","clmadden96.html","","ugs"],["Madden '99","clmadden99.html","","ugs"],["Madden Football","clmaddenfootball.html","","ugs"],["Madden Football 64","clmaddenfootball64.html","","ugs"],["Madden NFL","clmaddennfl.html","","ugs"],["Madden NFL 2000","clmaddennfl2000.html","","ugs"],["Madden NFL 2001","clmaddennfl2001.html","","ugs"],["Madden NFL 2002","clmaddennfl2002.html","","ugs"],["Madness Accelerant","clmadnessaccelerant.html","","ugs"],["Madness Combat Defense","clmadnesscombatdefense.html","","ugs"],["Madness Combat Nexus","clmadnesscombatnexus.html","","ugs"],["Madness Hydraulic","clmadnesshydraulic.html","","ugs"],["Madness Off Color","clmadnessoffcolor.html","","ugs"],["Madness Retaliation","clmadnessretaliation.html","","ugs"],["Major League Baseball","clKenGriffeyJrPresentsMajorLeagueBaseball.html","","ugs"],["Make Sure It's Closed","clmakesureitsclosed.html","","ugs"],["Mana God","clmanagod.html","","ugs"],["Mario & Luigi: Partners in Time","clpartnersintime.html","","ugs"],["Mario & Luigi: Superstar Saga","clmarioandluigisuperstarsaga.html","","ugs"],["Mario - Rabbids","clmariominusrabbids.html","","ugs"],["Mario Combat","clmariocombat.html","games/covers/ugs/clmariocombat.jpg","ugs"],["Mario Golf","clmariogolf.html","games/covers/ugs/clmariogolf.jpg","ugs"],["Mario is Missing Done Right","clMarioisMissingDoneRight.html","","ugs"],["Mario Kart 64","clmariokart64.html","games/covers/ugs/clmariokart64.jpg","ugs"],["Mario Kart DS","clmariokartds.html","games/covers/ugs/clmariokartds.jpg","ugs"],["Mario Kart Super Circuit","clmariokartsupercircuit.html","games/covers/ugs/clmariokartsupercircuit.jpg","ugs"],["Mario Paint","clmariopaint.html","games/covers/ugs/clmariopaint.jpg","ugs"],["Mario Party","clmarioparty.html","games/covers/ugs/clmarioparty.jpg","ugs"],["Mario Party 2","clmarioparty2.html","games/covers/ugs/clmarioparty2.jpg","ugs"],["Mario Party 3","clmarioparty3.html","games/covers/ugs/clmarioparty3.jpg","ugs"],["Mario Party DS","clmariopartyds.html","games/covers/ugs/clmariopartyds.jpg","ugs"],["Mario's Mystery Meat","clmariosmysterymeat.html","","ugs"],["Masked Forces Unlimited","clmaskedforcesunlimited.html","","ugs"],["Mastermind World Conqueror","clmastermindworldconquerer.html","","ugs"],["Matrix Rampage","clmatrixrampage.html","","ugs"],["MC FPS FBHD","clmcfpsfbhd.html","","ugs"],["Meat Boy (Classic)","clmeatboy.html","games/covers/ugs/clmeatboy.jpg","ugs"],["Meat Boy (Flash)","clmeatboyflash.html","","ugs"],["Medal of Honor","clmedalofhonor.html","","ugs"],["Medieval Shark","clmedievalshark.html","","ugs"],["Mega Man","clmegaman.html","games/covers/ugs/clmegaman.jpg","ugs"],["Mega Man 2","clmegaman2.html","games/covers/ugs/clmegaman2.jpg","ugs"],["Mega Man 2 (GBA)","clmegaman2gba.html","","ugs"],["Mega Man 3","clmegaman3.html","","ugs"],["Mega Man 4","clmegaman4.html","","ugs"],["Mega Man 5","clmegaman5.html","","ugs"],["Mega Man 6","clmegaman6.html","","ugs"],["Mega Man 7","clmegaman7.html","","ugs"],["Mega Man 8","clmegaman8.html","","ugs"],["Mega Man X","clmegamanx.html","games/covers/ugs/clmegamanx.jpg","ugs"],["Mega Man X 2","clmegamanx2.html","","ugs"],["Mega Man X 3","clmegamanx3.html","","ugs"],["Mega Man X 4","clmegamanx4.html","","ugs"],["Mega Man Zero","clmegamanzero.html","games/covers/ugs/clmegamanzero.jpg","ugs"],["Mega Man ZX","clmegamanzx.html","","ugs"],["Mega Miner","clmegaminer.html","","ugs"],["Merge Round Racers","clmergeroundracers.html","","ugs"],["Metal Gear","clmetalgear.html","","ugs"],["Metal Gear Solid (PSX)","clmetalgearsolidps.html","","ugs"],["Metal Slug Advance","clmetalslugadvance.html","","ugs"],["Metal Slug Mission 1","clmetalslugmission1.html","","ugs"],["Metal Slug Mission 2","clmetalslugmission2.html","","ugs"],["Metal Sonic Hyperdrive","clMetalSonicHyperdrive.html","","ugs"],["Metroid","clmetroid.html","games/covers/ugs/clmetroid.jpg","ugs"],["Metroid 2","clmetroid2.html","","ugs"],["Metroid Fusion","clmetroidfusion.html","games/covers/ugs/clmetroidfusion.jpg","ugs"],["Miami Shark","clmiamishark.html","","ugs"],["Micro Mages","clmicromages.html","","ugs"],["Mighty Knight","clmightyknight.html","","ugs"],["Mighty Knight 2","clmightyknight2.html","","ugs"],["Mimic","clmimic.html","","ugs"],["Mindscape","clmindscape.html","","ugs"],["Minecraft Indev (Alt)","Eaglercraft-Indev-Offline (1).html","","ugs"],["Minhero","clminhero.html","","ugs"],["Mini Crossword","clminicrossword.html","","ugs"],["Mini Mart","clminimart.html","","ugs"],["Mini Tooth","clminitooth.html","","ugs"],["Miragine War","clmiraginewar.html","","ugs"],["Missle Command","clmisslecommand.html","","ugs"],["Mob Control HTML5","clmobcontrolhtml5.html","games/covers/ugs/clmobcontrolhtml5.jpg","ugs"],["Mobius Revolution","clmobiusrevolution.html","","ugs"],["Monkey Mart (Clean)","clmonkeymartenc.html","","ugs"],["Monkey Mart (Raw)","clgoodmonkeymart.html","","ugs"],["Monster Truck Port Stunt","clmonstertruckportstunt.html","","ugs"],["Mortal Kombat","clmortalkombat.html","","ugs"],["Mortal Kombat 2","clmortalkombat2.html","","ugs"],["Mortal Kombat 3","clmortalkombat3.html","","ugs"],["Mother 3 (Earthbound)","clearthbound3.html","","ugs"],["Motherload","clmotherload.html","","ugs"],["Moto Road Rash","clmotoroadrash.html","","ugs"],["Moto X3M Spooky Land","clmotox3mspookyland.html","","ugs"],["Ms. Pac-Man","clmspacman.html","","ugs"],["Multitask","clmultitask.html","games/covers/ugs/clmultitask.jpg","ugs"],["Mutilate-a-Doll","clmutilate-a-doll.html","","ugs"],["My Friend Pedro","clmyfriendpedro.html","","ugs"],["My Friend Pedro Arena","clmyfriendpedroarena.html","","ugs"],["N","cln.html","","ugs"],["NBA Hangtime","clNBAhangtime.html","","ugs"],["NBA Jam","clNBAjam.html","","ugs"],["NBA Jam TE","clnbajamTE.html","","ugs"],["Neon Blaster","clneonblaster.html","","ugs"],["Net Attack","clnetattack.html","","ugs"],["New York Shark","clnewyorkshark.html","","ugs"],["NFL Blitz","clnflblitz.html","","ugs"],["NFS Carbon: Own the City","clnfscarbonowncity.html","","ugs"],["NFS Most Wanted","clnfsmostwanted.html","","ugs"],["NFS Porsche Unleashed","clnfsporcheunleashed.html","","ugs"],["NFS Underground","clnfsunderground.html","","ugs"],["NFS Underground 2","clnfsunderground2.html","","ugs"],["NHL 2002","clnhl2002.html","","ugs"],["NHL Hitz 2003","clnhlhitz2003.html","","ugs"],["Nicktoons: Freeze Frame Frenzy","clNicktoonsFreezeFrameFrenzy.html","","ugs"],["Nightclub Showdown","clnightclubshowdown.html","","ugs"],["Ninja Brawl","clninjabrawl.html","","ugs"],["Nintendo World Cup","clnintendoworldcup.html","","ugs"],["Nintendogs","clnintendogslab.html","games/covers/ugs/clnintendogslab.jpg","ugs"],["Nitrome Must Die","clnitromemustdie.html","games/covers/ugs/clnitromemustdie.jpg","ugs"],["No More Games","clnomoregameasdsadfagfggdfs.html","","ugs"],["Noob Miner","clnoobminer.html","","ugs"],["Not Your Pawn","clnotyourpawn.html","","ugs"],["Null Kevin","clnullkevin.html","","ugs"],["Nuts and Bolts","clNutsandBoltsScrewingPuzzle.html","","ugs"],["Obey the Game","clobeythegame.html","","ugs"],["Offline Paradise","clofflineparadise.html","games/covers/ugs/clofflineparadise.jpg","ugs"],["Omega Nugget Clicker","clomeganuggetclicker.html","","ugs"],["One Night as Freddy's","clonenightasfreddy.html","","ugs"],["OneBit Adventure","clonebitadventure.html","","ugs"],["Only Up Obby","clobbyonlyup.html","","ugs"],["Operius","cloperius.html","","ugs"],["Opposite Day","cloppositeday.html","","ugs"],["Opposum Country","clopposumcountry.html","","ugs"],["Orb of Creation","clorbofcreation.html","","ugs"],["Ordinary Sonic Hack","clordinarysonicromhack.html","","ugs"],["OvO (Alt)","clÖoo.html","","ugs"],["OvO (Fixed)","clovofixed.html","","ugs"],["OvO 2","clovo2.html","games/covers/ugs/clovo2.jpg","ugs"],["OvO Dimensions","clovodimensions.html","","ugs"],["Papa Louie: Burger Attack","clpapalouiewhenburgersattack.html","","ugs"],["Papa Louie: Night Hunt 2","clpapalouienighthunt2.html","","ugs"],["Papa Louie: Pizza Attack","clpapalouiewhenpizzasattack.html","","ugs"],["Papa Louie: Sundae Attack","clpapalouiewhensundaesattack.html","","ugs"],["Papa's Pizzeria (Legacy)","clpizzapapa.html","","ugs"],["Papa's Pizzeria (Mama Mia)","clpapapizzamamamia.html","","ugs"],["Papapizzagood","clpapapizzagood.html","","ugs"],["Paper Mario (Pro Mode)","clpapermariopromode.html","","ugs"],["Paper Mario: TTYD","clpapermariottyd.html","","ugs"],["Paper.io","clpaperio.html","","ugs"],["Paper.io 3D","clpaperio3d.html","games/covers/ugs/clpaperio3d.jpg","ugs"],["Paper.io Mania","clpaperiomania.html","","ugs"],["PaRappa the Rapper (Alt)","clparappatherapperalt.html","","ugs"],["Peacekeeper","clpeacekeeper.html","","ugs"],["Penalty Kicks","clpenaltykicks.html","","ugs"],["Penguin Diner","clpenguindiner.html","","ugs"],["Penguin Pass","clpenguinpass.html","","ugs"],["Pepsiman","clpepsiman.html","","ugs"],["Pepsiman (Alt)","clpepsimanalt.html","","ugs"],["Perfect Dark","clperfectdark.html","","ugs"],["Perfect Hotel","clperfecthotel.html","","ugs"],["Persona (Alt)","clpersonaalt.html","","ugs"],["Persona 2 (Alt)","clpersona2alt.html","","ugs"],["Phasmaphobia (2D)","clphasma.html","","ugs"],["Phoenix Wright: Justice for All","clpheonixjusticeforall.html","","ugs"],["Pico Driller","clpicodriller.html","","ugs"],["Pico Hot","clpicohot.html","","ugs"],["Pico Life","clpicolife.html","","ugs"],["Pico Night Funkin'","clpiconightpunkin.html","","ugs"],["Pico vs Beard","clpicovsbeardx.html","","ugs"],["Pico's School","clpicosschool.html","","ugs"],["PICO-8","clpico8.html","","ugs"],["Pieces of Cake","clpiecesofcake.html","","ugs"],["Pikwip","clpikwip.html","","ugs"],["Ping Pong Chaos","clpingpongchaos.html","","ugs"],["Pink Bike","clpinkbike.html","","ugs"],["Pitfall","clpitfall.html","","ugs"],["Pixel Battlegrounds.io","clpixelbattlegroundsio.html","","ugs"],["Pixel Combat 2","clpixelcombat2.html","","ugs"],["Pixel Quest: Lost Idols","clpixelquestlostidols.html","","ugs"],["Pixel Speedrun","clpixelspeedrun.html","","ugs"],["Pizza Tower (Classic)","clpizzatower.html","games/covers/ugs/clpizzatower.jpg","ugs"],["Plangman","clplangman.html","","ugs"],["Plazma Burst","clplazmaburst.html","","ugs"],["Pogo 3D","clpogo3D.html","","ugs"],["Pokemon Black (Alt)","clpokeblackalt.html","","ugs"],["Pokemon Black 2 (Alt)","clpokeblack2alt.html","","ugs"],["Pokemon Blaze Black 2 Redux","clpokeblazeblack2redux.html","","ugs"],["Pokemon Clover","clpokemonclover.html","","ugs"],["Pokemon Emerald Crest","clpokemonemeraldcrest.html","games/covers/ugs/clpokemonemeraldcrest.jpg","ugs"],["Pokemon Emerald Imperium","clpokemonemeraldimperium.html","","ugs"],["Pokemon Emerald Kaizo","clpokemonemeraldkaizo.html","","ugs"],["Pokemon Emerald Mini","clpokemonemeraldmini.html","","ugs"],["Pokemon Emerald Randomizer","clpokeemeraldrandom.html","","ugs"],["Pokemon Emerald Rouge","clPokemonemeraldrouge.html","","ugs"],["Pokemon Emerald Seaglass","clpokemonemeraldseaglass.html","","ugs"],["Pokemon Energized Emerald","clpokemonenergizedemerald.html","","ugs"],["Pokemon Evolved","clpokemonevolvedsfdgsdfs.html","","ugs"],["Pokemon FireRed Randomizer","clpokemonfireredrandomized.html","","ugs"],["Pokemon FireRed/LeafGreen Plus","clpokemonfireredandleafgreenplusedition.html","","ugs"],["Pokemon Inclement Emerald","clinclementemerald.html","","ugs"],["Pokemon Last Fire Red","cllastfirered.html","","ugs"],["Pokemon Light Platinum","clpokelightplatinum.html","","ugs"],["Pokemon Mystery Dungeon","clpokemonmysterydungeon.html","games/covers/ugs/clpokemonmysterydungeon.jpg","ugs"],["Pokemon Mystery: Explorers of Sky","clpokemysteryexplorersofsky.html","","ugs"],["Pokemon Platinum Randomizer","clpokeplatinumrandomized.html","","ugs"],["Pokemon Radical Red","clradicalred.html","games/covers/ugs/clradicalred.jpg","ugs"],["Pokemon Rocket Edition","clPokemonrocketedition.html","","ugs"],["Pokemon Run & Bun","clpokerunandbun.html","","ugs"],["Pokemon Scorched Silver","clpokescorchedsilver.html","","ugs"],["Pokemon Stunning Steel","clPokémonstunningsteel.html","","ugs"],["Pokemon Sword & Shield Ultimate Plus","clswordandshieldultimateplus.html","","ugs"],["Pokemon Ultimate Fusion","clpokemonultimatefusion.html","","ugs"],["Pokemon Volt White 2 Redux","clpokevoltwhite2redux.html","","ugs"],["Pokemon Voyager","clpokevoyager.html","","ugs"],["Pokemon White 2 (Alt)","clpokewhite2alt.html","","ugs"],["Porklike","clporklike.html","","ugs"],["Portal (Flash)","clportalflash.html","","ugs"],["Portal 2D","clportal2d.html","","ugs"],["Portal Defenders Fast Break","clportaldefendersfastbreak.html","","ugs"],["Portal Defenders TD","clportaldefendersTD.html","","ugs"],["Porter","clporter.html","","ugs"],["Potatoman Seeks the Troof","clpotatomanseeksthetroof.html","","ugs"],["Praxis Fighter X","clpraxisfighterx.html","","ugs"],["Pre-Bronze Age","clprebronzeage.html","","ugs"],["Pre-Civilization Bronze Age","clprecivilationbronzeage.html","","ugs"],["Prehistoric Shark","clprehistoricshark.html","","ugs"],["Primary","clprimary.html","","ugs"],["Pull Frog","clpullfrog.html","","ugs"],["Punch-Out!!","clpunchout.html","","ugs"],["Puppet Hockey","clpuppethockey.html","","ugs"],["Push Your Luck","clpushyourluck.html","","ugs"],["Puyo Puyo Fever","clpuyopuyofever.html","","ugs"],["Q*bert","clqbert.html","","ugs"],["Quake 2","clquake2.html","","ugs"],["Quake 3","clquake3.html","","ugs"],["Quake 64","clquake64.html","","ugs"],["Quickie World","clquickieworld.html","","ugs"],["QWOP","clqwop.html","","ugs"],["Racing Arena","clracingarena.html","","ugs"],["Rad Racer","clradracer.html","","ugs"],["Ragdoll Soccer","clragdollsoccer.html","","ugs"],["Rainbow Six","clrainbowsix.html","","ugs"],["Rainbow Six (Alt)","clrainbowsixalt.html","","ugs"],["Ray 1","clray1.html","","ugs"],["Ray 2","clray2.html","","ugs"],["Rayman","clrayman.html","games/covers/ugs/clrayman.jpg","ugs"],["Raze","clraze.html","","ugs"],["Raze 2","clraze2.html","","ugs"],["Raze 3","clraze3.html","","ugs"],["Reach the Core","clreachthecore.html","","ugs"],["Real Flight Sim","clrealflightsim.html","","ugs"],["Red Handed","clredhanded.html","","ugs"],["Red Tie Runner","clredtierunner.html","","ugs"],["Red vs Blue 2","clredvsblue2.html","","ugs"],["Red vs Blue War","clredvsbluewar.html","","ugs"],["Reign of Centipede","clreignofcentipede.html","","ugs"],["Renegades","clrenegades.html","","ugs"],["Resizer","clresizer.html","","ugs"],["Resort Empire","clresortempire.html","","ugs"],["Retro Ping Pong","clretropingpong.html","","ugs"],["Return Man","clreturnman.html","","ugs"],["Return Man 2","clreturnman2.html","","ugs"],["Return to Riddle School","clreturntoriddleschool.html","","ugs"],["Revolution Idle","clrevolutionidle.html","","ugs"],["Rhythm Heaven DS","clrhythymymheaven.html","","ugs"],["Rhythm Heaven Gold","clrhythmheaven.html","games/covers/ugs/clrhythmheaven.jpg","ugs"],["Ricochet Kills 2","clricochetkills2.html","","ugs"],["Riddle Middle School","clriddlemiddleschool.html","","ugs"],["Ridge Racer","clridgeracer.html","","ugs"],["Road of the Dead","clroadofthedead.html","","ugs"],["Road of the Dead 2","clroadofthedead2.html","","ugs"],["Rocket Jump","clrocketjump.html","","ugs"],["Rocket Knight Adventures","clrocketknightadventures.html","","ugs"],["Rocket League","clrocketleague.html","games/covers/ugs/clrocketleague.jpg","ugs"],["Rocketpult","clrocketpult.html","","ugs"],["Rodha","clrodha.html","","ugs"],["Rogue Soul","clroguesoul.html","","ugs"],["Rogue Soul 2","clroguesoul2.html","","ugs"],["Roller Baller","clrollerballer.html","","ugs"],["Rotate","clrotate.html","","ugs"],["Roulette Knight","clrouletteknight.html","","ugs"],["Ruffle Emulator","clruffle.html","games/covers/ugs/clruffle.jpg","ugs"],["Run 2","clrun2.html","games/covers/ugs/clrun2.jpg","ugs"],["Russian Car Driver","clrussiancardriver.html","","ugs"],["Sands of the Coliseum","clsandsofthecoliseum.html","","ugs"],["Sandtrix","clsandtris.html","games/covers/ugs/clsandtris.jpg","ugs"],["SAS: Zombie Assault 2","clsaszombieassault2.html","","ugs"],["Scrapyard Dog","clscrapyarddog.html","","ugs"],["Scribblenauts","clscribblenauts.html","games/covers/ugs/clscribblenauts.jpg","ugs"],["Scuba Bear","clscubabear.html","","ugs"],["Sea Mongrel","clseamongrel.html","","ugs"],["Secret of Mana","clsecretofmana.html","","ugs"],["Sentry Fortress","clsentryfortress.html","","ugs"],["SFK","clsfk.html","","ugs"],["SFK 2","clsfk2.html","","ugs"],["SFK Last Stand","clsfklaststand.html","","ugs"],["SFK League","clsfkleague.html","","ugs"],["SHC 1","clshc1.html","","ugs"],["SHC 2","clshc2.html","","ugs"],["SHC 3","clshc3.html","","ugs"],["Shift","clshift.html","games/covers/ugs/clshift.jpg","ugs"],["Shift 2","clshift2.html","games/covers/ugs/clshift2.jpg","ugs"],["Shift 3","clshift3.html","games/covers/ugs/clshift3.jpg","ugs"],["Short Life","clshortlife.html","","ugs"],["Shred Mill","clshredmill.html","","ugs"],["SHW Ultimate","clshwultimatem.html","","ugs"],["Side Pocket","clsidepocket.html","","ugs"],["Sierra 7","clsierra7.html","","ugs"],["Silent Hill (Alt)","clsilenthillalt.html","","ugs"],["Silo Showdown","clsiloshowdow.html","","ugs"],["Skate It","clskateit.html","","ugs"],["Skibidi Backrooms","clskibidiinthebackrooms.html","","ugs"],["Slide in the Woods","clslideinthewoods.html","","ugs"],["Slime Laboratory","clslimelabratory.html","","ugs"],["Slipways","clslipways.html","","ugs"],["Slope 2-Player","clslope2player.html","","ugs"],["Slot or Not","clslotornot.html","","ugs"],["Smash Remix","clsmashremix.html","","ugs"],["SMT: Devil Survivor","clshinmegamitenseidevilsurvivor.html","","ugs"],["Snail Bob","clsnailbob.html","","ugs"],["Snake Like","clsnakelike.html","","ugs"],["Snake.is","clsnakeis.html","","ugs"],["Sniper Shot","clsnipershot.html","","ugs"],["Sniper V2","clsniperv2.html","","ugs"],["Snow Rider","clsnowrid.html","","ugs"],["Snow Rider (Alt)","clsnowrideee.html","","ugs"],["Snow Rider (Legacy)","clsnowriderrrr.html","","ugs"],["Snow Rider 3D (Clean)","clsnowridergoodygumdrops.html","","ugs"],["Snow Road","clsnowroad.html","","ugs"],["Snowball.io","clsnowballio.html","games/covers/ugs/clsnowballio.jpg","ugs"],["Soccer Bros","clsoccerbros.html","","ugs"],["Soccer Random (Best)","clsoccerrandomgood.html","","ugs"],["Sonic & Ashuro","clsonicandashuro.html","","ugs"],["Sonic & Knuckles","clsonicandknuckles.html","games/covers/ugs/clsonicandknuckles.jpg","ugs"],["Sonic 1 Contemporary","clsonic1contemporary.html","","ugs"],["Sonic 1 Score Rush","clSonic1ScoreRush.html","","ugs"],["Sonic 2 Score Rush","clSonic2ScoreRush.html","","ugs"],["Sonic 3 & Knuckles","clsonic3andknuckles.html","","ugs"],["Sonic 3 Complete","clsonic3complete.html","games/covers/ugs/clsonic3complete.jpg","ugs"],["Sonic 3D Blast DX","clsonic3dblastdx.html","","ugs"],["Sonic Advance","clsonicadvance.html","games/covers/ugs/clsonicadvance.jpg","ugs"],["Sonic Advance 2 SP","clsonicadvance2sp.html","","ugs"],["Sonic Advance 3","clsonicadvance3.html","","ugs"],["Sonic Battle","clsonicbattle.html","","ugs"],["Sonic Classic Heroes","clsonicclassicheroes.html","","ugs"],["Sonic Colors","clsoniccolors.html","","ugs"],["Sonic Delta Origins","clsonicdeltaorigins.html","","ugs"],["Sonic Hellfire Saga","clSonicHellfireSaga.html","","ugs"],["Sonic Jam","clsonicjam.html","games/covers/ugs/clsonicjam.jpg","ugs"],["Sonic Megamix","clsonicmegamix.html","games/covers/ugs/clsonicmegamix.jpg","ugs"],["Sonic R","clsonicr.html","games/covers/ugs/clsonicr.jpg","ugs"],["Sonic R (Alt)","clsonicralt.html","","ugs"],["Sonic Revert","clsonicrevert.html","","ugs"],["Sonic Rush","clsonicrush.html","games/covers/ugs/clsonicrush.jpg","ugs"],["Sonic Rush Adventure","clsonicrushadventure.html","","ugs"],["Sonic Spinball","clsonicspinball.html","games/covers/ugs/clsonicspinball.jpg","ugs"],["Sonic the Hedgehog","clsonicthehedgehog.html","games/covers/ugs/clsonicthehedgehog.jpg","ugs"],["Sonic the Hedgehog 2","clsonicthehedgehog2.html","games/covers/ugs/clsonicthehedgehog2.jpg","ugs"],["Sonic the Hedgehog 3","clsonicthehedgehog3.html","games/covers/ugs/clsonicthehedgehog3.jpg","ugs"],["Sonny 2","clsonny2.html","","ugs"],["Soul Jumper","clsouljumper.html","","ugs"],["Space Company","clspacecompany.html","","ugs"],["Space is Key","clspaceiskey.html","","ugs"],["Space is Key 2","clspaceiskey2.html","","ugs"],["Space is Key: Xmas","clspaceiskeyxmas.html","","ugs"],["Space Wars Battleground","clspacewarsbattleground.html","","ugs"],["Spewer","clspewer.html","","ugs"],["Sprunked","clsprunked.html","","ugs"],["Sprunki Clicker","clsprunkiclicker.html","","ugs"],["Squid Playground","clsquidplayground.html","","ugs"],["Stack Ball.io","clstackballio.html","","ugs"],["Star Fox","clstarfox.html","","ugs"],["Star Fox 64","clstarfox64.html","games/covers/ugs/clstarfox64.jpg","ugs"],["Star Raiders","clstarraiders.html","","ugs"],["Stealth Assassin","clstealthassassin.html","","ugs"],["Steel Empire","clsteelempire.html","","ugs"],["Stick Archers Battle","clstickarchersbattle.html","","ugs"],["Stick Merge","clstickmerge.html","","ugs"],["Stick RPG Complete","clstickrpgcomplete.html","","ugs"],["Stick Slasher","clstickslasher.html","games/covers/ugs/clstickslasher.jpg","ugs"],["Stick War","clstickwar.html","games/covers/ugs/clstickwar.jpg","ugs"],["Stick War 2","clstickwar2.html","games/covers/ugs/clstickwar2.jpg","ugs"],["Stickman Duel","clstickmanduel.html","games/covers/ugs/clstickmanduel.jpg","ugs"],["Stickman Game (Unknown)","clumstickmangameidkiforgor.html","","ugs"],["Stickman GTA City","clstickmangtacity.html","","ugs"],["Stickman Kingdom Clash","clStickmanKingdomclash.html","","ugs"],["Stickman: Stealing the Diamond","clstickmanstealingdiamond.html","","ugs"],["Storm the House","clstormthehouse.html","","ugs"],["Storm the House 3","clstormthehouse3.html","","ugs"],["Strange Rope Police","clstreangeropepolice.html","","ugs"],["Street Fighter 2","clstreetfighter2.html","games/covers/ugs/clstreetfighter2.jpg","ugs"],["Street Fighter 2 Turbo","clstreetfighter2turbo.html","","ugs"],["Street Fighter Alpha 3","clstreetfighteralpha3.html","","ugs"],["Strike Force Heroes","clstrikeforceheroes.html","","ugs"],["Strike Force Heroes 2","clstrikeforceheroes2.html","","ugs"],["Strike Force Heroes 3","clstrikeforceheroes3.html","","ugs"],["Style Savvy","clstylesavvy.html","","ugs"],["Subway Surfers: Barcelona","clsubwaysurfersbarcelona.html","","ugs"],["Subway Surfers: Beijing","clsubwaysurfersbeijing.html","","ugs"],["Subway Surfers: Berlin","clsubwaysurfersberlin.html","","ugs"],["Subway Surfers: Buenos Aires","clsubwaysurfersbuenosaires.html","","ugs"],["Subway Surfers: Havana","clsubwaysurfershavana.html","","ugs"],["Subway Surfers: Houston","clsubwaysurfershouston.html","","ugs"],["Subway Surfers: Iceland","clsubwaysurfersiceland.html","","ugs"],["Subway Surfers: London","clsubwaysurferslondon.html","","ugs"],["Subway Surfers: Mexico","clsubwaysurfersmexico.html","","ugs"],["Subway Surfers: Miami","clsubwaysurfersmiami.html","","ugs"],["Subway Surfers: Monaco","clsubwaysurfersmonaco.html","","ugs"],["Subway Surfers: New Orleans","clsubwaysurfersneworleans.html","","ugs"],["Subway Surfers: San Francisco","clsubwaysurferssanfrancisco.html","","ugs"],["Subway Surfers: San Francisco (Alt)","clsubwaysurferssanfrancisco(1).html","","ugs"],["Subway Surfers: St. Petersburg","clsubwaysurfersstpetersburg.html","","ugs"],["Subway Surfers: Winter Holiday","clsubwaysurferswinterholiday.html","","ugs"],["Subway Surfers: Zurich","clsubwaysurferszurich.html","","ugs"],["Sugar Sugar","clsugarsugar.html","","ugs"],["Suika Pico","clsuikapico.html","","ugs"],["Sun and Moon","clsunandmoon.html","","ugs"],["Super Bomberman","clsuperbomberman.html","games/covers/ugs/clsuperbomberman.jpg","ugs"],["Super Bomberman 2","clsuperbomberman2.html","","ugs"],["Super Bomberman 3","clsuperbomberman3.html","","ugs"],["Super Bomberman 4","clsuperbomberman4.html","","ugs"],["Super Bomberman 5","clsuperbomberman5.html","","ugs"],["Super Car Rush","clsupercarrush.html","","ugs"],["Super Castlevania VI","clsupercastlevaniaVI.html","","ugs"],["Super Chibi Knight","clsuperchibiknight.html","","ugs"],["Super Dark Deception","clsuperdarkdeception.html","","ugs"],["Super Diagonal Mario 2","clsuperdiagonalmario2.html","","ugs"],["Super House of Dead Ninjas","clsuperhouseofdeadninjas.html","","ugs"],["Super Mario","clsupermario.html","","ugs"],["Super Mario 64 DS","clsupermario64ds.html","","ugs"],["Super Mario 64: B3313","clB3313.html","","ugs"],["Super Mario Advance 2","clsmadvance2.html","","ugs"],["Super Mario Advance 3","clsmadvance3.html","","ugs"],["Super Mario All-Stars","clsupermarioallstars.html","","ugs"],["Super Mario Bros. 2 (US)","clsupermariobros2us.html","","ugs"],["Super Mario Bros. 3 (Raw)","clsupermariobros3real.html","","ugs"],["Super Mario Bros. Crossover","clsmbc.html","","ugs"],["Super Mario Bros. Crossover (Alt)","clsmbcrossover.html","","ugs"],["Super Mario Kart","clsupermariokart.html","games/covers/ugs/clsupermariokart.jpg","ugs"],["Super Mario Land","clsupermarioland.html","games/covers/ugs/clsupermarioland.jpg","ugs"],["Super Mario Land 2","clsupermarioland2.html","games/covers/ugs/clsupermarioland2.jpg","ugs"],["Super Mario Mon","clsupermariomon.html","","ugs"],["Super Mario RPG","clsupermariorpg.html","games/covers/ugs/clsupermariorpg.jpg","ugs"],["Super Mario World","clsupermarioworld.html","games/covers/ugs/clsupermarioworld.jpg","ugs"],["Super Mario World 2","clNewSuperMarioWorld2AroundtheWorld.html","","ugs"],["Super Mario World 2: Yoshi's Island","clsupermarioworld2.html","","ugs"],["Super Mario World: 7 Golden Statues","clSuperMarioWorldThe SecretOfThe7GoldenStatues.html","","ugs"],["Super Metroid","clsupermetroid.html","games/covers/ugs/clsupermetroid.jpg","ugs"],["Super Noah's Ark 3D","clsupernoahsark3D.html","","ugs"],["Super Oliver World","clsuperoliverworld.html","games/covers/ugs/clsuperoliverworld.jpg","ugs"],["Super Punch-Out!!","clsuperpunchout.html","","ugs"],["Super Puzzle Fighter 2 Turbo","clsuperpuzzlefighter2turbo.html","","ugs"],["Super Puzzle Fighter 2 Turbo (Alt)","clsuperpuzzlefighter2turboalt.html","","ugs"],["Super Scribblenauts","clsuperscribblenauts.html","","ugs"],["Super Smash Flash 2","clsupersmashflash2.html","","ugs"],["Super Smash Flash 2 (Legacy)","clsupersmashflash2butdifversion.html","","ugs"],["Super Tilt Bros","clsupertiltbros.html","","ugs"],["Superfighters","clsuperfighters.html","","ugs"],["Superhotline Miami","clsuperhotlinemiami.html","","ugs"],["Surviv.io","clsurvevio.html","","ugs"],["Survival Race V2","clsurvivalracev2.html","","ugs"],["Sushi Cat","clsushicat.html","","ugs"],["Sushi Cat 2","clsushicat2.html","","ugs"],["Sushi Unroll","clsushiunroll.html","","ugs"],["Swerve","clswerve.html","","ugs"],["Switchblade","clswitchblade.html","","ugs"],["Swordplay","clswordplay.html","","ugs"],["Swords and Sandals","clswordsandsandals.html","games/covers/ugs/clswordsandsandals.jpg","ugs"],["Swords and Sandals 2","clswordsandsandals2.html","games/covers/ugs/clswordsandsandals2.jpg","ugs"],["Sydney Shark","clsydneyshark.html","","ugs"],["Table Tanks","cltabletanks.html","","ugs"],["Table Tennis World Tour","cltabletennisworldtour.html","","ugs"],["Taisei Project","cltaisei.html","","ugs"],["Tank Mayhem","cltankmayhem.html","","ugs"],["Tank Pixel","cltankpixel.html","","ugs"],["Tanuki Sunset (Flash)","cltanukisunset.html","games/covers/ugs/cltanukisunset.jpg","ugs"],["Tapper","cltapper.html","","ugs"],["Tasty Planet","cltastyplanet.html","","ugs"],["Tecmo Bowl","cltecmobowl.html","","ugs"],["Telephone Trouble","cltelephonetrouble.html","","ugs"],["Telocation","cltelocation.html","","ugs"],["Temp Overdose","cltempoverdose.html","","ugs"],["Tempest 2000","cltempest2000.html","","ugs"],["Temple of Boom","cltempleofboom.html","","ugs"],["Terra","clterra.html","","ugs"],["Territory War","clterritorywar.html","","ugs"],["Tetris (GBA)","cltetrisgba.html","","ugs"],["Tetris Attack","cltetrisattack.html","","ugs"],["The Classroom","cltheclassroom.html","","ugs"],["The Classroom 2","cltheclassroom2.html","","ugs"],["The Classroom 3","cltheclassroom3.html","","ugs"],["The Deepest Sleep","clthedeepestsleep.html","","ugs"],["The Enchanted Cave 2","cltheenchantedcave2.html","","ugs"],["The Final Earth 2","clfinalearth2.html","games/covers/ugs/clfinalearth2.jpg","ugs"],["The Impossible Game","cltheimpossiblegame.html","","ugs"],["The Impossible Quiz","climpossiblequiz.html","games/covers/ugs/climpossiblequiz.jpg","ugs"],["The Impossible Quiz (Alt)","climpossiblequiz (1).html","","ugs"],["The Last Stand","clthelaststand.html","","ugs"],["The Last Stand 2","cllaststand2.html","","ugs"],["The Last Stand: Union City","clthelaststandunioncity.html","","ugs"],["The Last Stand: Union City (Alt)","clthelaststandunioncity (1).html","","ugs"],["The Legend of Zelda 1","clloz1.html","","ugs"],["The Pit","clthepit.html","","ugs"],["The Takeover","cltakeover.html","","ugs"],["Theme Park","clthemepark.html","","ugs"],["There Is No Game","clthereisnofile.html","games/covers/ugs/clthereisnofile.jpg","ugs"],["Thermomorph","clthermomorph.html","","ugs"],["Throw a Potato","clthrowapotato.html","","ugs"],["Throw a Potato Again","clthrowapotatoagain.html","","ugs"],["Time Warriors","cltimewarriors.html","","ugs"],["Toastarling","cltoastarling.html","","ugs"],["Toasterball","cltoasterball.html","","ugs"],["Tony Hawk's Pro Skater 2","cltonyhawkskater2.html","","ugs"],["Tony Hawk's Pro Skater 4","cltonyhawkskater4.html","games/covers/ugs/cltonyhawkskater4.jpg","ugs"],["Tony Hawk's Underground","cltonyhawksunderground.html","","ugs"],["Too Many Types","cltoomanytypes.html","","ugs"],["Top Speed Racing 3D","cltopspeedracing3d.html","","ugs"],["Tower Blocks","cltowerblocks.html","","ugs"],["Trace","cltrace.html","","ugs"],["Trap the Cat","cltrapthecat.html","","ugs"],["Triple Play 2000","cltripleplay2000.html","","ugs"],["Troll Face Quest 1","cltrollfacequest1.html","","ugs"],["Troll Face Quest 10","cltrollfacequest10.html","","ugs"],["Troll Face Quest 11","cltrollfacequest11.html","","ugs"],["Troll Face Quest 12","cltrollfacequest12.html","","ugs"],["Troll Face Quest 13","cltrollfacequest13.html","","ugs"],["Troll Face Quest 2","cltrollfacequest2.html","","ugs"],["Troll Face Quest 3","cltrollfacequest3.html","","ugs"],["Troll Face Quest 4","cltrollfacequest4.html","","ugs"],["Troll Face Quest 5","cltrollfacequest5.html","","ugs"],["Troll Face Quest 6","cltrollfacequest6.html","","ugs"],["Troll Face Quest 7","cltrollfacequest7.html","","ugs"],["Troll Face Quest 8","cltrollfacequest8.html","","ugs"],["Troll Face Quest 9","cltrollfacequest9.html","","ugs"],["Truck Simulator","cltrucksim.html","","ugs"],["Tunnel Rush (Best)","cltunnelrushbetter.html","","ugs"],["Turok: Dinosaur Hunter","clturokdinosaurhunter.html","games/covers/ugs/clturokdinosaurhunter.jpg","ugs"],["Twisted Metal","cltwistedmetal.html","","ugs"],["Twisted Metal 2","cltwistedmetal2.html","","ugs"],["Two Ball 3D","cltwoball3d.html","","ugs"],["UCDS","clucds.html","","ugs"],["UFO Swamp Odyssey","clufoswampoddysey.html","","ugs"],["Ultimate Assassin 2","clultimateassassian2.html","","ugs"],["Ultimate Assassin 3","clultimateassassian3.html","","ugs"],["Ultimate Mortal Kombat","clultimatemortalkombat.html","","ugs"],["Ultimate Mortal Kombat 3","clultimatemortalkombat3.html","games/covers/ugs/clultimatemortalkombat3.jpg","ugs"],["Ultimate Skibidi Brainrot","clskibididibidygyattohiorizzingallovertheplacestillwatermangotheoryfemboydrool.html","","ugs"],["Ultrakill (2D)","clultrakill.html","games/covers/ugs/clultrakill.jpg","ugs"],["Underneath","clunderneath.html","","ugs"],["Unfair Mario","clunfairmario.html","games/covers/ugs/clunfairmario.jpg","ugs"],["Unfair Mario (Working)","clunfairmarioworkquestionmark.html","","ugs"],["Unicycle Hero","clunicyclehero.html","","ugs"],["Upgrade Complete","clupgradecomplete.html","","ugs"],["Upgrade Complete 2","clupgradecomplete2.html","","ugs"],["UpSlash","clupslash.html","","ugs"],["UZG","clUZG.html","","ugs"],["Vanguard","clvanguard.html","","ugs"],["Vex 2","clvex2.html","games/covers/ugs/clvex2.jpg","ugs"],["Villager","clvillager.html","","ugs"],["Volleyball Challenge","clvollyballchallenge.html","","ugs"],["VVVVVV","clvvvvvv.html","","ugs"],["Waluigi's Taco Stand","clwaluigitacostand.html","","ugs"],["War the Knight","clwartheknight.html","","ugs"],["Warfare 1944","clwarfare1944.html","","ugs"],["Wario Land 4","clwarioland4.html","games/covers/ugs/clwarioland4.jpg","ugs"],["WarioWare D.I.Y.","clwariowarediy.html","games/covers/ugs/clwariowarediy.jpg","ugs"],["WarioWare Inc.","clwariowareinc.html","","ugs"],["Waterpool.io","clwaterpoolio.html","","ugs"],["Wave Race 64","clwaverace64.html","","ugs"],["Wave Run","clwaverun.html","","ugs"],["We Become What We Behold","clwebecomewhatwebehold.html","games/covers/ugs/clwebecomewhatwebehold.jpg","ugs"],["Whack Your Computer","clwhackyourcomputer.html","","ugs"],["Wheely 1","clwheely.html","games/covers/ugs/clwheely.jpg","ugs"],["Wheely 2","clwheely2.html","games/covers/ugs/clwheely2.jpg","ugs"],["Windows Doors","clwindowsdoors.html","","ugs"],["Winter Falling","clwinterfalling.html","","ugs"],["Wipeout 2097","clwipeout2097.html","","ugs"],["Wipeout 2097 (Alt)","clwipeout2097alt.html","","ugs"],["Witchcraft TD","clwitchcrafttd.html","","ugs"],["Wolfenstein","clwolfenstein.html","","ugs"],["Woodworm","clwoodworm.html","","ugs"],["World Cup 98","clworldcup98.html","","ugs"],["World's Hardest Game","clworldshardestgame.html","games/covers/ugs/clworldshardestgame.jpg","ugs"],["World's Hardest Game 2","clworldshardestgame2.html","games/covers/ugs/clworldshardestgame2.jpg","ugs"],["World's Hardest Game 3","clworldshardestgame3.html","","ugs"],["World's Hardest Game 4","clworldshardestgame4.html","","ugs"],["Wrestle Bros","clwrestlebros.html","","ugs"],["Xevious","clXevious.html","","ugs"],["Yars' Revenge","clyarsrevenge.html","","ugs"],["Yellow","clyellow.html","","ugs"],["Yoshi's Strange Quest","clYoshisStrangeQuest.html","","ugs"],["You Are Lucky","clyouarelucky.html","","ugs"],["You vs 100 Skibidi","clyouvs100skibidi.html","","ugs"],["Zelda 2: The Legend of Link","clzelda2thelegendoflink.html","","ugs"],["Zelda: A Link to the Past","cllinktothepast.html","games/covers/ugs/cllinktothepast.jpg","ugs"],["Zelda: Link's Awakening","cllozlinkawakening.html","","ugs"],["Zelda: Majora's Mask","clmajorasmask.html","games/covers/ugs/clmajorasmask.jpg","ugs"],["Zelda: Minish Cap","cllozminishcap.html","","ugs"],["Zelda: Minish Cap (Alt)","clzeldaminishcap.html","","ugs"],["Zelda: Ocarina of Time","clocarinaoftime.html","games/covers/ugs/clocarinaoftime.jpg","ugs"],["Zelda: Oracle of Seasons","cllozoracleofseasons.html","","ugs"],["Zelda: Spirit Tracks","cllozspirittracks.html","","ugs"],["Zen Word","clzenword.html","","ugs"],["Zombie Exploder","clzombieexploder.html","","ugs"],["Zombie Road","clzombieroad.html","","ugs"],["Zombies Ate My Neighbors","clzombiesatemyneighboors.html","","ugs"],["Zombopaclypse 2","clzombopaclypse2.html","","ugs"],["Zombotron","clzombotron.html","games/covers/ugs/clzombotron.jpg","ugs"],["Zombotron 2","clzombotron2.html","games/covers/ugs/clzombotron2.jpg","ugs"],["Zombotron Reboot","clzombotronreboot.html","","ugs"],["Zrist","clzrist.html","","ugs"],["Zuma","clzuma.html","","ugs"],["Zuma Shooter","clzumashooter.html","","ugs"]],GMATH=[["-3","816.html","games/covers/gn/816.jpg","gn"],["-b","817-f.html","games/covers/gn/817.jpg","gn"],["1 Date Danger","653-fix2.html","games/covers/gn/653.jpg","gn"],["10 Bullets","883.html","games/covers/gn/883.jpg","gn"],["10 Minutes Till Dawn","430-fix2.html","games/covers/gn/430.jpg","gn"],["115 in 1","893.html","games/covers/gn/893.jpg","gn"],["12 Mini Battles","295-fix.html","games/covers/gn/295.jpg","gn"],["1v1.LoL","58-fix2.html","games/covers/gn/58.jpg","gn"],["20 Minutes Till Dawn","819-fix2.html","games/covers/gn/819.jpg","gn"],["2048","114-fix2.html","games/covers/gn/114.jpg","gn"],["2048 Merge Run","375-fix2.html","games/covers/gn/375.jpg","gn"],["3D Bolt Master","663-fix2.html","games/covers/gn/663.jpg","gn"],["3D Bowling","320-fix2.html","games/covers/gn/320.jpg","gn"],["60 Seconds! Reatomized","858.html","games/covers/gn/858.jpg","gn"],["64 in 1 NES","732-fix2.html","games/covers/gn/732.jpg","gn"],["8 Ball Classic","146-fix2.html","games/covers/gn/146.jpg","gn"],["8 Ball Pool","115-fix.html","games/covers/gn/115.jpg","gn"],["99 Balls","431-fix2.html","games/covers/gn/431.jpg","gn"],["[!] COMMENTS","596-fix2.html","","gn"],["A Bite at Freddy's","258-fix.html","games/covers/gn/258.jpg","gn"],["A Dance of Fire and Ice","59-fix2.html","games/covers/gn/59.jpg","gn"],["A Difficult Game About Climbing","672-fix2.html","games/covers/gn/672.jpg","gn"],["A Game About Feeding A Black Hole","719-fix2.html","games/covers/gn/719.jpg","gn"],["A Small World Cup","435-fix.html","games/covers/gn/435.jpg","gn"],["Abandoned","432-fix.html","games/covers/gn/432.jpg","gn"],["Ace Attorney Investigations - Miles Edgeworth","823-fix2.html","games/covers/gn/823.jpg","gn"],["Achievement Unlocked","60-fix.html","games/covers/gn/60.jpg","gn"],["Achievement Unlocked 2","61-fix.html","games/covers/gn/61.jpg","gn"],["Achievement Unlocked 3","62-fix.html","games/covers/gn/62.jpg","gn"],["Adventure Capatalist","354-fix2.html","games/covers/gn/354.jpg","gn"],["Adventure Drivers","443-fix2.html","games/covers/gn/443.jpg","gn"],["Ages of Conflict","444-fix.html","games/covers/gn/444.jpg","gn"],["Alien Hominid","304-fix.html","games/covers/gn/304.jpg","gn"],["Amaze","26-fix2.html","games/covers/gn/26.jpg","gn"],["Andy's Apple Farm","426-fix2.html","games/covers/gn/426.jpg","gn"],["Angry Birds Chrome","316-fix.html","games/covers/gn/316.jpg","gn"],["Angry Birds Showdown","147-fix2.html","games/covers/gn/147.jpg","gn"],["Animal Crossing (GAMECUBE)","828.html","games/covers/gn/828.jpg","gn"],["Antonblast","711-fix.html","games/covers/gn/711.jpg","gn"],["Ape Escape","899.html","games/covers/gn/899.jpg","gn"],["Apes vs Helium","783-fix.html","games/covers/gn/783.jpg","gn"],["Apollo Justice - Ace Attorney","821-fix2.html","games/covers/gn/821.jpg","gn"],["Aquapark.io","448-fix2.html","games/covers/gn/448.jpg","gn"],["Archery World Tour","148-fix2.html","games/covers/gn/148.jpg","gn"],["Arthur's Nightmare","645-fix2.html","games/covers/gn/645.jpg","gn"],["Attack Hole","13-fix2.html","games/covers/gn/13.jpg","gn"],["Aviamasters","552-fix2.html","games/covers/gn/552.jpg","gn"],["Awesome Tanks","436-fix.html","games/covers/gn/436.jpg","gn"],["Awesome Tanks 2","438-fix.html","games/covers/gn/438.jpg","gn"],["Azahar (Emulator)","849.html","games/covers/gn/849.jpg","gn"],["Backrooms","64-fix4.html","games/covers/gn/64.jpg","gn"],["Bacon May Die","268-fix2.html","games/covers/gn/268.jpg","gn"],["Bad Ice Cream","269-fix2.html","games/covers/gn/269.jpg","gn"],["Bad Ice Cream 2","270-fix2.html","games/covers/gn/270.jpg","gn"],["Bad Ice Cream 3","271-fix2.html","games/covers/gn/271.jpg","gn"],["Bad Monday Simulator","522-fix2.html","games/covers/gn/522.jpg","gn"],["Bad Parenting 1","166-fix2.html","games/covers/gn/166.jpg","gn"],["Bad Piggies","752-fix.html","games/covers/gn/752.jpg","gn"],["Bad Time Simulator","472-fix2.html","games/covers/gn/472.jpg","gn"],["Baldi's Basics","65-fix2.html","games/covers/gn/65.jpg","gn"],["Baldi's Basics Classic Remastered","466-fix2.html","games/covers/gn/466.jpg","gn"],["Baldi's Basics Plus","467-fix2.html","games/covers/gn/467.jpg","gn"],["Baldi's Basics The Ultra Decompile","815.html","games/covers/gn/815.jpg","gn"],["Ball Blast","149-fix2.html","games/covers/gn/149.jpg","gn"],["Bank Robbery","697-fix2.html","games/covers/gn/697.jpg","gn"],["Bank Robbery 2","439-fix.html","games/covers/gn/439.jpg","gn"],["Bank Robbery 3","698-fix2.html","games/covers/gn/698.jpg","gn"],["Bart Bash","775-fix.html","games/covers/gn/775.jpg","gn"],["Bart Blast","740-fix2.html","games/covers/gn/740.jpg","gn"],["Baseball Bros","547-fix.html","games/covers/gn/547.jpg","gn"],["Basket Battle","25-fix2.html","games/covers/gn/25.jpg","gn"],["Basket Bros","285-fix2.html","games/covers/gn/285.jpg","gn"],["Basket Random","66-fix2.html","games/covers/gn/66.jpg","gn"],["Basketball Frvr","28-fix2.html","games/covers/gn/28.jpg","gn"],["Basketball Stars","272-ff.html","games/covers/gn/272.jpg","gn"],["Bazooka Boy","29-fix2.html","games/covers/gn/29.jpg","gn"],["BeatBlock","787-fix.html","games/covers/gn/787.jpg","gn"],["Bendy and the Ink Machine","215-fix2.html","games/covers/gn/215.jpg","gn"],["Bendy and the Ink Machine: ALL CHAPTERS","803-fix2.html","games/covers/gn/803.jpg","gn"],["BERGENTRUCK 201x","455-fix2.html","games/covers/gn/455.jpg","gn"],["BFDIA 5b","637-fix3.html","games/covers/gn/637.jpg","gn"],["BFDIA 5b: 5*30","638-fix2.html","","gn"],["Big ICE Tower Tiny Square","69-fix.html","games/covers/gn/69.jpg","gn"],["Big NEON Tower Tiny Square","68-fix2.html","games/covers/gn/68.jpg","gn"],["Big Tower Tiny Square","67-fix2.html","games/covers/gn/67.jpg","gn"],["Big Tower Tiny Square 2","170-fix2.html","games/covers/gn/170.jpg","gn"],["Binding of Issac: Wrath of the Lamb","350-fix.html","games/covers/gn/350.jpg","gn"],["BitGun.io","561-fix2.html","games/covers/gn/561.jpg","gn"],["BitLife","70-fix2.html","games/covers/gn/70.jpg","gn"],["BitPlanes","330-fix2.html","games/covers/gn/330.jpg","gn"],["BlackJack","312-fix.html","games/covers/gn/312.jpg","gn"],["Blade Ball","167-fix.html","games/covers/gn/167.jpg","gn"],["Block Blast","6-fix3.html","games/covers/gn/6.jpg","gn"],["BlockPost","273-fix.html","games/covers/gn/273.jpg","gn"],["Blocky Snakes","168-fix2.html","games/covers/gn/168.jpg","gn"],["BLOODMONEY!","454-fix2.html","games/covers/gn/454.jpg","gn"],["Bloons TD","71-fix2.html","games/covers/gn/71.jpg","gn"],["Bloons TD 2","72-fix.html","games/covers/gn/72.jpg","gn"],["Bloons TD 3","73-fix2.html","games/covers/gn/73.jpg","gn"],["Bloons TD 4","74-fix.html","games/covers/gn/74.jpg","gn"],["Bloons TD 5","75-fix3.html","games/covers/gn/75.jpg","gn"],["Bloxorz","169-fix.html","games/covers/gn/169.jpg","gn"],["Blumgi Rocket","353-fix2.html","games/covers/gn/353.jpg","gn"],["Bob The Robber 2","76-fix3.html","games/covers/gn/76.jpg","gn"],["Boom Slingers: Reboom","562-fix2.html","games/covers/gn/562.jpg","gn"],["Bottle Jump 3D","30-fix2.html","games/covers/gn/30.jpg","gn"],["Bouncemasters","437-fix2.html","games/covers/gn/437.jpg","gn"],["Bowmasters","0-fix2.html","games/covers/gn/0.jpg","gn"],["Boxing Random","77-fix2.html","games/covers/gn/77.jpg","gn"],["Brawl Guys.io","121-fix.html","games/covers/gn/121.jpg","gn"],["Brawl Simulator 3D","755-fix2.html","games/covers/gn/755.jpg","gn"],["Breaklock","753-fix.html","games/covers/gn/753.jpg","gn"],["Breath of the Wild NDS","726-fix2.html","games/covers/gn/726.jpg","gn"],["Bridge Race","14-fix2.html","games/covers/gn/14.jpg","gn"],["Brotato","723-fix.html","games/covers/gn/723.jpg","gn"],["Buckshot Roulette","205-fix2.html","games/covers/gn/205.jpg","gn"],["Build a Big Army","376-fix.html","games/covers/gn/376.jpg","gn"],["Build a Plane","377-fix.html","games/covers/gn/377.jpg","gn"],["Build a Queen","319-fix2.html","games/covers/gn/319.jpg","gn"],["BuildNow.gg","581-fix2.html","games/covers/gn/581.jpg","gn"],["Burrito Bison: Launcha Libre","78-fix2.html","games/covers/gn/78.jpg","gn"],["Bust a Loop","521-fix2.html","games/covers/gn/521.jpg","gn"],["Buster Jam","646-fix2.html","games/covers/gn/646.jpg","gn"],["Camouflage and Sniper","378-fix.html","games/covers/gn/378.jpg","gn"],["Candy Crush","171-fix.html","games/covers/gn/171.jpg","gn"],["Cannon Balls 3D","150-fix2.html","games/covers/gn/150.jpg","gn"],["Cannon Basketball","79-fix.html","games/covers/gn/79.jpg","gn"],["Cannon Basketball 2","80-fix.html","games/covers/gn/80.jpg","gn"],["Car Survival 3D","379-fix.html","games/covers/gn/379.jpg","gn"],["Carrom Clash","202-fix2.html","games/covers/gn/202.jpg","gn"],["CaseOh's Basics in Eating and Fast Food","758-fix2.html","games/covers/gn/758.jpg","gn"],["Castle Crashers","880.html","games/covers/gn/880.jpg","gn"],["Castlevania Aria of Sorrow","921.html","games/covers/gn/921.jpg","gn"],["Castlevania Circle of the Moon","920.html","games/covers/gn/920.jpg","gn"],["Castlevania Dawn of Sorrow","923.html","games/covers/gn/923.jpg","gn"],["Castlevania Harmony of Dissonance","922.html","games/covers/gn/922.jpg","gn"],["Cat Connection","536-fix.html","games/covers/gn/536.jpg","gn"],["Cat Gunner: Super Zombie Shoot","537-fix.html","games/covers/gn/537.jpg","gn"],["Cave Story","632-fix2.html","games/covers/gn/632.jpg","gn"],["Celeste","623-fix2.html","games/covers/gn/623.jpg","gn"],["Celeste PICO","440-fix.html","games/covers/gn/440.jpg","gn"],["Cell Machine","730-fix2.html","games/covers/gn/730.jpg","gn"],["CG FC 25","563-fix2.html","games/covers/gn/563.jpg","gn"],["Chain-Chillas","873.html","games/covers/gn/873.jpg","gn"],["Chat Bot AI (A.I GPT)","253-update2.html","games/covers/gn/253.jpg","gn"],["Cheese Chompers 3D","165-fix2.html","games/covers/gn/165.jpg","gn"],["Cheese Rolling","762-fix.html","games/covers/gn/762.jpg","gn"],["Chess Classic","151-fix2.html","games/covers/gn/151.jpg","gn"],["Chiikawa Puzzle","539-fix.html","games/covers/gn/539.jpg","gn"],["Choppy Orc","464-fix.html","games/covers/gn/464.jpg","gn"],["Christmas Massacre","734-fix.html","games/covers/gn/734.jpg","gn"],["CircloO","274-fix2.html","games/covers/gn/274.jpg","gn"],["CircloO 2","275-fix.html","games/covers/gn/275.jpg","gn"],["City Defense","380-fix.html","games/covers/gn/380.jpg","gn"],["City Smash","449-fix2.html","games/covers/gn/449.jpg","gn"],["Clash Of Vikings","545-fix.html","games/covers/gn/545.jpg","gn"],["Class of '09","259-fix2.html","games/covers/gn/259.jpg","gn"],["Clothing Shop 3D","381-fix2.html","games/covers/gn/381.jpg","gn"],["Clover Pit","716-fix3.html","games/covers/gn/716.jpg","gn"],["Cluster Rush","81-fix.html","games/covers/gn/81.jpg","gn"],["ClusterTruck","848.html","games/covers/gn/848.jpg","gn"],["Color Match","31-fix2.html","games/covers/gn/31.jpg","gn"],["Color Water Sort 3D","15-fix2.html","games/covers/gn/15.jpg","gn"],["Command & Conquer","773-fix.html","games/covers/gn/773.jpg","gn"],["Cookie Clicker","82-a.html","games/covers/gn/82.jpg","gn"],["Cooking Mama","681-fix2.html","games/covers/gn/681.jpg","gn"],["Cooking Mama 2","682-fix2.html","games/covers/gn/682.jpg","gn"],["Cooking Mama 3","683-fix2.html","games/covers/gn/683.jpg","gn"],["Cool Cars Run 3D","382-fix.html","games/covers/gn/382.jpg","gn"],["Coreball","83-fix2.html","games/covers/gn/83.jpg","gn"],["Count Masters: Stickman Games","564-fix2.html","games/covers/gn/564.jpg","gn"],["Crazy Cars","331-fix.html","games/covers/gn/331.jpg","gn"],["Crazy Cattle 3D","164-fix3.html","games/covers/gn/164.jpg","gn"],["Crazy Chicken 3D","255-fix2.html","games/covers/gn/255.jpg","gn"],["Crazy Kitty 3D","256-fix.html","games/covers/gn/256.jpg","gn"],["Crossy Road","24-fix2.html","games/covers/gn/24.jpg","gn"],["Cruelty Squad","825.html","games/covers/gn/825.jpg","gn"],["Crush Cars 3D","383-fix.html","games/covers/gn/383.jpg","gn"],["Cubefield","84-fix.html","games/covers/gn/84.jpg","gn"],["Cuphead","465-fix2.html","games/covers/gn/465.jpg","gn"],["Cut the Rope","85-fix2.html","games/covers/gn/85.jpg","gn"],["Cut the Rope","212-fix2.html","games/covers/gn/212.jpg","gn"],["Cut the Rope: Holiday Gift","214-fix2.html","games/covers/gn/214.jpg","gn"],["Cut the Rope: Time Travel","213-fix2.html","games/covers/gn/213.jpg","gn"],["Dadish","357-fix.html","games/covers/gn/357.jpg","gn"],["Dadish 2","355-fix.html","games/covers/gn/355.jpg","gn"],["Dadish 3","356-fix.html","games/covers/gn/356.jpg","gn"],["Dadish 3D","358-fix.html","games/covers/gn/358.jpg","gn"],["Daily Dadish","359-fix.html","games/covers/gn/359.jpg","gn"],["Dalgona Candy Honeycomb Cookie","565-fix2.html","games/covers/gn/565.jpg","gn"],["Dan The Man","520-fix4.html","games/covers/gn/520.jpg","gn"],["DEAD PLATE","462-fix2.html","games/covers/gn/462.jpg","gn"],["Death Run 3D","211-fix3.html","games/covers/gn/211.jpg","gn"],["Deltatraveler","560-fix2.html","games/covers/gn/560.jpg","gn"],["Destiny Run 3D","384-fix.html","games/covers/gn/384.jpg","gn"],["Destroy The Car 3D","385-fix2.html","games/covers/gn/385.jpg","gn"],["Diamond Seeker","386-fix.html","games/covers/gn/386.jpg","gn"],["Dice a Million","759-fix.html","games/covers/gn/759.jpg","gn"],["Dig Deep","32-fix2.html","games/covers/gn/32.jpg","gn"],["Dimension Incident","727-fix.html","games/covers/gn/727.jpg","gn"],["Doge Miner","511-fix.html","games/covers/gn/511.jpg","gn"],["DON'T YOU LECTURE ME","352-fix.html","games/covers/gn/352.jpg","gn"],["Doodle Jump","470-fix.html","games/covers/gn/470.jpg","gn"],["DOOM","203-fix2.html","games/covers/gn/203.jpg","gn"],["Doom 2","602-fix.html","games/covers/gn/602.jpg","gn"],["Doom 3","626-fix2.html","games/covers/gn/626.jpg","gn"],["Dragon vs Bricks","210-fix2.html","games/covers/gn/210.jpg","gn"],["Draw Climber","86-fix3.html","games/covers/gn/86.jpg","gn"],["Draw Joust","387-fix2.html","games/covers/gn/387.jpg","gn"],["Draw the Hill","209-fix3.html","games/covers/gn/209.jpg","gn"],["Draw the Line","152-fix2.html","games/covers/gn/152.jpg","gn"],["Dreadhead Parkour","310-fix.html","games/covers/gn/310.jpg","gn"],["Drift Boss","276-fix2.html","games/covers/gn/276.jpg","gn"],["Drift Hunters","173-fix2.html","games/covers/gn/173.jpg","gn"],["Driven Wild","43-fix2.html","games/covers/gn/43.jpg","gn"],["Duck Life","234-fix2.html","games/covers/gn/234.jpg","gn"],["Duck Life 2","235-fix2.html","games/covers/gn/235.jpg","gn"],["Duck Life 3","236-fix2.html","games/covers/gn/236.jpg","gn"],["Duck Life 4","237-fix2.html","games/covers/gn/237.jpg","gn"],["Duck Life 5","238-fix.html","games/covers/gn/238.jpg","gn"],["Duck Life 8","695-fix.html","games/covers/gn/695.jpg","gn"],["Dumb Ways to Die","738-fix3.html","games/covers/gn/738.jpg","gn"],["Earthbound","898.html","games/covers/gn/898.jpg","gn"],["Elastic Man","197-fix.html","games/covers/gn/197.jpg","gn"],["Emulator.JS","87-fix2.html","games/covers/gn/87.jpg","gn"],["Endacopia","860.html","games/covers/gn/860.jpg","gn"],["Endoparasitic","286-fix.html","games/covers/gn/286.jpg","gn"],["Endoparasitic 2","724-fix.html","games/covers/gn/724.jpg","gn"],["Endroll","631-fix2.html","games/covers/gn/631.jpg","gn"],["Escape Road","264-fix.html","games/covers/gn/264.jpg","gn"],["Escape Road 2","265-fix4.html","games/covers/gn/265.jpg","gn"],["Escape Road 3","792-fix2.html","games/covers/gn/792.jpg","gn"],["Escape Road City 2","744-fix2.html","games/covers/gn/744.jpg","gn"],["Evil Glitch","277-fix2.html","games/covers/gn/277.jpg","gn"],["Evolving Bombs 3D","388-fix2.html","games/covers/gn/388.jpg","gn"],["EvoWars.io","360-fix.html","games/covers/gn/360.jpg","gn"],["Exit Path","925.html","games/covers/gn/925.jpg","gn"],["F-Zero X","892.html","games/covers/gn/892.jpg","gn"],["Fallout","585-fix.html","games/covers/gn/585.jpg","gn"],["Famidash","735-fix2.html","games/covers/gn/735.jpg","gn"],["Famidash B-Sides","910.html","games/covers/gn/910.jpg","gn"],["Famidash C-Sides","911.html","games/covers/gn/911.jpg","gn"],["Famidash D-Sides","915.html","","gn"],["Fancy Pants Adventure","333-fix2.html","games/covers/gn/333.jpg","gn"],["Fancy Pants Adventure 2","334-fix.html","games/covers/gn/334.jpg","gn"],["Fancy Pants Adventure 3","335-fix.html","games/covers/gn/335.jpg","gn"],["Fancy Pants Adventure 4 Part 1","336-fix2.html","games/covers/gn/336.jpg","gn"],["Fancy Pants Adventure 4 Part 2","337-fix.html","games/covers/gn/337.jpg","gn"],["Fashion Battle","127-fix2.html","games/covers/gn/127.jpg","gn"],["Fear & Hunger","706-fix2.html","games/covers/gn/706.jpg","gn"],["Fear & Hunger 2: Termina","794-fix2.html","games/covers/gn/794.jpg","gn"],["Fear Assessment","728-fix.html","games/covers/gn/728.jpg","gn"],["Fears to Fathom: Home Alone","460-fix2.html","games/covers/gn/460.jpg","gn"],["Feed and Grow Fish","881.html","games/covers/gn/881.jpg","gn"],["FIFA 10","686-fix2.html","games/covers/gn/686.jpg","gn"],["FIFA 11","685-fix2.html","games/covers/gn/685.jpg","gn"],["Fih","797-fix.html","games/covers/gn/797.jpg","gn"],["Final Earth 2","512-fix.html","games/covers/gn/512.jpg","gn"],["Final Fantasy VII","654-fix3.html","games/covers/gn/654.jpg","gn"],["Find the Alien","323-fix2.html","games/covers/gn/323.jpg","gn"],["Fire and Frost Master","389-fix2.html","games/covers/gn/389.jpg","gn"],["Fireboy and Watergirl 2","88-fix.html","games/covers/gn/88.jpg","gn"],["Fireboy and Watergirl 3","89-fix.html","games/covers/gn/89.jpg","gn"],["FISH","761-fix.html","games/covers/gn/761.jpg","gn"],["Fitness Empire","390-fix2.html","games/covers/gn/390.jpg","gn"],["Five Night's at Shrek's Hotel","764-fix.html","games/covers/gn/764.jpg","gn"],["Five Nights at Candy's","503-fix.html","games/covers/gn/503.jpg","gn"],["Five Nights at Candy's 2","504-fix.html","games/covers/gn/504.jpg","gn"],["Five Nights at Epstein's","710-fix2.html","games/covers/gn/710.jpg","gn"],["Five Nights at Freddy's","38-fix2.html","games/covers/gn/38.jpg","gn"],["Five Nights at Freddy's 2","39-fix2.html","games/covers/gn/39.jpg","gn"],["Five Nights at Freddy's 3","40-fix2.html","games/covers/gn/40.jpg","gn"],["Five Nights at Freddy's 4","41-fix2.html","games/covers/gn/41.jpg","gn"],["Five Nights at Freddy's 4: Halloween","428-fix2.html","games/covers/gn/428.jpg","gn"],["Five Nights at Freddy's: Into The Pit","869.html","games/covers/gn/869.jpg","gn"],["Five Nights at Freddy's: Pizza Simulator","191-fix2.html","games/covers/gn/191.jpg","gn"],["Five Nights at Freddy's: Sister Location","185-fix2.html","games/covers/gn/185.jpg","gn"],["Five Nights at Freddy's: Ultimate Custom Night","192-fix2.html","games/covers/gn/192.jpg","gn"],["Five Nights at Freddy's: World","190-fix2.html","games/covers/gn/190.jpg","gn"],["Five Nights at Freddy's: World Refreshed","704-fix2.html","games/covers/gn/704.jpg","gn"],["Five Nights at Frickbear's 3","813-f3.html","games/covers/gn/813.jpg","gn"],["Five Nights at Last Breath","750-fix2.html","games/covers/gn/750.jpg","gn"],["Five Nights at Winston's","204-fix2.html","games/covers/gn/204.jpg","gn"],["Flappy Bird","129-fix.html","games/covers/gn/129.jpg","gn"],["Flappy Dunk","153-fix2.html","games/covers/gn/153.jpg","gn"],["Flick Goal","391-fix.html","games/covers/gn/391.jpg","gn"],["Flip Master","392-fix.html","games/covers/gn/392.jpg","gn"],["Flying Gorilla 3D","763-fix.html","games/covers/gn/763.jpg","gn"],["FNF vs Bob v2.0 (Bob’s Onslaught)","618-fix.html","games/covers/gn/618.jpg","gn"],["FNF vs Pibby Corrupted","700-fix.html","games/covers/gn/700.jpg","gn"],["FNF Vs. Hypno's Lullaby v2","600-fix.html","games/covers/gn/600.jpg","gn"],["FNF Vs. Sonic.EXE 3.0/4.0","601-fix.html","games/covers/gn/601.jpg","gn"],["Football Bros","548-fix.html","games/covers/gn/548.jpg","gn"],["Fork n Sausage","154-fix2.html","games/covers/gn/154.jpg","gn"],["Fortzone Battle Royale","120-fix2.html","games/covers/gn/120.jpg","gn"],["Friday Night Funkin","8-fix2.html","games/covers/gn/8.jpg","gn"],["Friday Night Funkin vs Carol V2","610-fix.html","games/covers/gn/610.jpg","gn"],["Friday Night Funkin VS Impostor v4","608-fix.html","games/covers/gn/608.jpg","gn"],["Friday Night Funkin vs Nonsense","644-fix.html","games/covers/gn/644.jpg","gn"],["Friday Night Funkin vs Shaggy","559-fix.html","games/covers/gn/559.jpg","gn"],["Friday Night Funkin vs Shucks v2","836.html","games/covers/gn/836.jpg","gn"],["Friday Night Funkin vs Sunday Remastered HD","609-fix2.html","games/covers/gn/609.jpg","gn"],["Friday Night Funkin vs Tabi","714-fix.html","games/covers/gn/714.jpg","gn"],["Friday Night Funkin vs Undertale","657-fix.html","games/covers/gn/657.jpg","gn"],["Friday Night Funkin vs Zardy","715-fix.html","games/covers/gn/715.jpg","gn"],["Friday Night Funkin Vs. Cyber Sensation","558-fix.html","games/covers/gn/558.jpg","gn"],["Friday Night Funkin Vs. Dave and Bambi v3","615.html-a","games/covers/gn/615.jpg","gn"],["Friday Night Funkin VS. KAPI","555-fix.html","games/covers/gn/555.jpg","gn"],["Friday Night Funkin VS. Sky","556-fix.html","games/covers/gn/556.jpg","gn"],["Friday Night Funkin' D-Sides","636-fix.html","games/covers/gn/636.jpg","gn"],["Friday Night Funkin' Drop and Roll, but Playable","613-fix.html","games/covers/gn/613.jpg","gn"],["Friday Night Funkin' Sunday Night Suicide: Rookies Edition","642-fix.html","games/covers/gn/642.jpg","gn"],["Friday Night Funkin' vs Hypno Lullaby","583-fix.html","games/covers/gn/583.jpg","gn"],["Friday Night Funkin' VS Impostor B-Sides","639-fix.html","games/covers/gn/639.jpg","gn"],["Friday Night Funkin': 17 Bucks: Floor 1","498-fix.html","games/covers/gn/498.jpg","gn"],["Friday Night Funkin': AKAGE","690-fix.html","games/covers/gn/690.jpg","gn"],["Friday Night Funkin': B-Sides","475-fix.html","games/covers/gn/475.jpg","gn"],["Friday Night Funkin': Chaos Nightmare - Sonic Vs. Fleetway","634-fix.html","games/covers/gn/634.jpg","gn"],["Friday Night Funkin': Creepypasta JP","484-fix.html","games/covers/gn/484.jpg","gn"],["Friday Night Funkin': Darkness Takeover","525-fix.html","games/covers/gn/525.jpg","gn"],["Friday Night Funkin': FIRE IN THE HOLE: Lobotomy Dash Funkin'","499-fix.html","games/covers/gn/499.jpg","gn"],["Friday Night Funkin': Gumballs","621-fix.html","games/covers/gn/621.jpg","gn"],["Friday Night Funkin': Heartbreak Havoc [Vs. Sky: REDUX]","691-fix.html","games/covers/gn/691.jpg","gn"],["Friday Night Funkin': Hit Single Real","483-fix.html","games/covers/gn/483.jpg","gn"],["Friday Night Funkin': Indie Cross","489-fix.html","games/covers/gn/489.jpg","gn"],["Friday Night Funkin': Jeffy's Endless Aethos","496-fix.html","games/covers/gn/496.jpg","gn"],["Friday Night Funkin': Mario's Madness","582-fix.html","games/covers/gn/582.jpg","gn"],["Friday Night Funkin': Mistful Crimson Morning Reboot","488-fix.html","games/covers/gn/488.jpg","gn"],["Friday Night Funkin': Neo","478-fix.html","games/covers/gn/478.jpg","gn"],["Friday Night Funkin': Pibby: Apocalypse","541-fix.html","games/covers/gn/541.jpg","gn"],["Friday Night Funkin': Rev-Mixed","619-fix.html","games/covers/gn/619.jpg","gn"],["Friday Night Funkin': Sarvente's Mid-Fight Masses","480-fix.html","games/covers/gn/480.jpg","gn"],["Friday Night Funkin': Sonic Legacy","486-fix.html","games/covers/gn/486.jpg","gn"],["Friday Night Funkin': TWIDDLEFINGER","500-fix.html","games/covers/gn/500.jpg","gn"],["Friday Night Funkin': V.S. Whitty","474-fix.html","games/covers/gn/474.jpg","gn"],["Friday Night Funkin': vs. BOPCITY","497-fix.html","games/covers/gn/497.jpg","gn"],["Friday Night Funkin': vs. Garcello","485-fix.html","games/covers/gn/485.jpg","gn"],["Friday Night Funkin': Vs. Hatsune Miku","477-fix.html","games/covers/gn/477.jpg","gn"],["Friday Night Funkin': VS. Henry Stickmin V4","862.html","games/covers/gn/862.jpg","gn"],["Friday Night Funkin': Vs. Hex","476-fix.html","games/covers/gn/476.jpg","gn"],["Friday Night Funkin': VS. Impostor: Alternated","633-fix.html","games/covers/gn/633.jpg","gn"],["Friday Night Funkin': VS. Mario Ultra Rebooted","861.html","games/covers/gn/861.jpg","gn"],["Friday Night Funkin': vs. QT","487-fix.html","games/covers/gn/487.jpg","gn"],["Friday Night Funkin': VS. Seek's Cool Deltarune","864-fix.html","games/covers/gn/864.jpg","gn"],["Friday Night Funkin': VS. Super Mario Bros. Funk Mix DX","863.html","games/covers/gn/863.jpg","gn"],["Friday Night Funkin': vs. Tricky","481-fix.html","games/covers/gn/481.jpg","gn"],["Friday Night Funkin’ Soft","509-fix.html","games/covers/gn/509.jpg","gn"],["Friday Night Funkin’ Wednesday's Infidelity","616-fix.html","games/covers/gn/616.jpg","gn"],["Fruit Ninja","261-fix.html","games/covers/gn/261.jpg","gn"],["Fundamental Paper Novel","746-fix.html","games/covers/gn/746.jpg","gn"],["Fused 240","722-fix2.html","games/covers/gn/722.jpg","gn"],["Gabriel's Awesome Schoolhouse (GASH)","784-fix.html","games/covers/gn/784.jpg","gn"],["Gamble With Friends","871.html","games/covers/gn/871.jpg","gn"],["game inside a game inside a game inside a game inside a game inside a game","729-fix.html","games/covers/gn/729.jpg","gn"],["Gang Beasts","867.html","games/covers/gn/867.jpg","gn"],["Garten of Banban 1","878-f.html","games/covers/gn/878.jpg","gn"],["Generic Fighter Maybe","519-fix2.html","games/covers/gn/519.jpg","gn"],["Geometry Dash Lite (REMAKE)","27-fix2.html","games/covers/gn/27.jpg","gn"],["Get Yoked","625-fix.html","games/covers/gn/625.jpg","gn"],["Getaway Shootout","338-fix2.html","games/covers/gn/338.jpg","gn"],["Getting Over It with Bennett Foddy","557-fix2.html","games/covers/gn/557.jpg","gn"],["Giant Wanted","393-fix.html","games/covers/gn/393.jpg","gn"],["Gladihoppers","4-fix3.html","games/covers/gn/4.jpg","gn"],["Gobble","37-fix3.html","games/covers/gn/37.jpg","gn"],["Goblin Goopmaxxing","655-fix.html","games/covers/gn/655.jpg","gn"],["God's Flesh","434-fix.html","games/covers/gn/434.jpg","gn"],["Godzilla Daikaiju Battle Royale","641-fix.html","games/covers/gn/641.jpg","gn"],["Going Balls","662-fix2.html","games/covers/gn/662.jpg","gn"],["Google Baseball","257-fix2.html","games/covers/gn/257.jpg","gn"],["Google Feud","361-fix.html","games/covers/gn/361.jpg","gn"],["Gorilla Tag","668-fix3.html","games/covers/gn/668.jpg","gn"],["Grand Theft Auto 3","851.html","games/covers/gn/851.jpg","gn"],["Granny","90-fix3.html","games/covers/gn/90.jpg","gn"],["Granny 2","125-fix2.html","games/covers/gn/125.jpg","gn"],["Granny 3","852.html","games/covers/gn/852.jpg","gn"],["groon groon, babey!","495-fix.html","games/covers/gn/495.jpg","gn"],["Growden.io","603-fix2.html","games/covers/gn/603.jpg","gn"],["Guess Their Answer","155-fix2.html","games/covers/gn/155.jpg","gn"],["Gun Clone","394-fix.html","games/covers/gn/394.jpg","gn"],["Gun Runner","395-fix2.html","games/covers/gn/395.jpg","gn"],["Gunspin","91-fix2.html","games/covers/gn/91.jpg","gn"],["Half Life","262-fix.html","games/covers/gn/262.jpg","gn"],["Half Life: Opposing Force","693-fix.html","games/covers/gn/693.jpg","gn"],["Hammer 2: Reloaded","844-f.html","games/covers/gn/844.jpg","gn"],["Happy Sheepies","351-fix.html","games/covers/gn/351.jpg","gn"],["Happy Wheels","624-fix.html","games/covers/gn/624.jpg","gn"],["Harvest.io","156-fix2.html","games/covers/gn/156.jpg","gn"],["Helltaker","790-fix.html","games/covers/gn/790.jpg","gn"],["Hide N Seek","16-fix2.html","games/covers/gn/16.jpg","gn"],["High Heels","422-fix2.html","games/covers/gn/422.jpg","gn"],["Highway Racer","567-fix2.html","games/covers/gn/567.jpg","gn"],["Highway Racer 2","92-fix.html","games/covers/gn/92.jpg","gn"],["Highway Racer 2 REMASTERED","568-fix2.html","games/covers/gn/568.jpg","gn"],["Hill Climb Racing Lite","157-fix2.html","games/covers/gn/157.jpg","gn"],["Hobo 1","673-fix.html","games/covers/gn/673.jpg","gn"],["Hobo 2","674-fix.html","games/covers/gn/674.jpg","gn"],["Hobo 3","675-fix.html","games/covers/gn/675.jpg","gn"],["Hobo 4","676-fix.html","games/covers/gn/676.jpg","gn"],["Hobo 5","677-fix.html","games/covers/gn/677.jpg","gn"],["Hobo 6","678-fix.html","games/covers/gn/678.jpg","gn"],["Hobo 7","679-fix.html","games/covers/gn/679.jpg","gn"],["Hollow Knight","468-fix2.html","games/covers/gn/468.jpg","gn"],["Hollow Knight: Silksong","771-fix2.html","games/covers/gn/771.jpg","gn"],["Hotline Miami","217-fix2.html","games/covers/gn/217.jpg","gn"],["House of Hazards","339-fix2.html","games/covers/gn/339.jpg","gn"],["Hula Hoop Race","569-fix2.html","games/covers/gn/569.jpg","gn"],["Human Expenditure Program","482-fix2.html","games/covers/gn/482.jpg","gn"],["Hungry Lamu","798-fix2.html","games/covers/gn/798.jpg","gn"],["Hungry Lamu 2","799-fix3.html","games/covers/gn/799.jpg","gn"],["Hypper Sandbox","551-fix.html","games/covers/gn/551.jpg","gn"],["I Have No Mouth, and I Must Scream","779-fix.html","games/covers/gn/779.jpg","gn"],["I Wanna Be The Guy","834.html","games/covers/gn/834.jpg","gn"],["I woke up next to you again.","491-fix.html","games/covers/gn/491.jpg","gn"],["Ice Dodo","5-fix2.html","games/covers/gn/5.jpg","gn"],["Idle Breakout","362-fix.html","games/covers/gn/362.jpg","gn"],["Idle Dice","294-fix.html","games/covers/gn/294.jpg","gn"],["Idle Lumber Inc","363-fix.html","games/covers/gn/363.jpg","gn"],["Idle Mining Empire","364-fix.html","games/covers/gn/364.jpg","gn"],["In Stars and Time","667-fix2.html","games/covers/gn/667.jpg","gn"],["Infinimoes","442-fix.html","games/covers/gn/442.jpg","gn"],["Inscryption","857.html","games/covers/gn/857.jpg","gn"],["Into Space 2","837-fix2.html","games/covers/gn/837.jpg","gn"],["Iron Lung","705-fix2.html","games/covers/gn/705.jpg","gn"],["Iron Snout","918.html","games/covers/gn/918.jpg","gn"],["JavascriptPS1","702-fix.html","games/covers/gn/702.jpg","gn"],["Jeffrey Epstein Basics In Education And Kidnapping","751-fix.html","games/covers/gn/751.jpg","gn"],["Jelly Drift","543-fix2.html","games/covers/gn/543.jpg","gn"],["Jelly Mario","315-fix.html","games/covers/gn/315.jpg","gn"],["Jelly Restaurant","570-fix2.html","games/covers/gn/570.jpg","gn"],["Jetpack Joyride","7-fix3.html","games/covers/gn/7.jpg","gn"],["Johnny Trigger","93-fix2.html","games/covers/gn/93.jpg","gn"],["JoJo's Bizarre Adventure: Heritage for the Future","859-f.html","games/covers/gn/859.jpg","gn"],["Journey Downhill","94-fix2.html","games/covers/gn/94.jpg","gn"],["Jumbo Mario","712-fix2.html","games/covers/gn/712.jpg","gn"],["Just Shapes & Beats","826-f.html","games/covers/gn/826.jpg","gn"],["JustFall.lol","365-fix.html","games/covers/gn/365.jpg","gn"],["Kaji Run","396-fix2.html","games/covers/gn/396.jpg","gn"],["Karlson","542-fix2.html","games/covers/gn/542.jpg","gn"],["Kindergarten","445-fix2.html","games/covers/gn/445.jpg","gn"],["Kindergarten 2","446-fix2.html","games/covers/gn/446.jpg","gn"],["Kindergarten 3","501-fix.html","games/covers/gn/501.jpg","gn"],["Kirby Squeak Squad","684-fix3.html","games/covers/gn/684.jpg","gn"],["Kirby Super Star Ultra","680-fix3.html","games/covers/gn/680.jpg","gn"],["Kirby ~ Soft & Wet","692-fix.html","games/covers/gn/692.jpg","gn"],["Kitchen Bazar","325-fix2.html","games/covers/gn/325.jpg","gn"],["Kitty Toy","441-fix.html","games/covers/gn/441.jpg","gn"],["La Madriguera (Lazy Bear Game)","843.html","games/covers/gn/843.jpg","gn"],["Lacey's Flash Games","463-fix2.html","games/covers/gn/463.jpg","gn"],["Layers Roll","571-fix2.html","games/covers/gn/571.jpg","gn"],["Lazy Jumper","572-fix2.html","games/covers/gn/572.jpg","gn"],["Learn to Fly","340-fix.html","games/covers/gn/340.jpg","gn"],["Learn to Fly 2","341-fix2.html","games/covers/gn/341.jpg","gn"],["Learn to Fly 3","342-fix.html","games/covers/gn/342.jpg","gn"],["Learn to Fly Idle","343-fix.html","games/covers/gn/343.jpg","gn"],["Lethal Ape","793-fix.html","games/covers/gn/793.jpg","gn"],["Lethal Company","865.html","games/covers/gn/865.jpg","gn"],["Line Rider","95-fix.html","games/covers/gn/95.jpg","gn"],["Little Runmo","302-fix.html","games/covers/gn/302.jpg","gn"],["Lobotomy Corporation","850.html","games/covers/gn/850.jpg","gn"],["Look Outside","649-fix.html","games/covers/gn/649.jpg","gn"],["Love Letters","538-fix.html","games/covers/gn/538.jpg","gn"],["Madalin Stunt Cars 2","278-fix.html","games/covers/gn/278.jpg","gn"],["Madalin Stunt Cars 3","279-fix.html","games/covers/gn/279.jpg","gn"],["Madness Combat: Project Nexus (classic)","471-fix.html","games/covers/gn/471.jpg","gn"],["Magic Tiles 3","17-fix2.html","games/covers/gn/17.jpg","gn"],["Make a SuperBoat","397-fix.html","games/covers/gn/397.jpg","gn"],["Makeover Run","398-fix.html","games/covers/gn/398.jpg","gn"],["Man Runner 2048","573-fix2.html","games/covers/gn/573.jpg","gn"],["Mario B3313","886.html","games/covers/gn/886.jpg","gn"],["Mario Kart 64","919.html","games/covers/gn/919.jpg","gn"],["Mario Kart DS CTGP Nitro","894.html","games/covers/gn/894.jpg","gn"],["Marvel vs Capcom Clash of Super Heroes","902.html","games/covers/gn/902.jpg","gn"],["Match Triple 3D","665-fix2.html","games/covers/gn/665.jpg","gn"],["Maze Speedrun","324-fix2.html","games/covers/gn/324.jpg","gn"],["Meatboy","689-fix.html","games/covers/gn/689.jpg","gn"],["Mega Car Jumps","399-fix.html","games/covers/gn/399.jpg","gn"],["Melon Playground","172-fix2.html","games/covers/gn/172.jpg","gn"],["Merge Harvest","366-fix.html","games/covers/gn/366.jpg","gn"],["Metal Gear Solid","599-fix3.html","games/covers/gn/599.jpg","gn"],["Metroid","914.html","games/covers/gn/914.jpg","gn"],["Midnight Shift","658-fix.html","games/covers/gn/658.jpg","gn"],["Mindwave","648-fix2.html","games/covers/gn/648.jpg","gn"],["Minecraft 1.12.2","182-f.html","games/covers/gn/182.jpg","gn"],["Minecraft 1.21.4","183.html","games/covers/gn/183.jpg","gn"],["Minecraft 1.5.2","297-f.html","games/covers/gn/297.jpg","gn"],["Minecraft 1.8.8","181-fix.html","games/covers/gn/181.jpg","gn"],["Minecraft Alpha 1.2.6","298-fix.html","games/covers/gn/298.jpg","gn"],["Minecraft Beta 1.3","299-fix.html","games/covers/gn/299.jpg","gn"],["Minecraft Beta 1.7.3","300-fix.html","games/covers/gn/300.jpg","gn"],["Minecraft Indev","301-fix.html","games/covers/gn/301.jpg","gn"],["Minecraft Pocket Edition","754-fix2.html","games/covers/gn/754.jpg","gn"],["Minecraft: Story Mode","882.html","games/covers/gn/882.jpg","gn"],["Minesweeper Mania","313-fix.html","games/covers/gn/313.jpg","gn"],["Minesweeper Plus","604-fix2.html","games/covers/gn/604.jpg","gn"],["MiSide","814.html","games/covers/gn/814.jpg","gn"],["Mob Control HTML5","22-fix2.html","games/covers/gn/22.jpg","gn"],["Monster Box 3D","401-fix.html","games/covers/gn/401.jpg","gn"],["Monster Tracks","36-fix3.html","games/covers/gn/36.jpg","gn"],["Moto X3M","96-fix.html","games/covers/gn/96.jpg","gn"],["Moto X3M 2","97-fix2.html","games/covers/gn/97.jpg","gn"],["Moto X3M 3","98-fix2.html","games/covers/gn/98.jpg","gn"],["Moto X3M Pool Party","124-fix.html","games/covers/gn/124.jpg","gn"],["Moto X3M Spooky","99-fix.html","games/covers/gn/99.jpg","gn"],["Moto X3M Winter","100-fix2.html","games/covers/gn/100.jpg","gn"],["Mountain Bike Racer","774-fix2.html","games/covers/gn/774.jpg","gn"],["Mutilate a Doll 2","640-fix.html","games/covers/gn/640.jpg","gn"],["My Talking Baby Hippo","840-fix2.html","games/covers/gn/840.jpg","gn"],["myTeardrop","540-fix.html","games/covers/gn/540.jpg","gn"],["n-gon","180-fix2.html","games/covers/gn/180.jpg","gn"],["Nazi Zombies: Portable","308-fix.html","games/covers/gn/308.jpg","gn"],["NBA Jam Tournament Edition","900.html","games/covers/gn/900.jpg","gn"],["Need For Speed: Carbon","810-fix2.html","games/covers/gn/810.jpg","gn"],["Need For Speed: Most Wanted","811-f.html","games/covers/gn/811.jpg","gn"],["Need For Speed: Underground 2","812-f.html","games/covers/gn/812.jpg","gn"],["Needy Streamer Overload","708-fix2.html","games/covers/gn/708.jpg","gn"],["Newgrounds Rumble","587-fix2.html","games/covers/gn/587.jpg","gn"],["Nijika's Ahoge","447-fix2.html","games/covers/gn/447.jpg","gn"],["Ninja vs EvilCorp","101-fix.html","games/covers/gn/101.jpg","gn"],["Nubby's Number Factory","517-fix2.html","games/covers/gn/517.jpg","gn"],["Off","629-fix.html","games/covers/gn/629.jpg","gn"],["Office Fight","402-fix2.html","games/covers/gn/402.jpg","gn"],["Offroad Mountain Bike","116-fix.html","games/covers/gn/116.jpg","gn"],["Om Nom Run","328-fix2.html","games/covers/gn/328.jpg","gn"],["OMORI","427-fix2.html","games/covers/gn/427.jpg","gn"],["One Shot: World Machine edition","846.html","games/covers/gn/846.jpg","gn"],["Oneshot (LEGACY)","622-fix.html","games/covers/gn/622.jpg","gn"],["Orange Roulette","659-fix.html","games/covers/gn/659.jpg","gn"],["Oshi Oshi Punch!","516-fix2.html","games/covers/gn/516.jpg","gn"],["osu!","130-fix2.html","games/covers/gn/130.jpg","gn"],["Outhold","777-fix2.html","games/covers/gn/777.jpg","gn"],["Overburden","760-fix2.html","games/covers/gn/760.jpg","gn"],["OvO","1-fix2.html","games/covers/gn/1.jpg","gn"],["OvO 2","2-fix3.html","games/covers/gn/2.jpg","gn"],["OvO 3 Dimensions","3-fix3.html","games/covers/gn/3.jpg","gn"],["Pac Man World","592-fix3.html","games/covers/gn/592.jpg","gn"],["Pac Man World 2","593-fix2.html","games/covers/gn/593.jpg","gn"],["Pac-Man Superfast","158-fix2.html","games/covers/gn/158.jpg","gn"],["PacMan (Horror)","515-fix2.html","games/covers/gn/515.jpg","gn"],["Papa's Bakeria","218-fix.html","games/covers/gn/218.jpg","gn"],["Papa's Burgeria","219-fix2.html","games/covers/gn/219.jpg","gn"],["Papa's Cheeseria","220-fix2.html","games/covers/gn/220.jpg","gn"],["Papa's Cupcakeria","221-fix2.html","games/covers/gn/221.jpg","gn"],["Papa's Donuteria","222-fix.html","games/covers/gn/222.jpg","gn"],["Papa's Freezeria","223-fix.html","games/covers/gn/223.jpg","gn"],["Papa's Hot Doggeria","224-fix2.html","games/covers/gn/224.jpg","gn"],["Papa's Pancakeria","225-fix2.html","games/covers/gn/225.jpg","gn"],["Papa's Pastaria","226-fix2.html","games/covers/gn/226.jpg","gn"],["Papa's Pizeria","227-fix.html","games/covers/gn/227.jpg","gn"],["Papa's Scooperia","228-fix2.html","games/covers/gn/228.jpg","gn"],["Papa's Sushiria","229-fix2.html","games/covers/gn/229.jpg","gn"],["Papa's Taco Mia","230-fix2.html","games/covers/gn/230.jpg","gn"],["Papa's Wingeria","231-fix2.html","games/covers/gn/231.jpg","gn"],["Paper.io 2","102-fix.html","games/covers/gn/102.jpg","gn"],["Papers, Please","187-fix.html","games/covers/gn/187.jpg","gn"],["Papery Planes","280-fix.html","games/covers/gn/280.jpg","gn"],["Parappa The Rapper","524-fix2.html","games/covers/gn/524.jpg","gn"],["Parking Fury 3D","367-fix2.html","games/covers/gn/367.jpg","gn"],["Parking Rush","159-fix2.html","games/covers/gn/159.jpg","gn"],["PEAK","847.html","games/covers/gn/847.jpg","gn"],["Peaks of Yore","717-fix3.html","games/covers/gn/717.jpg","gn"],["Peggle","688-fix.html","games/covers/gn/688.jpg","gn"],["People Playground","194-fix2.html","","gn"],["Pet The Cat","877.html","games/covers/gn/877.jpg","gn"],["Phoenix Wright - Ace Attorney","820-fix2.html","games/covers/gn/820.jpg","gn"],["Phoenix Wright - Ace Attorney - Justice for All","822-fix.html","games/covers/gn/822.jpg","gn"],["Phoenix Wright - Ace Attorney - Trials and Tribulations","824-fix.html","games/covers/gn/824.jpg","gn"],["Pico's School (1999)","687-fix.html","games/covers/gn/687.jpg","gn"],["PikuNiku","856.html","games/covers/gn/856.jpg","gn"],["Pixel Gun Survival","281-fix.html","games/covers/gn/281.jpg","gn"],["Pizza Tower","267-fix2.html","games/covers/gn/267.jpg","gn"],["Pizza Tower: Scoutdigo","628-fix2.html","games/covers/gn/628.jpg","gn"],["Plague Inc","805-fix.html","games/covers/gn/805.jpg","gn"],["Plants vs Zombies","232-fix2.html","games/covers/gn/232.jpg","gn"],["Plants vs. Zombies 2 Gardenless","597-fix2.html","games/covers/gn/597.jpg","gn"],["Plants vs. Zombies GOTY Edition","842.html","games/covers/gn/842.jpg","gn"],["Please Dont Touch Anything","660-fix.html","games/covers/gn/660.jpg","gn"],["Plinko","544-fix.html","games/covers/gn/544.jpg","gn"],["Pokemon Black","884.html","games/covers/gn/884.jpg","gn"],["Pokemon Black 2","889.html","games/covers/gn/889.jpg","gn"],["Pokemon Crystal","887.html","games/covers/gn/887.jpg","gn"],["Pokemon Crystal Clear","895.html","games/covers/gn/895.jpg","gn"],["Pokemon Emerald","506-fix2.html","games/covers/gn/506.jpg","gn"],["Pokemon Emerald Crest","906.html","games/covers/gn/906.jpg","gn"],["Pokemon Firered","694-fix2.html","games/covers/gn/694.jpg","gn"],["Pokemon Gaia","907.html","games/covers/gn/907.jpg","gn"],["Pokemon HeartGold","696-fix4.html","games/covers/gn/696.jpg","gn"],["Pokemon Platinum","891.html","games/covers/gn/891.jpg","gn"],["Pokemon Prism","896.html","games/covers/gn/896.jpg","gn"],["Pokemon Radical Red","903.html","games/covers/gn/903.jpg","gn"],["Pokemon Red","505-fix2.html","games/covers/gn/505.jpg","gn"],["Pokemon Unbound","897.html","games/covers/gn/897.jpg","gn"],["Pokemon White","885.html","games/covers/gn/885.jpg","gn"],["Pokemon White 2","890.html","games/covers/gn/890.jpg","gn"],["Pokey Ball","326-fix2.html","games/covers/gn/326.jpg","gn"],["Poly Track","123-fix2.html","games/covers/gn/123.jpg","gn"],["PortaBoy+","514-fix2.html","games/covers/gn/514.jpg","gn"],["Postal","617-fix2.html","games/covers/gn/617.jpg","gn"],["Pottery Master","574-fix2.html","games/covers/gn/574.jpg","gn"],["Pou","23-fix2.html","games/covers/gn/23.jpg","gn"],["Power Hover","743-fix.html","games/covers/gn/743.jpg","gn"],["Protektor","282-fix2.html","games/covers/gn/282.jpg","gn"],["Quake III Arena","263-fix3.html","games/covers/gn/263.jpg","gn"],["R.E.P.O","195-fix2.html","games/covers/gn/195.jpg","gn"],["Race Master 3D","160-fix2.html","games/covers/gn/160.jpg","gn"],["Raft","457-fix2.html","games/covers/gn/457.jpg","gn"],["Raft Wars","344-fix2.html","games/covers/gn/344.jpg","gn"],["Raft Wars 2","345-fix.html","games/covers/gn/345.jpg","gn"],["Ragdoll Archers","186-fix.html","games/covers/gn/186.jpg","gn"],["Ragdoll Hit","44-fix2.html","games/covers/gn/44.jpg","gn"],["Rainbow Obby","307-fix.html","games/covers/gn/307.jpg","gn"],["Raldi's Crackhouse","670-fix.html","games/covers/gn/670.jpg","gn"],["Ravenfield","854.html","games/covers/gn/854.jpg","gn"],["RE:RUN","260-fix.html","games/covers/gn/260.jpg","gn"],["Real Flight Simulator","701-fix.html","games/covers/gn/701.jpg","gn"],["Recoil","546-fix.html","games/covers/gn/546.jpg","gn"],["Red Ball","239-fix2.html","games/covers/gn/239.jpg","gn"],["Red Ball 2","240-fix2.html","games/covers/gn/240.jpg","gn"],["Red Ball 3","241-fix.html","games/covers/gn/241.jpg","gn"],["Red Ball 4","242-fix2.html","games/covers/gn/242.jpg","gn"],["Red Ball 4 Vol. 2","243-fix.html","games/covers/gn/243.jpg","gn"],["Red Ball 4 Vol. 3","244-fix.html","games/covers/gn/244.jpg","gn"],["Resident Evil","741-fix3.html","games/covers/gn/741.jpg","gn"],["Resident Evil 2","742-fix2.html","games/covers/gn/742.jpg","gn"],["Retro Bowl","33-fix2.html","games/covers/gn/33.jpg","gn"],["Retro Bowl College","34-fix2.html","games/covers/gn/34.jpg","gn"],["Rhythm Heaven","809-f.html","games/covers/gn/809.jpg","gn"],["Rich Run 3D","421-fix2.html","games/covers/gn/421.jpg","gn"],["Riddle School","287-fix2.html","games/covers/gn/287.jpg","gn"],["Riddle School 2","288-fix2.html","games/covers/gn/288.jpg","gn"],["Riddle School 3","289-fix2.html","games/covers/gn/289.jpg","gn"],["Riddle School 4","290-fix2.html","games/covers/gn/290.jpg","gn"],["Riddle School 5","291-fix2.html","games/covers/gn/291.jpg","gn"],["Riddle Transfer","292-fix2.html","games/covers/gn/292.jpg","gn"],["Riddle Transfer 2","293-fix2.html","games/covers/gn/293.jpg","gn"],["RigBMX","493-fix.html","games/covers/gn/493.jpg","gn"],["RigBMX 2","494-fix.html","games/covers/gn/494.jpg","gn"],["Rio Rex","643-fix.html","games/covers/gn/643.jpg","gn"],["Road of Fury","42-fix2.html","games/covers/gn/42.jpg","gn"],["ROAM0120.EXE","875-f3.html","games/covers/gn/875.jpg","gn"],["Robot Invasion","403-fix.html","games/covers/gn/403.jpg","gn"],["Rocket Goal.io","800-fix2.html","games/covers/gn/800.jpg","gn"],["Rocket League","908.html","games/covers/gn/908.jpg","gn"],["Rogue Sergeant The Final Operation","656-fix.html","games/covers/gn/656.jpg","gn"],["Rolling Sky","553-fix2.html","games/covers/gn/553.jpg","gn"],["Rolly Vortex","208-fix2.html","games/covers/gn/208.jpg","gn"],["Rooftop Snipers","283-fix2.html","games/covers/gn/283.jpg","gn"],["Rooftop Snipers 2","490-fix.html","games/covers/gn/490.jpg","gn"],["Room Sort","321-fix2.html","games/covers/gn/321.jpg","gn"],["Roulette Hero","720-fix.html","games/covers/gn/720.jpg","gn"],["Royal Towers: Medieval TD","661-fix2.html","games/covers/gn/661.jpg","gn"],["Ruffle","113-fix.html","games/covers/gn/113.jpg","gn"],["Run 1","175-fix.html","games/covers/gn/175.jpg","gn"],["Run 2","176-fix.html","games/covers/gn/176.jpg","gn"],["Run 3","177-fix.html","games/covers/gn/177.jpg","gn"],["s.p.l.i.t","839.html","games/covers/gn/839.jpg","gn"],["Saihate Station (さいはて駅)","737-fix.html","games/covers/gn/737.jpg","gn"],["Sally Face","870.html","games/covers/gn/870.jpg","gn"],["Sam & Max Hit the Road","772-fix.html","games/covers/gn/772.jpg","gn"],["Sandboxels","309-fix.html","games/covers/gn/309.jpg","gn"],["sandspiel","317-fix.html","games/covers/gn/317.jpg","gn"],["sandstone","469-fix.html","games/covers/gn/469.jpg","gn"],["Sandtris","311-fix.html","games/covers/gn/311.jpg","gn"],["Scampton The Great","802-fix.html","games/covers/gn/802.jpg","gn"],["Scary Shawarma Kiosk: the ANOMALY","765-fix.html","games/covers/gn/765.jpg","gn"],["Schoolboy Runaway","605-fix2.html","games/covers/gn/605.jpg","gn"],["SCP: Containment Breach","853.html","games/covers/gn/853.jpg","gn"],["Scrap Metal 3","188-fix2.html","games/covers/gn/188.jpg","gn"],["Scratch Inc","781-fix.html","games/covers/gn/781.jpg","gn"],["Scribblenauts","924.html","games/covers/gn/924.jpg","gn"],["Seat Jam 3D","404-fix.html","games/covers/gn/404.jpg","gn"],["Serial Experiments Lain","778-fix.html","games/covers/gn/778.jpg","gn"],["Shapez.io","595-fix2.html","games/covers/gn/595.jpg","gn"],["Shift at Midnight","721-fix.html","games/covers/gn/721.jpg","gn"],["Shipo.io","306-fix.html","games/covers/gn/306.jpg","gn"],["Shooting Master","405-fix.html","games/covers/gn/405.jpg","gn"],["Shovel 3D","575-fix2.html","games/covers/gn/575.jpg","gn"],["ShredSauce","725-fix2.html","games/covers/gn/725.jpg","gn"],["Side Effects","318-fix.html","games/covers/gn/318.jpg","gn"],["Silent Hill","713-fix2.html","games/covers/gn/713.jpg","gn"],["Sky Riders","576-fix2.html","games/covers/gn/576.jpg","gn"],["Slender: The 8 Pages","451-fix2.html","games/covers/gn/451.jpg","gn"],["Slendytubbies 1","796-fix.html","games/covers/gn/796.jpg","gn"],["Slendytubbies 2","806-fix.html","games/covers/gn/806.jpg","gn"],["Slendytubbies 2D","807-fix.html","games/covers/gn/807.jpg","gn"],["Slice it All","128-fix2.html","games/covers/gn/128.jpg","gn"],["Slime.io","327-fix.html","games/covers/gn/327.jpg","gn"],["Slither.io","461-fix.html","games/covers/gn/461.jpg","gn"],["Slope 2","368-fix.html","games/covers/gn/368.jpg","gn"],["Slowroads","369-fix.html","games/covers/gn/369.jpg","gn"],["Smash Karts","370-fix2.html","games/covers/gn/370.jpg","gn"],["Snow Rider 3D","119-fix2.html","games/covers/gn/119.jpg","gn"],["Snowbattle.io","207-fix3.html","games/covers/gn/207.jpg","gn"],["Soccer Random","739-fix2.html","games/covers/gn/739.jpg","gn"],["Solar Smash","118-fix2.html","games/covers/gn/118.jpg","gn"],["Sonic 3 Complete","916.html","games/covers/gn/916.jpg","gn"],["Sonic CD","589-fix3.html","games/covers/gn/589.jpg","gn"],["Sonic Classics","904.html","games/covers/gn/904.jpg","gn"],["Sonic Mania","590-fix3.html","games/covers/gn/590.jpg","gn"],["Sonic Megamix","905.html","games/covers/gn/905.jpg","gn"],["Sonic Robo Blast 2","770-fix2.html","games/covers/gn/770.jpg","gn"],["Sonic the Hedgehog 2: Community's Cut","549-fix.html","games/covers/gn/549.jpg","gn"],["Sonic the Hedgehog 3: Angel Island Remastered","550-fix.html","games/covers/gn/550.jpg","gn"],["Sonic.EXE","598-fix2.html","games/covers/gn/598.jpg","gn"],["Sonic.EXE (ORIGINAL)","606-fix2.html","games/covers/gn/606.jpg","gn"],["Sort the Court","346-fix.html","games/covers/gn/346.jpg","gn"],["Soundboard","179-a3.html","games/covers/gn/179.jpg","gn"],["Space Funeral","630-fix.html","games/covers/gn/630.jpg","gn"],["Space Waves","117-fix2.html","games/covers/gn/117.jpg","gn"],["Spacebar Clicker","473-fix.html","games/covers/gn/473.jpg","gn"],["Spaceflight Simulator","808-fix.html","games/covers/gn/808.jpg","gn"],["Speed Stars","266-fix2.html","games/covers/gn/266.jpg","gn"],["Spelunky Classic HD","635-fix.html","games/covers/gn/635.jpg","gn"],["SpiderDoll","347-fix.html","games/covers/gn/347.jpg","gn"],["Spiral Roll","349-fix.html","games/covers/gn/349.jpg","gn"],["SpongeBob SquarePants: Krabby Katch","533-fix.html","games/covers/gn/533.jpg","gn"],["SpongeBob SquarePants: Land Ho!","526-fix.html","games/covers/gn/526.jpg","gn"],["SpongeBob SquarePants: Sandy's Sponge Stacker","529-fix.html","games/covers/gn/529.jpg","gn"],["SpongeBob SquarePants: SpongeBob Run","527-fix.html","games/covers/gn/527.jpg","gn"],["SpongeBob SquarePants: Squidward's Sizzlin' Scare","528-fix.html","games/covers/gn/528.jpg","gn"],["SpongeBob SquarePants: Tasty Pastry Party","530-fix.html","games/covers/gn/530.jpg","gn"],["SpongeBob SquarePants: The Kah-Ray-Tay Squid","531-fix.html","games/covers/gn/531.jpg","gn"],["SpongeBob SquarePants: WereSquirrel","532-fix.html","games/covers/gn/532.jpg","gn"],["Sprunki","9-fix2.html","games/covers/gn/9.jpg","gn"],["Stacky Dash","18-fix2.html","games/covers/gn/18.jpg","gn"],["Stardew Valley","789-fix2.html","games/covers/gn/789.jpg","gn"],["State.io","161-fix2.html","games/covers/gn/161.jpg","gn"],["Station 141","452-fix.html","games/covers/gn/452.jpg","gn"],["Station Saturn","453-fix2.html","games/covers/gn/453.jpg","gn"],["Steal A Brainrot","479-fix.html","games/covers/gn/479.jpg","gn"],["Steal Brainrot Online","577-fix2.html","games/covers/gn/577.jpg","gn"],["Stick Slasher","767-fix.html","games/covers/gn/767.jpg","gn"],["Stick War: Legacy","666-fix2.html","games/covers/gn/666.jpg","gn"],["Stick With It","502-fix2.html","games/covers/gn/502.jpg","gn"],["Stickman and Guns","578-fix2.html","games/covers/gn/578.jpg","gn"],["Stickman Boost","372-fix.html","games/covers/gn/372.jpg","gn"],["Stickman Climb","373-fix.html","games/covers/gn/373.jpg","gn"],["Stickman Destruction","699-fix.html","games/covers/gn/699.jpg","gn"],["Stickman Duel","769-fix2.html","games/covers/gn/769.jpg","gn"],["Stickman Fight Ragdoll","371-fix2.html","games/covers/gn/371.jpg","gn"],["Stickman Golf","374-fix2.html","games/covers/gn/374.jpg","gn"],["Stickman Hook","11-fix2.html","games/covers/gn/11.jpg","gn"],["Stickman Kombat 2D","768-fix2.html","games/covers/gn/768.jpg","gn"],["Stone Grass Mowing Simulator","584-fix.html","","gn"],["Street Fighter 3 - 3rd Strike","909.html","games/covers/gn/909.jpg","gn"],["Sugary Spire Exhibition Night: Pizzano's Awesome Night Mod","876.html","games/covers/gn/876.jpg","gn"],["Suika Game","766-fix2.html","games/covers/gn/766.jpg","gn"],["Super Mario 63","314-fix3.html","games/covers/gn/314.jpg","gn"],["Super Mario 64","588-fix.html","games/covers/gn/588.jpg","gn"],["Super Mario All Stars NES","912.html","games/covers/gn/912.jpg","gn"],["Super Mario Bros","508-fix2.html","games/covers/gn/508.jpg","gn"],["Super Mario Bros 3mix","913.html","games/covers/gn/913.jpg","gn"],["Super Mario Bros. Remastered","736-fix.html","games/covers/gn/736.jpg","gn"],["Super Mario World","917.html","games/covers/gn/917.jpg","gn"],["Super Mario World 100 Rooms of Enemies","926.html","games/covers/gn/926.jpg","gn"],["Super Monkey Ball 1&2","749-fix.html","games/covers/gn/749.jpg","gn"],["Super Smash Bros Remix","888.html","games/covers/gn/888.jpg","gn"],["Super Smash Flash","647-fix2.html","games/covers/gn/647.jpg","gn"],["Super Star Car","579-fix2.html","games/covers/gn/579.jpg","gn"],["Superhot","233-fix.html","games/covers/gn/233.jpg","gn"],["Supermarket 3D","406-fix2.html","games/covers/gn/406.jpg","gn"],["Supreme Duelist","19-fix2.html","games/covers/gn/19.jpg","gn"],["Survival Race","122-fix2.html","games/covers/gn/122.jpg","gn"],["Survive to Victory","407-fix2.html","games/covers/gn/407.jpg","gn"],["Survivor.io","709-fix2.html","games/covers/gn/709.jpg","gn"],["Sushi Roll","322-fix2.html","games/covers/gn/322.jpg","gn"],["Swordfight!!","513-fix2.html","games/covers/gn/513.jpg","gn"],["Swords and Sandals 2","845-fix2.html","games/covers/gn/845.jpg","gn"],["Swords and Souls","178-fix.html","games/covers/gn/178.jpg","gn"],["Tag","627-fix3.html","games/covers/gn/627.jpg","gn"],["Tall Man Run","20-fix4.html","games/covers/gn/20.jpg","gn"],["Tall.io","664-fix2.html","games/covers/gn/664.jpg","gn"],["Tanuki Sunset","305-fix2.html","games/covers/gn/305.jpg","gn"],["Tattletail","607-fix2.html","games/covers/gn/607.jpg","gn"],["Team Fortress 2","866.html","games/covers/gn/866.jpg","gn"],["Teen Titans GO!: Jump Jousts","534-fix.html","games/covers/gn/534.jpg","gn"],["Teen Titans GO!: Jump Jousts 2","535-fix.html","games/covers/gn/535.jpg","gn"],["Telekinesis","411-fix.html","games/covers/gn/411.jpg","gn"],["Telekinesis Attack","408-fix2.html","games/covers/gn/408.jpg","gn"],["Telekinesis Car","409-fix.html","games/covers/gn/409.jpg","gn"],["Telekinesis Drive","410-fix.html","games/covers/gn/410.jpg","gn"],["Temple Run 2","10-fix2.html","games/covers/gn/10.jpg","gn"],["Terraria","669-fix.html","games/covers/gn/669.jpg","gn"],["Territorial.io","303-fix2.html","games/covers/gn/303.jpg","gn"],["Tetris","733-fix2.html","games/covers/gn/733.jpg","gn"],["Tetris","745-fix2.html","games/covers/gn/745.jpg","gn"],["That's Not My Neighbor","216-fix2.html","games/covers/gn/216.jpg","gn"],["The Deadseat","458-fix2.html","games/covers/gn/458.jpg","gn"],["The Impossible Quiz","507-fix2.html","games/covers/gn/507.jpg","gn"],["The Joy of Creation: Story Mode","879.html","games/covers/gn/879.jpg","gn"],["The Legend of Zelda Majora's Mask","612-fix2.html","games/covers/gn/612.jpg","gn"],["The Legend of Zelda Ocarina of Time","611-fix2.html","games/covers/gn/611.jpg","gn"],["The Man In The Window","459-fix2.html","games/covers/gn/459.jpg","gn"],["The One Fish","872.html","games/covers/gn/872.jpg","gn"],["The Oregon Trail","586-fix.html","games/covers/gn/586.jpg","gn"],["The World's Hardest Game","103-fix2.html","games/covers/gn/103.jpg","gn"],["The World's Hardest Game 3","104-fix2.html","games/covers/gn/104.jpg","gn"],["The World's Hardest Game 4","105-fix.html","games/covers/gn/105.jpg","gn"],["They Are Coming","348-fix2.html","games/covers/gn/348.jpg","gn"],["Thing-Thing Arena 3","780-fix.html","games/covers/gn/780.jpg","gn"],["This Is The Only Level","106-fix.html","games/covers/gn/106.jpg","gn"],["This Is The Only Level 2","107-fix2.html","games/covers/gn/107.jpg","gn"],["Three Goblets","620-fix2.html","games/covers/gn/620.jpg","gn"],["TileTopia","329-fix2.html","games/covers/gn/329.jpg","gn"],["Time Shooter 1","199-fix.html","games/covers/gn/199.jpg","gn"],["Time Shooter 2","200-fix.html","games/covers/gn/200.jpg","gn"],["Time Shooter 3: SWAT","201-fix2.html","games/covers/gn/201.jpg","gn"],["Tiny Fishing","108-fix2.html","games/covers/gn/108.jpg","gn"],["Tomb Of The Mask","109-fix.html","games/covers/gn/109.jpg","gn"],["Tomodachi Collection","510-fix2.html","games/covers/gn/510.jpg","gn"],["Toss The Turtle","110-fix2.html","games/covers/gn/110.jpg","gn"],["Totally Accurate Battle Simulator (TABS)","827-f.html","games/covers/gn/827.jpg","gn"],["Touhou 1 Touhou-Reiiden","829.html","games/covers/gn/829.jpg","gn"],["Touhou 2 Touhou-Fuumaroku","830.html","games/covers/gn/830.jpg","gn"],["Touhou 3 Touhou-Yumejikuu","831.html","games/covers/gn/831.jpg","gn"],["Touhou 4 Touhou-Gensokyou","832.html","games/covers/gn/832.jpg","gn"],["Touhou 5 Touhou-Kaikidan","833.html","games/covers/gn/833.jpg","gn"],["Touhou Mother","523-fix2.html","games/covers/gn/523.jpg","gn"],["Touhou: Luminous Strike","518-fix2.html","games/covers/gn/518.jpg","gn"],["Tower Crash 3D","162-fix2.html","games/covers/gn/162.jpg","gn"],["Toy Rider","614-fix.html","games/covers/gn/614.jpg","gn"],["Traffic Racer","707-fix2.html","games/covers/gn/707.jpg","gn"],["Traffic Rider","580-fix2.html","games/covers/gn/580.jpg","gn"],["Trees Hate You","801-fix3.html","games/covers/gn/801.jpg","gn"],["Trivia Crack","163-fix2.html","games/covers/gn/163.jpg","gn"],["Trombone Champion","855.html","games/covers/gn/855.jpg","gn"],["Tube Jumpers","111-fix2.html","games/covers/gn/111.jpg","gn"],["Tug of War with Cars","413-fix.html","games/covers/gn/413.jpg","gn"],["Tunnel Rush","206-fix2.html","games/covers/gn/206.jpg","gn"],["Turbo Stars","21-fix2.html","games/covers/gn/21.jpg","gn"],["Twerk Race 3D","414-fix.html","games/covers/gn/414.jpg","gn"],["Twisted Rope 3D","415-fix.html","games/covers/gn/415.jpg","gn"],["t³ (T cubed)","818.html","games/covers/gn/818.jpg","gn"],["Ultimate Mortal Kombat 3","901.html","games/covers/gn/901.jpg","gn"],["ULTRAKILL","196-fix2.html","games/covers/gn/196.jpg","gn"],["Ultrapool","757-fix2.html","games/covers/gn/757.jpg","gn"],["Um Jammer Lammy","782-fix3.html","games/covers/gn/782.jpg","gn"],["Undertale Last Breath PHASE THREE","748-fix.html","games/covers/gn/748.jpg","gn"],["Undertale Yellow","456-fix2.html","games/covers/gn/456.jpg","gn"],["Undertale: Last Breath","731-fix.html","games/covers/gn/731.jpg","gn"],["UNDERWHEELS","492-fix.html","games/covers/gn/492.jpg","gn"],["Untitled Goose Game","718-fix.html","games/covers/gn/718.jpg","gn"],["UvuvwevwevweOnyetenvewveUgwemubwemOssas","795-fix.html","games/covers/gn/795.jpg","gn"],["Vampire Survivors","804-fix.html","games/covers/gn/804.jpg","gn"],["Vena","838.html","games/covers/gn/838.jpg","gn"],["Vex 1","45-fix2.html","games/covers/gn/45.jpg","gn"],["Vex 2","46-fix2.html","games/covers/gn/46.jpg","gn"],["Vex 3","47-fix2.html","games/covers/gn/47.jpg","gn"],["Vex 3 XMAS","48-fix2.html","games/covers/gn/48.jpg","gn"],["Vex 4","49-fix2.html","games/covers/gn/49.jpg","gn"],["Vex 5","50-fix2.html","games/covers/gn/50.jpg","gn"],["Vex 6","51-fix2.html","games/covers/gn/51.jpg","gn"],["Vex 7","52-fix2.html","games/covers/gn/52.jpg","gn"],["Vex 8","53-fix2.html","games/covers/gn/53.jpg","gn"],["Vex Challenges","54-fix2.html","games/covers/gn/54.jpg","gn"],["Vex X3M","55-fix2.html","games/covers/gn/55.jpg","gn"],["Vex X3M 2","56-fix2.html","games/covers/gn/56.jpg","gn"],["Vib-Ribbon","788-fix2.html","games/covers/gn/788.jpg","gn"],["Volley Random","786-fix2.html","games/covers/gn/786.jpg","gn"],["VS Rewrite: ROUND 2","703-fix.html","games/covers/gn/703.jpg","gn"],["Wall Crawler","416-fix2.html","games/covers/gn/416.jpg","gn"],["War Regions","417-fix.html","games/covers/gn/417.jpg","gn"],["War The Knights","284-fix2.html","games/covers/gn/284.jpg","gn"],["WarioWare: Touched!","841-f.html","games/covers/gn/841.jpg","gn"],["Waterworks!","594-fix2.html","games/covers/gn/594.jpg","gn"],["We Become What We Behold","671-fix2.html","games/covers/gn/671.jpg","gn"],["Weapon Craft Run","418-fix.html","games/covers/gn/418.jpg","gn"],["Weapon Scale","420-fix.html","games/covers/gn/420.jpg","gn"],["Weapon Upgrade Rush","419-fix2.html","games/covers/gn/419.jpg","gn"],["Web Dashers","785-upd3.html","games/covers/gn/785.jpg","gn"],["WebFishing","423-fix2.html","games/covers/gn/423.jpg","gn"],["Wheely","245-fix.html","games/covers/gn/245.jpg","gn"],["Wheely 2","246-fix.html","games/covers/gn/246.jpg","gn"],["Wheely 3","247-fix.html","games/covers/gn/247.jpg","gn"],["Wheely 4","248-fix.html","games/covers/gn/248.jpg","gn"],["Wheely 5","249-fix.html","games/covers/gn/249.jpg","gn"],["Wheely 6","250-fix.html","games/covers/gn/250.jpg","gn"],["Wheely 7","251-fix.html","games/covers/gn/251.jpg","gn"],["Wheely 8","252-fix.html","games/covers/gn/252.jpg","gn"],["Who's Your Daddy","791-fix2.html","games/covers/gn/791.jpg","gn"],["Witch's Heart","756-fix2.html","games/covers/gn/756.jpg","gn"],["Wolfenstein 3D","874.html","games/covers/gn/874.jpg","gn"],["Wordle","112-fix3.html","games/covers/gn/112.jpg","gn"],["World Box","174-fix.html","games/covers/gn/174.jpg","gn"],["Worst Time Simulator","747-fix.html","games/covers/gn/747.jpg","gn"],["Yandere Simulator","554-fix2.html","games/covers/gn/554.jpg","gn"],["YoHoHo.io","835-fix.html","games/covers/gn/835.jpg","gn"],["Your Only Move Is HUSTLE","776-fix.html","games/covers/gn/776.jpg","gn"],["Yume Nikki","433-fix2.html","games/covers/gn/433.jpg","gn"]],GCAT="all";
  var MINE=[["Flappy Cat","flappycat.html","games/covers/sugar/flappycat.jpg","sugar"],["Gooby Simulator","goobysimulator.html","games/covers/sugar/gooby.jpg","sugar"]];window.sugarGames=function(){return GAMES};GAMES=MINE.concat(GAMES,UGS,GMATH);GAMES=GAMES.filter(function(g){return g[2]}).concat(GAMES.filter(function(g){return!g[2]}));GF=GAMES;
  function gCard(g){
    var b=el("button","gc"),i=el("div","gi");b.type="button";
    if(g[2]){var im=el("img");im.alt="";im.loading="lazy";im.src=g[2];im.onerror=function(){im.remove();i.textContent=g[0]};i.appendChild(im)}else i.textContent=g[0];
    b.appendChild(i);b.appendChild(el("span","",g[0]));b.onclick=function(){gOpen(g)};return b}
  function gMore(){var gr=$("g-list").querySelector(".grid");if(!gr)return;GF.slice(GN,GN+60).forEach(function(g){gr.appendChild(gCard(g))});GN+=60;
    var o=$("g-more");if(o)o.remove();if(GN<GF.length){var m=el("button","btn","Show more");m.id="g-more";m.type="button";m.style.margin="26px auto 0";m.onclick=gMore;$("g-list").appendChild(m)}}
  function gDraw(){var L=$("g-list");L.innerHTML="";GN=0;
    if(!GF.length){L.appendChild(el("p","mv-note","No games match that search."));return}
    L.appendChild(el("div","grid"));gMore()}
  (function(){var n={all:GAMES.length,sugar:0,ckv:0,ugs:0,gn:0};GAMES.forEach(function(g){n[g[3]||"ckv"]++});var L={all:"All",sugar:"sugar",ckv:"ckv",ugs:"ugs",gn:"gn math"};[].forEach.call($("g-cats").children,function(b){b.textContent=L[b.dataset.c]+" ("+n[b.dataset.c]+")"})})();
  function gLoad(g){var f=$("g-frame");f.onload=function(){try{f.focus();if(f.contentWindow)f.contentWindow.focus()}catch(e){}};f.src="games/"+(g[3]||"ckv")+"/"+encodeURIComponent(g[1]);setTimeout(function(){try{f.focus()}catch(e){}},50)}
  function gFilter(){var q=$("g-q").value.trim().toLowerCase();GF=GAMES.filter(function(g){return(GCAT==="all"||(g[3]||"ckv")===GCAT)&&(!q||g[0].toLowerCase().indexOf(q)>-1)});gDraw()}
  $("g-cats").onclick=function(e){var b=e.target.closest("button");if(!b)return;GCAT=b.dataset.c;[].forEach.call(this.children,function(x){x.classList.toggle("on",x===b)});gFilter()};
  function gOpen(g){$("g-list").hidden=true;$("g-head").hidden=true;$("g-play").hidden=false;$("g-title").textContent=g[0];gLoad(g);GO=g;
    setLastGame(g);window.sugar.set("game",{title:g[0],cover:g[2]||""});VIEWS.games.scrollTop=0}
  function gClose(){$("g-frame").removeAttribute("src");$("g-play").hidden=true;$("g-list").hidden=false;$("g-head").hidden=false;GO=null;window.sugar.clear("game");lstart()}
  $("g-back").onclick=gClose;
  $("g-reload").onclick=function(){if(GO)gLoad(GO)};
  $("g-full").onclick=function(){var f=$("g-frame");(f.requestFullscreen||f.webkitRequestFullscreen||function(){}).call(f)};
  var gT;$("g-q").addEventListener("input",function(){var q=this.value.trim().toLowerCase();clearTimeout(gT);gT=setTimeout(gFilter,200)});
  if(ACT.game)window.sugar.clear("game");window.addEventListener("pagehide",function(){window.sugar.clear("game")});


  // ===== feeling lucky: roll a game, movie or manga =====
  (function () {
    var box = $("lucky"), stage = $("lk-stage"), reel = $("lk-reel"), res = $("lk-res"), bt = $("lk-btns"), busy = false, last = {}, btns = {}, TW = 96, TG = 12;
    var KINDS = [["game", "games", "Game", "Play"], ["movie", "movies", "Movie", "Watch"], ["manga", "manga", "Manga", "Read"]];
    function rnd(n) { return Math.floor(Math.random() * n); }
    function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    var POOL = {
      game: function () { return Promise.resolve(GAMES.map(function (g) { return { title: g[0], img: g[2], meta: "Game", open: function () { go("games"); gOpen(g); } }; })); },
      movie: function () {
        if (/YOUR_TMDB/.test(CFG.TMDB_KEY)) return Promise.reject(Object.assign(new Error("Add your TMDB key in Settings to roll for movies."), { friendly: true }));
        return api("/discover/movie", { sort_by: "vote_count.desc", "vote_count.gte": "1500", "vote_average.gte": "6.5", include_adult: "false", page: 1 + rnd(60) }).then(function (r) {
          return (r.results || []).filter(function (x) { return x.poster_path; }).map(function (x) {
            return { title: x.title, img: IMG + "w342" + x.poster_path, meta: "Movie" + (x.release_date ? " · " + x.release_date.slice(0, 4) : "") + (x.vote_average ? " · ★ " + x.vote_average.toFixed(1) : ""), open: function () { go("movies"); openDetail(x.id, "movie"); } };
          });
        });
      },
      manga: function () {
        return mgApi("/manga", { limit: 40, offset: rnd(40) * 12, includes: ["cover_art"], contentRating: MGRT, availableTranslatedLanguage: ["en"], hasAvailableChapters: "true", order: { followedCount: "desc" } }).then(function (r) {
          return r.data.map(mgInfo).filter(function (x) { return x.cover; }).map(function (x) {
            return { title: x.title, img: x.cover, mg: true, meta: "Manga" + (x.year ? " · " + x.year : "") + (x.tags && x.tags[0] ? " · " + x.tags[0] : ""), open: function () { go("manga"); mgOpen(x.id); } };
          });
        });
      }
    };
    function tImg(it, t) {
      if (!it.img) return;
      var i = el("img"), L = [it.img], n = 0; i.alt = ""; i.decoding = "async"; i.referrerPolicy = "no-referrer";
      if (it.mg && /uploads\.mangadex\.org/.test(it.img)) { var base = it.img.replace(/\.(256|512)\.jpg$/, ""); L = [it.img, base, "https://wsrv.nl/?w=400&url=" + encodeURIComponent(base)]; }
      i.onerror = function () { if (++n < L.length) i.src = L[n]; else i.remove(); };
      i.src = L[0]; t.appendChild(i);
    }
    function tile(it) { var t = el("div", "lk-tile", it.title); tImg(it, t); return t; }
    function setX(i) { return stage.clientWidth / 2 - (i * (TW + TG) + TW / 2); }
    function skeleton() {
      reel.getAnimations().forEach(function (a) { a.cancel(); }); reel.className = "lk-reel"; reel.innerHTML = "";
      for (var i = 0; i < 12; i++) { var t = el("div", "lk-tile sk"); t.style.animationDelay = (i * 80) + "ms"; reel.appendChild(t); }
      reel.style.transform = "translateX(" + setX(5) + "px)";
    }
    function sparks(cx0, cy0) {
      if (RMO) return;
      for (var i = 0; i < 16; i++) {
        var p = el("i", "lk-spark"), a = Math.PI * 2 * i / 16 + Math.random() * .4, d = 70 + Math.random() * 60;
        p.style.left = cx0 + "px"; p.style.top = cy0 + "px"; stage.appendChild(p);
        p.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: "translate(" + Math.cos(a) * d + "px," + Math.sin(a) * d * .7 + "px) scale(0)", opacity: 0 }], { duration: 650 + Math.random() * 450, easing: "cubic-bezier(.15,.7,.2,1)" }).onfinish = function () { this.effect.target.remove(); };
      }
    }
    function finish(it, tiles, W) {
      box.classList.remove("rolling"); box.classList.add("done"); reel.classList.add("done");
      tiles.forEach(function (t) { t.classList.remove("near"); }); tiles[W].classList.add("win");
      sparks(stage.clientWidth / 2, 86);
      res.innerHTML = "";
      var rt = el("div", "lk-rt"), go1 = el("button", "lk-go", KINDS.filter(function (k) { return k[0] === cur; })[0][3]);
      rt.appendChild(el("small", "", it.meta)); rt.appendChild(el("b", "", it.title)); go1.type = "button"; go1.onclick = tiles[W].onclick = it.open;
      res.appendChild(rt); res.appendChild(go1);
      requestAnimationFrame(function () { res.classList.add("show"); });
      busy = false; Object.keys(btns).forEach(function (k) { btns[k].disabled = false; });
    }
    var cur = "";
    function spin(pool) {
      var pick, tries = 0; do { pick = pool[rnd(pool.length)]; } while (pick.title === last[cur] && pool.length > 1 && ++tries < 8);
      last[cur] = pick.title;
      var N = 36, W = 30, others = shuffle(pool.filter(function (x) { return x !== pick; })), seq = [], i;
      if (!others.length) others = [pick];
      var withImg = others.filter(function (x) { return x.img; }); if (withImg.length > 12) others = withImg;
      for (i = 0; i < N; i++) seq.push(i === W ? pick : others[i % others.length]);
      reel.getAnimations().forEach(function (a) { a.cancel(); }); reel.className = "lk-reel"; reel.innerHTML = "";
      var tiles = seq.map(function (it) { var t = tile(it); reel.appendChild(t); return t; }), x0 = setX(2), x1 = setX(W), near = -1, raf = 0;
      reel.style.transform = "translateX(" + x0 + "px)";
      var an = reel.animate([{ transform: "translateX(" + x0 + "px)" }, { transform: "translateX(" + x1 + "px)" }], { duration: RMO ? 1 : 3800, easing: "cubic-bezier(.07,.6,.1,1)", fill: "forwards" });
      function track() {
        var m = new DOMMatrixReadOnly(getComputedStyle(reel).transform), c = Math.round((stage.clientWidth / 2 - m.m41 - TW / 2) / (TW + TG));
        if (c !== near) { if (tiles[near]) tiles[near].classList.remove("near"); near = c; if (tiles[c]) tiles[c].classList.add("near"); }
        raf = requestAnimationFrame(track);
      }
      if (!RMO) track();
      an.onfinish = function () { cancelAnimationFrame(raf); reel.style.transform = "translateX(" + x1 + "px)"; an.cancel(); finish(pick, tiles, W); };
    }
    function roll(kind) {
      if (busy) return; busy = true; cur = kind;
      Object.keys(btns).forEach(function (k) { btns[k].disabled = true; btns[k].classList.toggle("on", k === kind); });
      res.classList.remove("show"); box.classList.remove("done"); box.classList.add("open", "rolling"); skeleton();
      var t0 = Date.now();
      POOL[kind]().then(function (pool) {
        if (!pool.length) throw Object.assign(new Error("Nothing to roll yet."), { friendly: true });
        var wait = Math.max(0, 500 - (Date.now() - t0)); setTimeout(function () { spin(pool); }, wait);
      }).catch(function (e) {
        box.classList.remove("rolling"); busy = false; Object.keys(btns).forEach(function (k) { btns[k].disabled = false; });
        reel.innerHTML = ""; res.innerHTML = ""; res.appendChild(el("div", "lk-rt")).appendChild(el("b", "", e && e.friendly ? e.message : "Couldn't roll that one. Check your connection and try again."));
        res.classList.add("show");
      });
    }
    KINDS.forEach(function (k) {
      var b = el("button", "lk-b"); b.type = "button"; b.appendChild(icon(k[1])); b.appendChild(document.createTextNode(k[2]));
      b.setAttribute("aria-label", "Roll a " + k[0]); b.onclick = function () { roll(k[0]); }; btns[k[0]] = b; bt.appendChild(b);
    });
  })();

  // ===== manga (MangaDex) =====
  var MGA = "https://api.mangadex.org", MGRT = ["safe", "suggestive"], MGQ = { pop: { followedCount: "desc" }, "new": { latestUploadedChapter: "desc" }, top: { rating: "desc" } },
    MGT = { pop: "Popular", "new": "Latest updates", top: "Top rated" }, mgs = { tab: "pop", q: "", inited: false, cur: null, chs: [], ri: 0, page: 1, n: 0, tok: 0, items: null, desc: true },
    mgList = $("mg-list"), mgDetail = $("mg-detail"), mgReadEl = $("mg-read"), mgHead = $("mg-head"), mgObs = null, MGP = {}, MGL = [];
  try { MGP = JSON.parse(localStorage.getItem("sugar:mgp") || "{}"); MGL = JSON.parse(localStorage.getItem("sugar:mglib") || "[]"); } catch (e) {}
  function mgSaveP() { try { localStorage.setItem("sugar:mgp", JSON.stringify(MGP)); } catch (e) {} }
  function mgSaveL() { try { localStorage.setItem("sugar:mglib", JSON.stringify(MGL)); } catch (e) {} }
  function mgApi(path, params) {
    var u = new URL(MGA + path);
    Object.keys(params || {}).forEach(function (k) {
      var v = params[k];
      if (Array.isArray(v)) v.forEach(function (x) { u.searchParams.append(k + "[]", x); });
      else if (v && typeof v === "object") Object.keys(v).forEach(function (s) { u.searchParams.append(k + "[" + s + "]", v[s]); });
      else u.searchParams.set(k, v);
    });
    return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function mgImg(src, cls, fail) {
    var i = el("img", cls || ""); i.alt = ""; i.loading = "lazy"; i.referrerPolicy = "no-referrer";
    if (!src) { i.style.display = "none"; if (fail) fail(); return i; }
    var base = src.replace(/\.(256|512)\.jpg$/, ""), q = encodeURIComponent(base), n = 0, L = [src];
    if (/uploads\.mangadex\.org/.test(src)) L = [src, base, "https://wsrv.nl/?w=400&url=" + q, "https://images.weserv.nl/?w=400&url=" + q];
    i.onerror = function () { if (++n < L.length) i.src = L[n]; else { i.style.display = "none"; if (fail) fail(); } };
    i.src = L[0]; return i;
  }
  function mgDesc(s) { return (s || "").split(/\n-{3,}/)[0].replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_#>~]/g, "").trim().slice(0, 800); }
  function mgLab(c) { return c.ch ? "Ch " + c.ch : "Oneshot"; }
  function mgInfo(m) {
    var a = m.attributes, rel = m.relationships || [], cv = rel.filter(function (r) { return r.type === "cover_art"; })[0], fn = cv && cv.attributes && cv.attributes.fileName;
    return { id: m.id, title: a.title.en || a.title[Object.keys(a.title)[0]] || "Untitled", cover: fn ? "https://uploads.mangadex.org/covers/" + m.id + "/" + fn + ".256.jpg" : null,
      desc: (a.description || {}).en || "", status: a.status, year: a.year, tags: (a.tags || []).map(function (t) { return t.attributes.name.en; }).filter(Boolean),
      people: rel.filter(function (r) { return (r.type === "author" || r.type === "artist") && r.attributes; }).map(function (r) { return r.attributes.name; }).filter(function (v, i, s) { return s.indexOf(v) === i; }) };
  }
  function mgCard(it, i) {
    var b = el("button", "poster mg"); b.type = "button"; b.style.animationDelay = Math.min(i * 30, 400) + "ms";
    b.appendChild(mgImg(it.cover, "", function () { b.insertBefore(el("span", "nop", it.title), b.firstChild); }));
    var c = el("span", "cap"); c.appendChild(el("b", "", it.title)); c.appendChild(el("i", "", [it.year, it.status].filter(Boolean).join("  ·  "))); b.appendChild(c);
    b.onclick = function () { mgOpen(it.id); }; return b;
  }
  function mgSection(title, items) {
    var s = el("section", "mv-sec"), g = el("div", "grid"); s.appendChild(el("h2", "", title));
    items.forEach(function (it, i) { g.appendChild(mgCard(it, i)); }); s.appendChild(g); return s;
  }
  function mgContinue() {
    var ids = Object.keys(MGP).sort(function (a, b) { return MGP[b].at - MGP[a].at; }).slice(0, 6); if (!ids.length) return null;
    var s = el("section", "mv-sec"), g = el("div", "mgrow"); s.appendChild(el("h2", "", "Continue reading"));
    ids.forEach(function (id) {
      var p = MGP[id], b = el("button", "mgc"), m = el("div"); b.type = "button";
      if (p.cover) b.appendChild(mgImg(p.cover)); m.appendChild(el("b", "", p.title)); m.appendChild(el("small", "", p.label + " · p " + p.page + "/" + p.total)); b.appendChild(m);
      b.onclick = function () { mgOpen(id, { resume: true }); }; g.appendChild(b);
    });
    s.appendChild(g); return s;
  }
  function mgRender() {
    mgList.innerHTML = "";
    if (mgs.tab === "lib" && !mgs.q) { if (!MGL.length) note(mgList, "Your library is empty. Open a manga and add it."); else mgList.appendChild(mgSection("Your library", MGL)); return; }
    var c = mgs.q ? null : mgContinue(); if (c) mgList.appendChild(c);
    if (!mgs.items) { note(mgList, "Loading..."); return; }
    if (!mgs.items.length) note(mgList, "Nothing found."); else mgList.appendChild(mgSection(mgs.q ? "Results for “" + mgs.q + "”" : MGT[mgs.tab], mgs.items));
  }
  function mgLoad() {
    var tok = ++mgs.tok; mgs.items = null; mgRender();
    if (mgs.tab === "lib" && !mgs.q) return;
    var p = { limit: 24, includes: ["cover_art"], contentRating: MGRT, availableTranslatedLanguage: ["en"], hasAvailableChapters: "true" };
    if (mgs.q) { p.title = mgs.q; p.order = { relevance: "desc" }; } else p.order = MGQ[mgs.tab] || MGQ.pop;
    mgApi("/manga", p).then(function (r) { if (tok !== mgs.tok) return; mgs.items = r.data.map(mgInfo); mgRender(); })
      .catch(function () { if (tok !== mgs.tok) return; mgList.innerHTML = ""; note(mgList, "Couldn't reach MangaDex. Check your connection and try again."); });
  }
  function initManga() { if (!mgs.inited) { mgs.inited = true; mgLoad(); } }
  function mgToList() { mgCloseRead(true); mgDetail.hidden = true; mgDetail.innerHTML = ""; mgList.hidden = false; mgHead.hidden = false; mgRender(); }
  Array.prototype.forEach.call($("mg-seg").children, function (b) {
    b.onclick = function () {
      mgs.tab = b.dataset.t; mgs.q = ""; $("mg-q").value = ""; Array.prototype.forEach.call($("mg-seg").children, function (x) { x.classList.toggle("on", x === b); });
      mgCloseRead(true); mgDetail.hidden = true; mgList.hidden = false; mgHead.hidden = false; mgLoad();
    };
  });
  var mgT; $("mg-q").addEventListener("input", function (e) { clearTimeout(mgT); var q = e.target.value.trim(); mgT = setTimeout(function () { mgs.q = q; mgLoad(); }, 350); });

  function mgBack() { var b = el("button", "btn back"); b.type = "button"; b.textContent = "← Back"; b.onclick = mgToList; return b; }
  function mgChapters(id) {
    var all = [], off = 0;
    function nx() {
      return mgApi("/manga/" + id + "/feed", { limit: 500, offset: off, translatedLanguage: ["en"], order: { volume: "asc", chapter: "asc" }, includes: ["scanlation_group"], contentRating: MGRT }).then(function (r) {
        all = all.concat(r.data); off += 500; return off < r.total && off < 5000 ? nx() : all;
      });
    }
    return nx().then(function (rows) {
      var by = {};
      rows.forEach(function (x) {
        var a = x.attributes; if (!(a.pages > 0) && !a.externalUrl) return;
        var g = (x.relationships || []).filter(function (r) { return r.type === "scanlation_group" && r.attributes; }).map(function (r) { return r.attributes.name; }).join(", ");
        var c = { id: x.id, ch: a.chapter, vol: a.volume, title: a.title, pages: a.pages || 0, ext: a.externalUrl, group: g, at: a.readableAt || a.publishAt };
        var k = a.chapter == null ? "o" + x.id : a.chapter + "|" + (a.volume || "");
        if (!by[k] || c.pages > by[k].pages) by[k] = c;
      });
      return Object.keys(by).map(function (k) { return by[k]; }).sort(function (p, q) { return (parseFloat(p.ch) || 0) - (parseFloat(q.ch) || 0); });
    });
  }
  function mgOpen(id, opts) {
    opts = opts || {}; mgHead.hidden = true; mgList.hidden = true; mgReadEl.hidden = true; mgDetail.hidden = false; mgDetail.innerHTML = ""; VIEWS.manga.scrollTop = 0; note(mgDetail, "Loading...");
    Promise.all([mgApi("/manga/" + id, { includes: ["cover_art", "author", "artist"] }), mgChapters(id)]).then(function (r) {
      mgDetail.innerHTML = ""; mgShow(mgInfo(r[0].data), r[1], opts);
    }).catch(function () { mgDetail.innerHTML = ""; mgDetail.appendChild(mgBack()); note(mgDetail, "Couldn't load that title."); });
  }
  function mgShow(M, chs, opts) {
    mgs.cur = M; mgs.chs = chs;
    var hero = el("div", "hero"), tx = el("div", "tx"), facts = el("div", "facts"), acts = el("div", "acts2"), saved = MGP[M.id], si = -1;
    if (saved) chs.forEach(function (c, i) { if (c.id === saved.chId) si = i; });
    if (M.cover) { var p = mgImg(M.cover.replace(".256.", ".512."), "pst"); hero.appendChild(p); }
    tx.appendChild(el("h2", "", M.title));
    [M.status, M.year ? String(M.year) : ""].concat(M.people.slice(0, 2)).concat(M.tags.slice(0, 6)).filter(Boolean).forEach(function (f) { facts.appendChild(el("span", "", f)); });
    tx.appendChild(facts); tx.appendChild(el("p", "", mgDesc(M.desc) || "No description yet."));
    if (chs.length) {
      var rb = el("button", "btn pri", si > -1 ? "Continue " + mgLab(chs[si]) : "Start reading"); rb.type = "button";
      rb.onclick = function () { var first = chs.filter(function (c) { return !c.ext; }); var i = si > -1 ? si : chs.indexOf(first[0]); if (i > -1) mgReadCh(i, si > -1 ? saved.page : 1); };
      acts.appendChild(rb);
    }
    var lb = el("button", "btn"); lb.type = "button";
    function ls() { lb.textContent = MGL.some(function (x) { return x.id === M.id; }) ? "In your library" : "Add to library"; } ls();
    lb.onclick = function () { var f = MGL.filter(function (x) { return x.id === M.id; })[0]; if (f) MGL.splice(MGL.indexOf(f), 1); else MGL.unshift({ id: M.id, title: M.title, cover: M.cover, year: M.year, status: M.status }); mgSaveL(); ls(); };
    acts.appendChild(lb); tx.appendChild(acts); hero.appendChild(tx); mgDetail.appendChild(mgBack()); mgDetail.appendChild(hero);
    var sec = el("section", "eps"), head = el("div", "eps-head"), sb = el("div", "search mini"), qi = el("input"), so = el("button", "btn", "Newest first"), list = el("div", "eplist");
    head.appendChild(el("h2", "mgh", chs.length + " chapters"));
    sb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
    qi.type = "text"; qi.placeholder = "Search chapters"; qi.setAttribute("aria-label", "Search chapters"); qi.autocomplete = "off"; sb.appendChild(qi); so.type = "button";
    function draw() {
      var t = qi.value.trim().toLowerCase(), rows = chs.map(function (c, i) { return { c: c, i: i }; }).filter(function (x) { return !t || (x.c.ch || "").toLowerCase() === t || (x.c.title || "").toLowerCase().indexOf(t) > -1 || mgLab(x.c).toLowerCase().indexOf(t) > -1; });
      if (mgs.desc) rows.reverse(); list.innerHTML = ""; so.textContent = mgs.desc ? "Newest first" : "Oldest first";
      if (!chs.length) { note(list, "No English chapters are available here. This series may be licensed, so check the official release."); return; }
      if (!rows.length) note(list, "No chapters match.");
      rows.forEach(function (x) {
        var c = x.c, b = el("button", "ch" + (si > -1 && x.i < si ? " read" : "")), l = el("span"), r = el("i", "", [c.ext ? "Official ↗" : "", c.group, c.at ? new Date(c.at).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }) : ""].filter(Boolean).join("  ·  "));
        b.type = "button"; l.appendChild(el("b", "", mgLab(c))); if (c.title) l.appendChild(document.createTextNode("  ·  " + c.title)); b.appendChild(l); b.appendChild(r);
        b.onclick = function () { if (c.ext) window.open(c.ext, "_blank", "noopener"); else mgReadCh(x.i, 1); }; list.appendChild(b);
      });
    }
    qi.addEventListener("input", draw); so.onclick = function () { mgs.desc = !mgs.desc; draw(); };
    head.appendChild(sb); head.appendChild(so); sec.appendChild(head); sec.appendChild(list); mgDetail.appendChild(sec); draw();
    if (opts.resume && si > -1 && !chs[si].ext) mgReadCh(si, saved.page);
  }

  function mgProg(M, c, p) {
    MGP[M.id] = { id: M.id, title: M.title, cover: M.cover, chId: c.id, label: mgLab(c), page: p, total: mgs.n, at: Date.now() }; mgSaveP();
    window.sugar.set("book", { title: M.title, progress: mgLab(c) + " · p " + p + "/" + mgs.n, cover: M.cover || "" });
  }
  function mgCloseRead(quiet) {
    if (mgObs) { mgObs.disconnect(); mgObs = null; }
    mgs.show = null; mgReadEl.hidden = true; mgReadEl.innerHTML = ""; if (ACT.book) window.sugar.clear("book");
    if (!quiet && mgs.cur) { mgDetail.hidden = false; VIEWS.manga.scrollTop = 0; }
  }
  function mgStep(d) {
    var mode = cfg.mgmode || "scroll"; if (mode !== "page" || !mgs.show) return;
    var p = mgs.page + d;
    if (p < 1) { if (mgs.ri > 0) mgReadCh(mgs.ri - 1, -1); }
    else if (p > mgs.n) { if (mgs.ri < mgs.chs.length - 1) mgReadCh(mgs.ri + 1, 1); }
    else mgs.show(p);
  }
  function mgReadCh(idx, page) {
    var M = mgs.cur, c = mgs.chs[idx]; if (!c) return;
    if (c.ext) { window.open(c.ext, "_blank", "noopener"); return; }
    mgs.ri = idx; mgs.page = 1; mgs.n = 0; mgs.show = null;
    if (mgObs) { mgObs.disconnect(); mgObs = null; }
    mgDetail.hidden = true; mgReadEl.hidden = false; mgReadEl.innerHTML = ""; VIEWS.manga.scrollTop = 0;
    var bar = el("div", "mgtool glass"), back = el("button", "btn", "← Chapters"), ttl = el("div", "mgt", M.title + " · " + mgLab(c)), pc = el("span", "mgpc", ""), seg = el("div", "seg"),
      qb = el("button", "btn", cfg.mgq === "saver" ? "Data saver on" : "Data saver off"), pv = el("button", "btn", "‹"), nx = el("button", "btn", "›"), body = el("div", "mgb");
    [back, qb, pv, nx].forEach(function (b) { b.type = "button"; });
    var mode = cfg.mgmode || "scroll";
    [["scroll", "Scroll"], ["page", "Pages"]].forEach(function (m) {
      var b = el("button", mode === m[0] ? "on" : "", m[1]); b.type = "button";
      b.onclick = function () { cfg.mgmode = m[0]; save(); mgReadCh(idx, mgs.page); }; seg.appendChild(b);
    });
    back.onclick = function () { mgCloseRead(); };
    qb.onclick = function () { cfg.mgq = cfg.mgq === "saver" ? "data" : "saver"; save(); mgReadCh(idx, mgs.page); };
    pv.setAttribute("aria-label", "Previous chapter"); nx.setAttribute("aria-label", "Next chapter");
    pv.onclick = function () { if (idx > 0) mgReadCh(idx - 1, 1); }; nx.onclick = function () { if (idx < mgs.chs.length - 1) mgReadCh(idx + 1, 1); };
    [back, ttl, pc, seg, qb, pv, nx].forEach(function (x) { bar.appendChild(x); });
    mgReadEl.appendChild(bar); mgReadEl.appendChild(el("p", "mv-note", "Scanlated by " + (c.group || "an unknown group") + " · via MangaDex")); mgReadEl.appendChild(body); note(body, "Loading pages...");
    function setPage(p) { mgs.page = p; pc.textContent = p + " / " + mgs.n; mgProg(M, c, p); }
    function nextBox() {
      var b = el("div", "mgend"), more = idx < mgs.chs.length - 1;
      b.appendChild(el("p", "mv-note", more ? "End of " + mgLab(c) : "You're all caught up."));
      var nb = el("button", "btn pri", more ? "Next chapter ›" : "Back to chapters"); nb.type = "button";
      nb.onclick = function () { if (more) mgReadCh(idx + 1, 1); else mgCloseRead(); }; b.appendChild(nb); return b;
    }
    mgApi("/at-home/server/" + c.id).then(function (r) {
      var saver = cfg.mgq === "saver", files = saver ? r.chapter.dataSaver : r.chapter.data, dir = saver ? "data-saver" : "data";
      var urls = (files || []).map(function (f) { return r.baseUrl + "/" + dir + "/" + r.chapter.hash + "/" + f; }), n = urls.length;
      body.innerHTML = ""; mgs.n = n;
      if (!n) { note(body, "This chapter has no pages."); return; }
      var s = page === -1 ? n : Math.min(Math.max(page || 1, 1), n);
      if (mode === "scroll") {
        var imgs = urls.map(function (u, i) {
          var im = mgImg(u, "mgp"); im.loading = i < 3 ? "eager" : "lazy"; im.dataset.i = i + 1;
          im.onload = function () { im.classList.add("ok"); }; im.onerror = function () { im.classList.add("ok"); im.alt = "Page " + (i + 1) + " failed to load"; };
          body.appendChild(im); return im;
        });
        mgObs = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) setPage(+e.target.dataset.i); }); }, { root: VIEWS.manga, rootMargin: "-45% 0px -45% 0px" });
        imgs.forEach(function (im) { mgObs.observe(im); }); body.appendChild(nextBox()); setPage(s);
        if (s > 1) setTimeout(function () { imgs[s - 1].scrollIntoView(); }, 350);
      } else {
        var im = mgImg("", "mgone"); im.loading = "eager"; body.appendChild(im);
        mgs.show = function (p) {
          mgs.page = p; im.src = urls[p - 1]; setPage(p);
          if (urls[p]) { var pre = new Image(); pre.referrerPolicy = "no-referrer"; pre.src = urls[p]; }
          VIEWS.manga.scrollTop = 0;
        };
        im.onclick = function (e) { var r2 = im.getBoundingClientRect(); mgStep(e.clientX - r2.left > r2.width / 2 ? 1 : -1); };
        body.appendChild(nextBox()); mgs.show(s);
      }
    }).catch(function () { body.innerHTML = ""; note(body, "Couldn't load this chapter. Try again in a moment."); });
  }
  document.addEventListener("keydown", function (e) {
    if (PAGE !== "manga" || mgReadEl.hidden) return;
    if (e.key === "Escape") mgCloseRead(); else if (e.key === "ArrowRight") mgStep(1); else if (e.key === "ArrowLeft") mgStep(-1);
  });
  if (ACT.book) window.sugar.clear("book");
  window.addEventListener("pagehide", function () { window.sugar.clear("book"); });


  // ===== AI chat =====
  // Connect a model later by assigning a provider (here, or from any script after this one):
  //   window.sugar.ai.provider = async function (messages, ctx) {
  //     // messages: [{ role: "user" | "assistant", content: "..." }]   ctx: { signal, system, model, onToken }
  //     // Either return the full reply as a string, or call ctx.onToken(chunk) as text streams in.
  //   };
  // Optional: window.sugar.ai.name = "Model name" (shown in the header), window.sugar.ai.system = "system prompt".
  var AIP=null;
  window.sugar.ai={name:"",system:""};
  Object.defineProperty(window.sugar.ai,"provider",{get:function(){return AIP},set:function(f){AIP=f;aiStatus()}});
  var AIM=[],AIB=false,AIC=null;try{AIM=JSON.parse(localStorage.getItem("sugar:ai")||"[]")}catch(e){}
  var AIH=[],AIID="";
  function aiCur(){return AIH.filter(function(c){return c.id===AIID})[0]}
  function aiHSave(){try{localStorage.setItem("sugar:aihist",JSON.stringify(AIH.slice(0,160)));localStorage.setItem("sugar:aicur",AIID)}catch(e){}}
  function aiSave(){
    var msgs=AIM.filter(function(m){return!m.note}).slice(-100);
    if(msgs.length){var c=aiCur();
      if(!c){c={id:"c"+Date.now(),title:"",at:0,msgs:[]};AIH.unshift(c);AIID=c.id}
      c.msgs=msgs;c.at=Date.now();
      if(!c.title){var u=msgs.filter(function(m){return m.role==="user"})[0];c.title=u?u.content.slice(0,48):"New chat"}}
    aiHSave();try{var hp=$("ai-hist");if(hp&&!hp.hidden)aiHist(true)}catch(e){}}
  function aiStatus(){var s=$("ai-st");s.className="on";s.style.cursor="";s.title="";s.textContent=aiModel().name}
  function aiInline(d,t){t.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|https?:\/\/[^\s)]+)/).forEach(function(x,i){
    if(!x)return;
    if(i%2){var c=x.charAt(0);if(c==="`")d.appendChild(el("code","",x.slice(1,-1)));else if(c==="*")d.appendChild(el("b","",x.slice(2,-2)));else{var a=el("a","",x);a.href=x;a.target="_blank";a.rel="noopener noreferrer";d.appendChild(a)}}
    else x.split("\n").forEach(function(l,j){if(j)d.appendChild(el("br"));d.appendChild(document.createTextNode(l))})})}
  function aiMd(t){var box=el("div");
    t.split("```").forEach(function(p,i){
      if(i%2){var m=/^(\w*)\n/.exec(p),pre=el("pre");pre.appendChild(el("code","",(m?p.slice(m[0].length):p).replace(/\n$/,"")));box.appendChild(pre)}
      else p.split(/\n{2,}/).forEach(function(q){if(!q.trim())return;var d=el("p");aiInline(d,q.trim());box.appendChild(d)})});
    return box}
  function aiBtn(ic,label,fn){var b=el("button");b.type="button";b.title=label;b.setAttribute("aria-label",label);b.appendChild(icon(ic));b.onclick=fn;return b}
  function aiBottom(){var m=$("ai-msgs");m.scrollTop=m.scrollHeight}
  function aiRow(m,i){
    var r=el("div","ai-m "+(m.role==="user"?"u":"a")),w=el("div"),b=el("div","ai-b");
    if(m.role!=="user")r.appendChild(el("div","ai-orb av"));
    if(m.role==="user")b.textContent=m.content;else b.appendChild(aiMd(m.content));w.appendChild(b);
    var mo=m.model&&AIMODELS.filter(function(x){return x.id===m.model})[0];if(mo)w.appendChild(el("div","ai-by",mo.by+"/"+mo.name));
    if(m.role!=="user"){var t=el("div","ai-tools");t.appendChild(aiBtn("copy","Copy",function(){if(navigator.clipboard)navigator.clipboard.writeText(m.content)}));
      if(i===AIM.length-1&&!m.note)t.appendChild(aiBtn("refresh","Regenerate",aiRegen));w.appendChild(t)}
    r.appendChild(w);return r}
  function aiBtnState(){var b=$("ai-send");b.replaceChildren(icon(AIB?"stop":"send"));b.setAttribute("aria-label",AIB?"Stop":"Send");b.disabled=!AIB&&!$("ai-in").value.trim()}
  function aiDraw(){
    var L=$("ai-msgs");L.innerHTML="";aiStatus();
    if(!AIM.length){
      var e=el("div","ai-empty"),c=el("div","ai-chips");e.appendChild(el("div","ai-orb"));e.appendChild(el("h3","","How can I help?"));e.appendChild(el("p","","Ask a question, brainstorm, or think something through."));
      ["Explain something simply","Help me write a message","Brainstorm ideas","Plan my day"].forEach(function(t){var b=el("button","ai-chip",t);b.type="button";b.onclick=function(){$("ai-in").value=t+": ";aiFit();$("ai-in").focus()};c.appendChild(b)});
      e.appendChild(c);L.appendChild(e)}
    else AIM.forEach(function(m,i){L.appendChild(aiRow(m,i))});
    aiBtnState();aiBottom()}
  function aiFit(){var t=$("ai-in");t.style.height="auto";t.style.height=Math.min(t.scrollHeight,180)+"px";aiBtnState()}
  function aiOpen(){aiDraw();if(AIHPIN&&innerWidth>=1100)aiHist(true);setTimeout(function(){$("ai-in").focus()},60)}
  function aiRun(){
    AIB=true;aiSave();aiDraw();
    var live=el("div","ai-m a"),w=el("div"),b=el("div","ai-b"),d=el("div","ai-dots"),full="",k;
    for(k=0;k<3;k++)d.appendChild(el("span"));b.appendChild(d);w.appendChild(b);live.appendChild(el("div","ai-orb av"));live.appendChild(w);$("ai-msgs").appendChild(live);aiBottom();aiBtnState();
    var ctl=AIC=new AbortController();
    function fin(){AIB=false;AIC=null;aiSave();aiDraw()}
    if(!AIP){setTimeout(function(){AIM.push({role:"assistant",note:true,content:"I'm not connected to a model yet. Once a provider is added to the AI section of this file, I'll answer here."});fin()},700);return}
    Promise.resolve().then(function(){return AIP(AIM.filter(function(m){return!m.note}).map(function(m){return{role:m.role,content:m.content}}),{signal:ctl.signal,system:window.sugar.ai.system,model:aiModel().id,onToken:function(c){full+=c;b.innerHTML="";b.appendChild(aiMd(full));aiBottom()}})})
    .then(function(r){if(typeof r==="string"&&r)full=r;if(full)AIM.push({role:"assistant",content:full,model:aiModel().id});fin()})
    .catch(function(e){if(ctl.signal.aborted){if(full)AIM.push({role:"assistant",content:full,model:aiModel().id})}else AIM.push({role:"assistant",note:true,content:"Something went wrong: "+(e&&e.message||e)});fin()});
  }
  function aiSend(){var t=$("ai-in").value.trim();if(!t||AIB)return;$("ai-in").value="";AIM.push({role:"user",content:t});aiFit();aiRun()}
  function aiRegen(){if(AIB)return;while(AIM.length&&AIM[AIM.length-1].role==="assistant")AIM.pop();if(AIM.length)aiRun()}
  $("ai-send").onclick=function(){if(AIB){if(AIC)AIC.abort()}else aiSend()};
  $("ai-in").addEventListener("input",aiFit);
  $("ai-in").addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!AIB)aiSend()}});
  $("ai-new").onclick=function(){if(AIC)AIC.abort();AIM=[];aiSave();AIB=false;aiDraw();$("ai-in").focus()};
  aiBtnState();


  // ===== AI model switcher =====
  // Edit ids to match your provider's real model names. To use an official logo file, set logo: "path/or/data-uri" on a model.
  var AIMODELS=[
    {id:"anthropic/claude-haiku-5.5",name:"Claude Haiku 5.5",by:"Anthropic",logo:null,svg:'<svg fill="#D97757" role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z"/></svg>'},
    {id:"openai/gpt-6-luna",name:"GPT 6 Luna",by:"OpenAI",logo:null,svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z"/></svg>'},
    {id:"deepseek/deepseek-v4.1-flash",name:"DeepSeek V4.1 Flash",by:"DeepSeek",logo:null,svg:'<svg xmlns="http://www.w3.org/2000/svg" style="flex:none;line-height:1" viewBox="0 0 24 24"><path fill="#4D6BFE" d="M23.748 4.482c-.254-.124-.364.113-.512.234-.051.039-.094.09-.137.136-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.156-.708-.311-.955-.65-.172-.241-.219-.51-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.093.172.187.129.323-.082.28-.18.552-.266.833-.055.179-.137.217-.329.14a5.526 5.526 0 0 1-1.736-1.18c-.857-.828-1.631-1.742-2.597-2.458a11.365 11.365 0 0 0-.689-.471c-.985-.957.13-1.743.388-1.836.27-.098.093-.432-.779-.428-.872.004-1.67.295-2.687.684a3.055 3.055 0 0 1-.465.137 9.597 9.597 0 0 0-2.883-.102c-1.885.21-3.39 1.102-4.497 2.623C.082 8.606-.231 10.684.152 12.85c.403 2.284 1.569 4.175 3.36 5.653 1.858 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.133-.284 4.994-1.86.47.234.962.327 1.78.397.63.059 1.236-.03 1.705-.128.735-.156.684-.837.419-.961-2.155-1.004-1.682-.595-2.113-.926 1.096-1.296 2.746-2.642 3.392-7.003.05-.347.007-.565 0-.845-.004-.17.035-.237.23-.256a4.173 4.173 0 0 0 1.545-.475c1.396-.763 1.96-2.015 2.093-3.517.02-.23-.004-.467-.247-.588zM11.581 18c-2.089-1.642-3.102-2.183-3.52-2.16-.392.024-.321.471-.235.763.09.288.207.486.371.739.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.167-1.361-.802-2.5-1.86-3.301-3.307-.774-1.393-1.224-2.887-1.298-4.482-.02-.386.093-.522.477-.592a4.696 4.696 0 0 1 1.529-.039c2.132.312 3.946 1.265 5.468 2.774.868.86 1.525 1.887 2.202 2.891.72 1.066 1.494 2.082 2.48 2.914.348.292.625.514.891.677-.802.09-2.14.11-3.054-.614zm1-6.44a.306.306 0 0 1 .415-.287.302.302 0 0 1 .2.288.306.306 0 0 1-.31.307.303.303 0 0 1-.304-.308zm3.11 1.596c-.2.081-.399.151-.59.16a1.245 1.245 0 0 1-.798-.254c-.274-.23-.47-.358-.552-.758a1.73 1.73 0 0 1 .016-.588c.07-.327-.008-.537-.239-.727-.187-.156-.426-.199-.688-.199a.559.559 0 0 1-.254-.078.253.253 0 0 1-.114-.358c.028-.054.16-.186.192-.21.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.391.451.462.576.685.914.176.265.336.537.445.848.067.195-.019.354-.25.452z"/></svg>'}
  ];
  window.sugar.ai.models=AIMODELS;
  var AIMID="";try{AIMID=localStorage.getItem("sugar:aimodel")||""}catch(e){}
  function aiModel(){return AIMODELS.filter(function(m){return m.id===AIMID})[0]||AIMODELS[0]}
  Object.defineProperty(window.sugar.ai,"model",{get:function(){return aiModel().id}});
  function mLogo(m){var s=el("span","ml");if(m.logo){var i=el("img");i.alt="";i.src=m.logo;s.appendChild(i)}else s.innerHTML=m.svg;return s}
  function aiMdl(){
    var m=aiModel(),b=$("ai-model");b.innerHTML="";b.appendChild(mLogo(m));b.appendChild(el("span","",m.name));
    b.insertAdjacentHTML("beforeend",'<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');
    $("ai-in").placeholder="Message "+m.name;aiStatus()}
  function aiMenu(open){
    var M=$("ai-menu"),b=$("ai-model");M.hidden=!open;b.setAttribute("aria-expanded",open?"true":"false");if(!open)return;
    M.innerHTML="";
    AIMODELS.forEach(function(m){
      var o=el("button","ai-opt"),t=el("div");o.type="button";o.setAttribute("role","option");o.setAttribute("aria-selected",m.id===aiModel().id?"true":"false");
      t.appendChild(el("span","",m.name));t.appendChild(el("small","",m.by));o.appendChild(mLogo(m));o.appendChild(t);
      o.insertAdjacentHTML("beforeend",'<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>');
      o.onclick=function(){AIMID=m.id;try{localStorage.setItem("sugar:aimodel",m.id)}catch(e){}aiMdl();aiMenu(false)};M.appendChild(o)})}
  $("ai-model").onclick=function(e){e.stopPropagation();aiMenu($("ai-menu").hidden)};
  document.addEventListener("click",function(e){if(!e.target.closest("#ai-menu"))aiMenu(false)});
  document.addEventListener("keydown",function(e){if(e.key==="Escape")aiMenu(false)});
  aiMdl();


  // ===== AI chat history =====
  try{AIH=JSON.parse(localStorage.getItem("sugar:aihist")||"[]");AIID=localStorage.getItem("sugar:aicur")||""}catch(e){}
  if(!AIH.length&&AIM.length){AIID="c"+Date.now();var mu=AIM.filter(function(m){return m.role==="user"})[0];AIH=[{id:AIID,title:mu?mu.content.slice(0,48):"New chat",at:Date.now(),msgs:AIM.filter(function(m){return!m.note})}];aiHSave()}
  else{var cc=aiCur();AIM=cc?cc.msgs.map(function(m){return{role:m.role,content:m.content,model:m.model}}):[];if(!cc)AIID=""}
  function aiAgo(t){var d=(Date.now()-t)/6e4;if(d<1)return"Just now";if(d<60)return(d|0)+"m ago";if(d<1440)return(d/60|0)+"h ago";return(d/1440|0)+"d ago"}
  function aiGroup(t){var a=new Date();a.setHours(0,0,0,0);var n=Math.floor((a-t)/864e5)+(t>=a.getTime()?0:1);return t>=a.getTime()?"Today":n<=1?"Yesterday":n<=7?"Previous 7 days":"Older"}
  function aiHist(open){
    var P=$("ai-hist"),L=$("ai-hl");if(typeof open==="boolean")P.hidden=!open;else P.hidden=!P.hidden;if(P.hidden)return;
    L.innerHTML="";var last="";
    if(!AIH.length){L.appendChild(el("p","mv-note","No saved chats yet."));return}
    AIH.slice().sort(function(a,b){return b.at-a.at}).forEach(function(c){
      var g=aiGroup(c.at);if(g!==last){L.appendChild(el("h4","",g));last=g}
      var r=el("div","ai-hi"+(c.id===AIID?" on":"")),b=el("button"),x=el("button","del","\u00d7");
      b.type="button";b.appendChild(el("b","",c.title||"New chat"));b.appendChild(el("small","",aiAgo(c.at)+" \u00b7 "+c.msgs.length+" messages"));
      x.type="button";x.setAttribute("aria-label","Delete chat");
      b.onclick=function(){if(AIC)AIC.abort();AIID=c.id;AIM=c.msgs.map(function(m){return{role:m.role,content:m.content,model:m.model}});AIB=false;aiHSave();aiDraw();aiHist(AIHPIN&&innerWidth>=1100)};
      x.onclick=function(){AIH=AIH.filter(function(h){return h.id!==c.id});if(c.id===AIID){if(AIC)AIC.abort();AIID="";AIM=[];AIB=false;aiDraw()}aiHSave();aiHist(true)};
      r.appendChild(b);r.appendChild(x);L.appendChild(r)})}
  $("ai-hb").appendChild(icon("history"));
  var AIHPIN=true;
  $("ai-hb").onclick=function(e){e.stopPropagation();aiHist();AIHPIN=!$("ai-hist").hidden};
  document.addEventListener("click",function(e){if(!e.target.closest("#ai-hist")&&!(AIHPIN&&innerWidth>=1100))$("ai-hist").hidden=true});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!(AIHPIN&&innerWidth>=1100))$("ai-hist").hidden=true});
  $("ai-new").onclick=function(){if(AIC)AIC.abort();AIM=[];AIID="";AIB=false;aiHSave();aiDraw();if(!(AIHPIN&&innerWidth>=1100))$("ai-hist").hidden=true;else aiHist(true);$("ai-in").focus()};


  // ===== AI: Supabase edge function "sugar-ai" (forwards to Pollinations, free). The AI key lives in Supabase, never in this page. =====
  var AI_URL="https://eqybkywpiwqsnfgtclxp.supabase.co/functions/v1/swift-function";
  var AI_KEY="sb_publishable_z4jj2GlFz8o-wnT6-uYRQg_03g_2DiC";
  window.sugar.ai.provider=async function(messages,ctx){
    var r;try{r=await fetch(AI_URL,{method:"POST",signal:ctx.signal,headers:{"Content-Type":"application/json",apikey:AI_KEY},body:JSON.stringify({model:ctx.model,system:ctx.system||"",messages:messages})})}
    catch(e){if(e&&e.name==="AbortError")throw e;throw new Error("Couldn't reach the AI server. Check your connection and that the sugar-ai function is deployed.")}
    if(!r.ok){var t="",errorBody;try{errorBody=await r.json();t=errorBody.error;if(ctx.onUsage&&errorBody.quota)ctx.onUsage(null,errorBody.quota)}catch(e){}var er=new Error(t||"Request failed ("+r.status+")");er.status=r.status;er.retryAt=errorBody&&errorBody.retryAt;throw er}
    if(!/event-stream/.test(r.headers.get("content-type")||"")){var j=await r.json();if(ctx.onUsage)ctx.onUsage(j.usage,j.quota);if(j.error)throw new Error(typeof j.error==="string"?j.error:j.error.message);return j.choices[0].message.content}
    var rd=r.body.getReader(),td=new TextDecoder(),buf="",full="";
    for(;;){var x=await rd.read();if(x.done)break;buf+=td.decode(x.value,{stream:true});var ls=buf.split("\n");buf=ls.pop();
      for(var i=0;i<ls.length;i++){var l=ls[i].trim();if(l.indexOf("data:")!==0)continue;var d=l.slice(5).trim();if(d==="[DONE]")continue;
        try{var event=JSON.parse(d);if(event.usage&&ctx.onUsage)ctx.onUsage(event.usage,event.quota);var c=event.choices&&event.choices[0]&&event.choices[0].delta&&event.choices[0].delta.content;if(c){full+=c;ctx.onToken(c)}}catch(e){}}}
    return full};
  aiStatus();

  // ===== stats that feed the account page =====
  var STT={};try{STT=JSON.parse(localStorage.getItem("sugar:stats"))||{}}catch(e){}
  ["m","g","b","s"].forEach(function(k){STT[k]=STT[k]||{}});STT.min=STT.min||0;STT.c=STT.c||0;STT.t0=STT.t0||Date.now();
  function stSave(){try{localStorage.setItem("sugar:stats",JSON.stringify(STT))}catch(e){}}
  var _ss=window.sugar.set;
  window.sugar.set=function(k,d){try{var m={watch:"m",game:"g",book:"b",music:"s"}[k];if(m&&d){var key=k==="music"?(d.art||d.title):d.title;if(key&&!STT[m][key]){STT[m][key]=Date.now();stSave()}}}catch(e){}return _ss.apply(this,arguments)};
  setInterval(function(){if(!document.hidden){STT.min++;stSave()}},60000);
  window.sugarStats={get:function(){return STT},set:function(o){STT=o;["m","g","b","s"].forEach(function(k){STT[k]=STT[k]||{}});stSave()}};


  // ===== casino v2 (play coins only, nothing real) =====
  (function () {
    "use strict";
    var root = document.getElementById("cz-root");
    if (!root) return;
    function E(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
    function T(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
    function rnd() { var a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; }
    function ri(n) { return Math.floor(rnd() * n); }
    function fmt(n) { return Math.round(n).toLocaleString(); }
    function wait(ms) { return new Promise(function (r) { tm(r, ms); }); }
    var timers = [];
    function tm(f, ms) { var id = setTimeout(function () { timers = timers.filter(function (x) { return x !== id; }); f(); }, ms); timers.push(id); return id; }
    function clearTimers() { timers.forEach(clearTimeout); timers = []; }
    function active() { return document.body.dataset.page === "casino" && !document.hidden; }
    function ls(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }

    // ---------- state ----------
    var coins = +(localStorage.getItem("sugar:coins") || 1000); if (!isFinite(coins)) coins = 1000;
    var CDAY = +(localStorage.getItem("sugar:coinday") || 0);
    var S = Object.assign({ wag: 0, won: 0, rounds: 0, wins: 0, best: 0, streak: 0, bestStreak: 0, net: 0, snd: 1, bet: 50, ds: 0, game: "slots", hist: [] }, ls("sugar:casino", {}));
    var sess = 0, shown = coins, balAnim = 0;
    function save() { try { localStorage.setItem("sugar:coins", coins); localStorage.setItem("sugar:casino", JSON.stringify(S)); } catch (e) {} }
    var COIN = '<i class="cz-coin"></i>';
    var RANKS = [["Bronze", 0, "#d89a6a"], ["Silver", 5000, "#cfd8e6"], ["Gold", 25000, "#ffd166"], ["Platinum", 100000, "#8fe3ff"], ["Diamond", 500000, "#b18cff"]];
    function rankOf() { var r = 0; RANKS.forEach(function (x, i) { if (S.wag >= x[1]) r = i; }); return r; }

    // ---------- sound ----------
    var AC = null;
    function ac() { if (!S.snd) return null; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); return AC; } catch (e) { return null; } }
    function tone(f, d, type, vol, when, slide) {
      var a = ac(); if (!a) return; var t = a.currentTime + (when || 0), o = a.createOscillator(), g = a.createGain();
      o.type = type || "sine"; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol || .06, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + .03);
    }
    var sfx = {
      click: function () { tone(520, .06, "triangle", .05); },
      tick: function () { tone(1100, .025, "square", .02); },
      chip: function () { tone(330, .05, "triangle", .06); tone(660, .06, "triangle", .04, .035); },
      card: function () { tone(220, .08, "sawtooth", .025, 0, 90); },
      stop: function () { tone(180, .1, "triangle", .08, 0, 120); },
      win: function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, .2, "triangle", .06, i * .08); }); },
      big: function () { [523, 659, 784, 1046, 1318, 1568, 2093].forEach(function (f, i) { tone(f, .3, "triangle", .07, i * .09); }); },
      lose: function () { tone(220, .3, "sawtooth", .05, 0, 110); },
      boom: function () { tone(140, .5, "sawtooth", .1, 0, 38); tone(90, .6, "square", .05, 0, 30); },
      coin: function () { tone(1200, .07, "square", .035); tone(1700, .12, "square", .035, .07); }
    };

    // ---------- chrome ----------
    root.innerHTML = "";
    var wrap = E("div", "cz"), top = E("div", "cz-top"), lobby = E("div", "cz-lobby"), grid = E("div", "cz-grid"),
      stageBox = E("div", "cz-stage glass"), play = E("div", "cz-play"), betbar = E("div", "cz-bet"), msgEl = T("p", "cz-msg"), side = E("div", "cz-side");
    msgEl.setAttribute("aria-live", "polite");
    var fx = E("canvas", "cz-fx"); fx.setAttribute("aria-hidden", "true");

    var rankEl = E("div", "cz-rank glass"), dailyB = T("button", "btn", ""), refillB = T("button", "btn", "Refill"), sndB = T("button", "btn cz-snd", "");
    dailyB.type = refillB.type = sndB.type = "button";
    top.appendChild(rankEl); top.appendChild(dailyB); top.appendChild(refillB); top.appendChild(sndB);

    stageBox.appendChild(play); stageBox.appendChild(betbar); stageBox.appendChild(msgEl);
    grid.appendChild(stageBox); grid.appendChild(side);
    wrap.appendChild(top); wrap.appendChild(lobby); wrap.appendChild(grid); wrap.appendChild(fx);
    root.appendChild(wrap);

    function msg(t, k) { msgEl.textContent = t || ""; msgEl.className = "cz-msg" + (k === 1 ? " win" : k === 0 ? " lose" : ""); }
    function setBal() {
      var el = document.getElementById("cz-bal"); if (!el) return; cancelAnimationFrame(balAnim);
      var from = shown, to = coins, t0 = performance.now(), d = Math.min(900, 220 + Math.abs(to - from) * .4);
      (function f(t) { var p = Math.min(1, (t - t0) / d); shown = from + (to - from) * (1 - Math.pow(1 - p, 3)); el.textContent = fmt(shown); if (p < 1) balAnim = requestAnimationFrame(f); else el.textContent = fmt(to); })(t0);
    }
    function drawRank() {
      var i = rankOf(), r = RANKS[i], n = RANKS[i + 1], p = n ? (S.wag - r[1]) / (n[1] - r[1]) : 1;
      rankEl.innerHTML = '<span class="cz-rk" style="--rc:' + r[2] + '"><svg viewBox="0 0 24 24"><use href="#i-crown"/></svg></span><div><b>' + r[0] + '</b><small>' + (n ? fmt(n[1] - S.wag) + " to " + n[0] : "Top rank") + '</small><i class="cz-pb"><u style="width:' + Math.max(3, Math.min(100, p * 100)) + '%;background:' + r[2] + '"></u></i></div>';
    }
    function drawDaily() {
      var left = 864e5 - (Date.now() - CDAY), ok = left <= 0, st = Date.now() - CDAY < 1728e5 ? S.ds : 0;
      dailyB.innerHTML = COIN + (ok ? "Daily bonus +" + (500 + Math.min(st, 6) * 100) : "Next bonus in " + Math.ceil(left / 36e5) + "h");
      dailyB.classList.toggle("pri", ok); dailyB.title = "Streak: " + st + " day" + (st === 1 ? "" : "s");
    }
    function drawSnd() { sndB.textContent = S.snd ? "Sound on" : "Sound off"; sndB.setAttribute("aria-pressed", S.snd ? "true" : "false"); }
    dailyB.onclick = function () {
      var n = Date.now(); if (n - CDAY < 864e5) { msg("Come back in " + Math.ceil((864e5 - (n - CDAY)) / 36e5) + "h for the next bonus."); return; }
      S.ds = n - CDAY < 1728e5 ? S.ds + 1 : 1; var amt = 500 + Math.min(S.ds - 1, 6) * 100; CDAY = n;
      try { localStorage.setItem("sugar:coinday", n); } catch (e) {}
      give(amt); sfx.coin(); msg("+" + fmt(amt) + " coins · " + S.ds + " day streak", 1); drawDaily(); save(); sparkle(dailyB);
    };
    refillB.onclick = function () { if (coins < 10) { give(250 - coins); sfx.coin(); msg("Refilled to 250 coins.", 1); } else msg("Refills are for when you're nearly out."); };
    sndB.onclick = function () { S.snd = S.snd ? 0 : 1; save(); drawSnd(); sfx.click(); };

    // ---------- money ----------
    function give(n) { coins += n; save(); setBal(); }
    function take(n) { coins -= n; S.wag += n; save(); setBal(); drawRank(); }
    function hold(n) { coins -= n; setBal(); }       // chips on a table: not wagered until the spin
    function unhold(n) { coins += n; setBal(); }
    function afford(n) { if (n < 1) { msg("Place a bet first."); return false; } if (coins < n) { msg(coins < 1 ? "You're out of coins. Claim the daily bonus or refill." : "Not enough coins for that.", 0); return false; } return true; }

    var HIST = ls("sugar:casinohist", []);
    function done(game, staked, paid) {
      if (paid > 0) give(paid);
      var net = paid - staked; S.rounds++; S.won += paid; S.net += net; sess += net;
      if (net > 0) { S.wins++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak); S.best = Math.max(S.best, net); } else if (net < 0) S.streak = 0;
      HIST.unshift({ g: game, n: net }); HIST.length = Math.min(HIST.length, 12);
      try { localStorage.setItem("sugar:casinohist", JSON.stringify(HIST)); } catch (e) {}
      try { if (window.sugarStats) { var st = window.sugarStats.get(); st.c = (st.c || 0) + 1; window.sugarStats.set(st); } } catch (e) {}
      save(); drawSide(); drawRank();
      if (net >= 500 && net >= staked * 8) bigWin(net, net >= staked * 40 ? "JACKPOT" : "BIG WIN");
      return net;
    }

    // ---------- effects ----------
    var parts = [], fxRun = 0;
    function fxLoop() {
      var c = fx.getContext("2d"), w = innerWidth, h = innerHeight; if (fx.width !== w) fx.width = w; if (fx.height !== h) fx.height = h; c.clearRect(0, 0, w, h);
      parts = parts.filter(function (p) { return p.y < h + 40 && p.life > 0; });
      parts.forEach(function (p) {
        p.vy += .32; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life--; c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.globalAlpha = Math.min(1, p.life / 25);
        c.fillStyle = p.c; if (p.coin) { c.beginPath(); c.ellipse(0, 0, p.s, p.s * Math.abs(Math.cos(p.r * 2)) + .5, 0, 0, 6.3); c.fill(); } else c.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); c.restore();
      });
      if (parts.length) fxRun = requestAnimationFrame(fxLoop); else { fxRun = 0; c.clearRect(0, 0, w, h); }
    }
    function confetti(x, y, n, coin) {
      var cols = ["#ffd166", "#ffe27a", "#d4efff", "#7cd8ff", "#b18cff", "#ff8a9b", "#6bffb0"];
      for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + (rnd() - .5) * 2.2, v = 6 + rnd() * 11; parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd() * 6, vr: (rnd() - .5) * .4, s: 5 + rnd() * 6, c: coin ? "#ffd166" : cols[ri(cols.length)], life: 90 + ri(70), coin: coin }); }
      if (!fxRun) fxRun = requestAnimationFrame(fxLoop);
    }
    function sparkle(el) { var r = el.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, 26, true); }
    function bigWin(net, label) {
      sfx.big(); var b = E("div", "cz-big", "<small>" + label + "</small><b>+" + fmt(net) + "</b>"); wrap.appendChild(b);
      var r = stageBox.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height * .55, 110, false); confetti(r.left + r.width / 2, r.top + r.height * .55, 50, true);
      setTimeout(function () { b.classList.add("out"); setTimeout(function () { b.remove(); }, 600); }, 2300);
    }
    function countTo(el, to, ms, pre) { var t0 = performance.now(); (function f(t) { var p = Math.min(1, (t - t0) / ms); el.textContent = (pre || "") + fmt(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); })(t0); }

    // ---------- shared bet bar ----------
    var betLocked = false, betLabel = "Bet", betIn;
    function drawBet() {
      betbar.innerHTML = ""; var lab = T("span", "cz-bl", betLabel), chips = E("div", "cz-chips");
      [10, 25, 50, 100, 500, 1000].forEach(function (v) {
        var b = T("button", "cz-chip c" + (v < 50 ? 0 : v < 100 ? 1 : v < 500 ? 2 : v < 1000 ? 3 : 4), String(v)); b.type = "button"; b.disabled = betLocked;
        b.setAttribute("aria-pressed", S.bet === v ? "true" : "false"); b.onclick = function () { S.bet = v; save(); sfx.chip(); drawBet(); onBet(); }; chips.appendChild(b);
      });
      betIn = E("input", "cz-in"); betIn.type = "number"; betIn.min = 1; betIn.step = 1; betIn.value = S.bet; betIn.disabled = betLocked; betIn.setAttribute("aria-label", "Bet amount");
      betIn.onchange = function () { S.bet = Math.max(1, Math.min(Math.floor(+betIn.value || 1), Math.max(1, coins))); save(); drawBet(); onBet(); };
      function mini(t, f) { var b = T("button", "cz-mini", t); b.type = "button"; b.disabled = betLocked; b.onclick = function () { sfx.click(); S.bet = Math.max(1, Math.min(Math.floor(f(S.bet)), Math.max(1, coins))); save(); drawBet(); onBet(); }; return b; }
      betbar.appendChild(lab); betbar.appendChild(chips); betbar.appendChild(betIn);
      betbar.appendChild(mini("½", function (v) { return v / 2; })); betbar.appendChild(mini("2×", function (v) { return v * 2; })); betbar.appendChild(mini("Max", function () { return coins; }));
    }
    function lockBet(b) { betLocked = b; drawBet(); }
    var onBet = function () {};

    // ---------- side panel ----------
    function drawSide() {
      var wr = S.rounds ? Math.round(S.wins / S.rounds * 100) : 0;
      side.innerHTML = "";
      var c1 = E("div", "cz-card glass"), c2 = E("div", "cz-card glass");
      c1.innerHTML = '<h3>Session</h3><div class="cz-st"><div><small>Net</small><b class="' + (sess > 0 ? "up" : sess < 0 ? "dn" : "") + '">' + (sess > 0 ? "+" : "") + fmt(sess) + '</b></div><div><small>Rounds</small><b>' + fmt(S.rounds) + '</b></div><div><small>Win rate</small><b>' + wr + '%</b></div><div><small>Best win</small><b>' + fmt(S.best) + '</b></div><div><small>Streak</small><b>' + S.streak + '</b></div><div><small>Wagered</small><b>' + fmt(S.wag) + '</b></div></div>';
      c2.innerHTML = "<h3>Recent</h3>";
      var ul = E("ul", "cz-hist");
      if (!HIST.length) ul.appendChild(T("li", "cz-none", "Nothing yet. Place a bet."));
      HIST.slice(0, 8).forEach(function (h) { var li = E("li", h.n > 0 ? "up" : h.n < 0 ? "dn" : ""); li.innerHTML = "<span>" + (GM[h.g] ? GM[h.g].name : h.g) + "</span><b>" + (h.n > 0 ? "+" : "") + fmt(h.n) + "</b>"; ul.appendChild(li); });
      c2.appendChild(ul); side.appendChild(c1); side.appendChild(c2);
    }

    // =================================================================== SLOTS
    var SY = [["cherry", "#ff6b81", 9], ["citrus", "#ffd166", 14], ["bell", "#ffb86b", 22], ["star2", "#ffe27a", 45], ["crown", "#b18cff", 110], ["gem", "#7cd8ff", 275]];
    var STRIP = [0, 1, 2, 0, 3, 1, 0, 2, 1, 0, 4, 2, 0, 1, 3, 0, 2, 1, 0, 5, 1, 2, 0, 3], LINES = [[0, 0, 0], [1, 1, 1], [2, 2, 2], [0, 1, 2], [2, 1, 0]];
    function sym(i) { return '<svg viewBox="0 0 24 24" fill="none" stroke="' + SY[i][1] + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><use href="#i-' + SY[i][0] + '"/></svg>'; }
    function gSlots(st) {
      var stops = [ri(24), ri(24), ri(24)], busy = false, auto = 0, autoLeft = 0, dead = false;
      var machine = E("div", "cz-slot"), reels = E("div", "cz-reels"), ov = document.createElementNS("http://www.w3.org/2000/svg", "svg"), row = E("div", "cz-row"), spinB = T("button", "btn pri cz-go", "Spin"), autoB = T("button", "btn", "Auto: off");
      ov.setAttribute("class", "cz-lines"); spinB.type = autoB.type = "button";
      var rl = [0, 1, 2].map(function () { var r = E("div", "cz-rl"), s = E("div", "cz-st2"); r.appendChild(s); reels.appendChild(r); return { r: r, s: s }; });
      var pay = E("div", "cz-pay"); pay.innerHTML = SY.slice().reverse().map(function (s) { var i = SY.indexOf(s); return '<span>' + sym(i) + '<small>×' + s[2] + '</small></span>'; }).join("") + '<span class="pr"><small>5 lines · 2 cherries ×1</small></span>';
      machine.appendChild(reels); machine.appendChild(ov); st.appendChild(machine); st.appendChild(pay); row.appendChild(autoB); row.appendChild(spinB); st.appendChild(row);
      function win(i) { return [STRIP[(stops[i] + 23) % 24], STRIP[stops[i]], STRIP[(stops[i] + 1) % 24]]; }
      function paint(i) { rl[i].s.innerHTML = win(i).map(function (s) { return '<div class="cz-cell">' + sym(s) + '</div>'; }).join(""); rl[i].s.style.transition = "none"; rl[i].s.style.transform = "none"; rl[i].s.classList.remove("blur"); }
      [0, 1, 2].forEach(paint);
      function spinReel(i) {
        return new Promise(function (res) {
          var s = rl[i].s, cell = rl[i].r.clientHeight / 3, cur = win(i), n = 16 + i * 7, seq = cur.slice(), k;
          for (k = 0; k < n; k++) seq.push(STRIP[ri(24)]);
          stops[i] = ri(24); win(i).forEach(function (x) { seq.push(x); });
          s.innerHTML = seq.map(function (x) { return '<div class="cz-cell">' + sym(x) + '</div>'; }).join("");
          s.style.transition = "none"; s.style.transform = "translateY(0)"; void s.offsetHeight; s.classList.add("blur");
          var dur = 1.15 + i * .5; s.style.transition = "transform " + dur + "s cubic-bezier(.2,.85,.25,1.04)"; s.style.transform = "translateY(" + (-(seq.length - 3) * cell) + "px)";
          tm(function () { s.classList.remove("blur"); }, dur * 1000 - 260);
          tm(function () { sfx.stop(); paint(i); res(); }, dur * 1000 + 40);
        });
      }
      function evalSpin() {
        var w = [0, 1, 2].map(win), tot = 0, hits = [], mult = [];
        LINES.forEach(function (ln, li) {
          var s = ln.map(function (r, k) { return w[k][r]; });
          if (s[0] === s[1] && s[1] === s[2]) { tot += SY[s[0]][2]; hits.push([li, 3]); } else if (s[0] === 0 && s[1] === 0) { tot += 1; hits.push([li, 2]); }
        });
        return { tot: tot, hits: hits };
      }
      function drawLines(hits) {
        var W = machine.clientWidth, H = machine.clientHeight, cw = W / 3, ch = H / 3; ov.setAttribute("viewBox", "0 0 " + W + " " + H); ov.innerHTML = "";
        hits.forEach(function (h, idx) {
          var ln = LINES[h[0]], pts = ln.map(function (r, k) { return (k * cw + cw / 2) + "," + (r * ch + ch / 2); });
          var p = document.createElementNS("http://www.w3.org/2000/svg", "polyline"); p.setAttribute("points", pts.join(" ")); p.setAttribute("class", "wl"); p.style.animationDelay = idx * .12 + "s"; ov.appendChild(p);
          ln.forEach(function (r, k) { if (h[1] === 3 || k < 2) { var c = rl[k].s.children[r]; if (c) c.classList.add("hit"); } });
        });
      }
      function clearHits() { ov.innerHTML = ""; rl.forEach(function (r) { Array.prototype.forEach.call(r.s.children, function (c) { c.classList.remove("hit"); }); }); }
      function spin() {
        if (busy || dead) return; var bet = S.bet; if (!afford(bet)) { auto = autoLeft = 0; autoB.textContent = "Auto: off"; return; }
        busy = true; spinB.disabled = true; lockBet(true); take(bet); msg(""); clearHits(); sfx.click();
        for (var q = 0; q < 22; q++) tm(sfx.tick, q * 95);
        Promise.all([spinReel(0), spinReel(1), spinReel(2)]).then(function () {
          if (dead) return; var r = evalSpin(), paid = Math.round(bet / 5 * r.tot), net;
          drawLines(r.hits);
          if (paid > 0) {
            if (paid > bet) { sfx.win(); msg("", 1); msgEl.innerHTML = 'Won <b></b> coins' + (r.hits.length > 1 ? " · " + r.hits.length + " lines" : ""); msgEl.className = "cz-msg win"; countTo(msgEl.querySelector("b"), paid, 700); }
            else { sfx.coin(); msg("Small win: " + fmt(paid) + " coins back."); }
          } else { msg("No luck. Spin again?", 0); }
          net = done("slots", bet, paid); busy = false; spinB.disabled = false; lockBet(false);
          if (autoLeft > 0 && !dead) { autoLeft--; autoB.textContent = autoLeft ? "Auto: " + autoLeft : "Auto: off"; if (autoLeft && net < bet * 25) tm(spin, 700); else { auto = autoLeft = 0; autoB.textContent = "Auto: off"; } }
        });
      }
      spinB.onclick = spin;
      autoB.onclick = function () { if (busy) return; var o = [0, 10, 25, 50]; auto = o[(o.indexOf(auto) + 1) % 4]; autoLeft = auto; autoB.textContent = auto ? "Auto: " + auto : "Auto: off"; sfx.click(); if (auto) spin(); };
      return { busy: function () { return busy; }, destroy: function () { dead = true; } };
    }

    // =================================================================== BLACKJACK
    var SUITS = ["\u2660", "\u2665", "\u2666", "\u2663"], RK = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
    function gBJ(st) {
      var shoe = [], dealer = [], hands = [], cur = 0, live = false, reveal = false, dead = false, staked = 0;
      var dArea = E("div", "cz-bj-h"), pArea = E("div", "cz-bj-ps"), row = E("div", "cz-row"), dealB = T("button", "btn pri cz-go", "Deal"),
        hitB = T("button", "btn", "Hit"), stB = T("button", "btn", "Stand"), dbB = T("button", "btn", "Double"), spB = T("button", "btn", "Split");
      [dealB, hitB, stB, dbB, spB].forEach(function (b) { b.type = "button"; row.appendChild(b); });
      var felt = E("div", "cz-felt"); felt.appendChild(dArea); felt.appendChild(pArea); st.appendChild(felt); st.appendChild(row);
      var els = new WeakMap();
      function newShoe() { shoe = []; for (var d = 0; d < 6; d++) SUITS.forEach(function (s) { RK.forEach(function (r) { shoe.push({ r: r, s: s }); }); }); for (var i = shoe.length - 1; i > 0; i--) { var j = ri(i + 1), t = shoe[i]; shoe[i] = shoe[j]; shoe[j] = t; } }
      function draw1() { if (shoe.length < 20) newShoe(); return shoe.pop(); }
      function val(cs) { var t = 0, a = 0; cs.forEach(function (c) { if (c.r === "A") { a++; t += 11; } else t += "JQK".indexOf(c.r) > -1 || c.r === "10" ? 10 : +c.r; }); while (t > 21 && a) { t -= 10; a--; } return t; }
      function soft(cs) { var t = 0, a = 0; cs.forEach(function (c) { if (c.r === "A") { a++; t += 11; } else t += "JQK".indexOf(c.r) > -1 || c.r === "10" ? 10 : +c.r; }); while (t > 21 && a) { t -= 10; a--; } return a > 0; }
      function ten(c) { return c.r === "10" || "JQK".indexOf(c.r) > -1; }
      function cardEl(c) {
        var e = els.get(c); if (e) return e; e = E("div", "cz-pc deal" + (c.s === "\u2665" || c.s === "\u2666" ? " red" : ""));
        e.innerHTML = '<div class="in"><div class="f"><b>' + c.r + '</b><span>' + c.s + '</span><em>' + c.s + '</em></div><div class="b"></div></div>'; els.set(c, e); sfx.card(); return e;
      }
      function layout(box, cs, hideSecond) {
        cs.forEach(function (c, i) { var e = cardEl(c); if (e.parentNode !== box) box.appendChild(e); e.classList.toggle("up", !(hideSecond && i === 1)); e.style.setProperty("--i", i); });
        Array.prototype.slice.call(box.children).forEach(function (e) { if (e.className.indexOf("cz-pc") > -1 && !cs.some(function (c) { return els.get(c) === e; })) e.remove(); });
      }
      function render() {
        layout(dArea, dealer, !reveal && dealer.length > 1); dArea.setAttribute("data-t", dealer.length ? (reveal ? "Dealer " + val(dealer) : "Dealer") : "");
        while (pArea.children.length > hands.length) pArea.lastChild.remove();
        hands.forEach(function (h, i) {
          var box = pArea.children[i]; if (!box) { box = E("div", "cz-bj-h"); pArea.appendChild(box); }
          layout(box, h.c, false); box.classList.toggle("cur", live && i === cur && hands.length > 1);
          var v = val(h.c); box.setAttribute("data-t", (hands.length > 1 ? "Hand " + (i + 1) + " · " : "You ") + v + (soft(h.c) && v < 21 ? " soft" : "") + (h.bet !== S.bet && hands.length === 1 ? " · bet " + fmt(h.bet) : "") + (h.res ? " · " + h.res : ""));
        });
        if (!hands.length) pArea.innerHTML = "";
        var h = hands[cur], two = live && h && h.c.length === 2;
        dealB.style.display = live ? "none" : ""; [hitB, stB].forEach(function (b) { b.style.display = live ? "" : "none"; });
        dbB.style.display = live ? "" : "none"; spB.style.display = live ? "" : "none";
        if (live && h) { dbB.disabled = !(two && coins >= h.bet); spB.disabled = !(two && hands.length === 1 && coins >= h.bet && (h.c[0].r === h.c[1].r || (ten(h.c[0]) && ten(h.c[1])))); }
      }
      function next() { if (cur < hands.length - 1) { cur++; var h = hands[cur]; if (h.c.length === 1) { h.c.push(draw1()); sfx.card(); } render(); if (val(h.c) === 21) tm(next, 500); } else finish(); }
      function dealerPlay() {
        live = false; reveal = true; render(); var need = hands.some(function (h) { return !h.bust && !h.bj; });
        (function step() {
          if (dead) return; if (need && val(dealer) < 17) { dealer.push(draw1()); render(); tm(step, 650); } else tm(payout, 450);
        })();
      }
      function payout() {
        var dv = val(dealer), paid = 0, bjD = dealer.length === 2 && dv === 21, lines = [];
        hands.forEach(function (h) {
          var pv = val(h.c), p = 0;
          if (h.bust) h.res = "bust"; else if (h.bj) { if (bjD) { p = h.bet; h.res = "push"; } else { p = Math.round(h.bet * 2.5); h.res = "blackjack"; } }
          else if (bjD) h.res = "lose"; else if (dv > 21 || pv > dv) { p = h.bet * 2; h.res = "win"; } else if (pv === dv) { p = h.bet; h.res = "push"; } else h.res = "lose";
          paid += p;
        });
        render(); var net = done("blackjack", staked, paid);
        if (net > 0) { sfx.win(); msg((hands.some(function (h) { return h.res === "blackjack"; }) ? "Blackjack! " : "") + "You won " + fmt(net) + " coins.", 1); }
        else if (net === 0) msg("Push. Bet returned.");
        else { sfx.lose(); msg(hands.every(function (h) { return h.bust; }) ? "Bust! You lost " + fmt(-net) + "." : "Dealer wins. You lost " + fmt(-net) + ".", 0); }
        lockBet(false); render();
      }
      function finish() {
        if (hands.every(function (h) { return h.bust; })) { live = false; reveal = true; render(); tm(payout, 350); } else dealerPlay();
      }
      dealB.onclick = function () {
        if (live || dead) return; var bet = S.bet; if (!afford(bet)) return; take(bet); staked = bet; lockBet(true); sfx.click(); msg("");
        if (shoe.length < 80) newShoe(); els = new WeakMap(); dArea.innerHTML = ""; pArea.innerHTML = "";
        dealer = [draw1(), draw1()]; hands = [{ c: [draw1(), draw1()], bet: bet }]; cur = 0; live = true; reveal = false; render();
        var pbj = val(hands[0].c) === 21, dp = dealer[0].r === "A" || ten(dealer[0]), dbj = dp && val(dealer) === 21;
        if (pbj) hands[0].bj = true;
        if (pbj || dbj) { tm(function () { reveal = true; live = false; render(); tm(payout, 600); }, 700); }
      };
      hitB.onclick = function () { if (!live) return; var h = hands[cur]; h.c.push(draw1()); sfx.click(); if (val(h.c) > 21) { h.bust = true; h.res = "bust"; render(); tm(next, 500); } else if (val(h.c) === 21) { render(); tm(next, 400); } else render(); };
      stB.onclick = function () { if (!live) return; sfx.click(); next(); };
      dbB.onclick = function () { if (!live) return; var h = hands[cur]; if (coins < h.bet) return; take(h.bet); staked += h.bet; h.bet *= 2; h.c.push(draw1()); sfx.chip(); if (val(h.c) > 21) { h.bust = true; } render(); tm(next, 600); };
      spB.onclick = function () {
        if (!live) return; var h = hands[0]; if (coins < h.bet) return; take(h.bet); staked += h.bet; sfx.chip();
        var a = h.c[0], b = h.c[1], aces = a.r === "A"; hands = [{ c: [a, draw1()], bet: h.bet }, { c: [b], bet: h.bet }]; cur = 0; render();
        if (aces) tm(function () { cur = 1; hands[1].c.push(draw1()); sfx.card(); render(); tm(finish, 700); }, 500); else if (val(hands[0].c) === 21) tm(next, 500);
      };
      render();
      return { busy: function () { return live; }, destroy: function () { dead = true; } };
    }

    // =================================================================== ROULETTE
    var WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26],
      REDS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
    function rcol(n) { return n === 0 ? "g" : REDS.indexOf(n) > -1 ? "r" : "b"; }
    function gRoulette(st) {
      var bets = {}, stack = [], last = null, busy = false, dead = false, ang = 0, ballA = -Math.PI / 2, ballR = 1, res = null, raf = 0;
      var layout = E("div", "cz-rou"), wheelBox = E("div", "cz-wheel"), cv = E("canvas"), center = E("div", "cz-wc"), table = E("div", "cz-rt"), hist = E("div", "cz-rh"), row = E("div", "cz-row"),
        spinB = T("button", "btn pri cz-go", "Spin"), undoB = T("button", "btn", "Undo"), clrB = T("button", "btn", "Clear"), reB = T("button", "btn", "Rebet");
      [reB, undoB, clrB, spinB].forEach(function (b) { b.type = "button"; row.appendChild(b); });
      wheelBox.appendChild(cv); wheelBox.appendChild(center); layout.appendChild(wheelBox); layout.appendChild(table); st.appendChild(layout); st.appendChild(hist); st.appendChild(row);
      var cells = {};
      function cell(key, cls, txt, area) {
        var b = T("button", "cz-rc " + cls, txt); b.type = "button"; b.style.gridArea = area; b.dataset.k = key; b.onclick = function () { place(key); };
        b.oncontextmenu = function (e) { e.preventDefault(); removeOne(key); }; table.appendChild(b); cells[key] = b; return b;
      }
      var z = cell("n:0", "g", "0", "1 / 1 / 4 / 2");
      for (var n = 1; n <= 36; n++) { var c = (n - 1) % 3, r2 = Math.floor((n - 1) / 3); cell("n:" + n, rcol(n), String(n), (3 - c) + " / " + (r2 + 2) + " / " + (4 - c) + " / " + (r2 + 3)); }
      [3, 2, 1].forEach(function (k, i) { cell("col:" + k, "o", "2:1", (i + 1) + " / 14 / " + (i + 2) + " / 15"); });
      [["dz:1", "1st 12"], ["dz:2", "2nd 12"], ["dz:3", "3rd 12"]].forEach(function (d, i) { cell(d[0], "o", d[1], "4 / " + (2 + i * 4) + " / 5 / " + (6 + i * 4)); });
      [["hl:l", "1-18", "o"], ["eo:e", "Even", "o"], ["rb:r", "", "o rd"], ["rb:b", "", "o bk"], ["eo:o", "Odd", "o"], ["hl:h", "19-36", "o"]].forEach(function (d, i) { var b = cell(d[0], d[2], d[1], "5 / " + (2 + i * 2) + " / 6 / " + (4 + i * 2)); if (!d[1]) b.innerHTML = '<span class="dm"></span>'; });
      function amtOf(k) { return bets[k] || 0; }
      function total() { var t = 0; for (var k in bets) t += bets[k]; return t; }
      function paintChips() {
        for (var k in cells) { var b = cells[k], a = amtOf(k), ch = b.querySelector(".rch"); if (a) { if (!ch) { ch = E("i", "rch"); b.appendChild(ch); } ch.textContent = a >= 1000 ? (a / 1000).toFixed(a % 1000 ? 1 : 0) + "k" : a; ch.className = "rch c" + (a < 50 ? 0 : a < 100 ? 1 : a < 500 ? 2 : a < 1000 ? 3 : 4); } else if (ch) ch.remove(); }
        spinB.disabled = busy || !total(); undoB.disabled = clrB.disabled = busy || !stack.length; reB.disabled = busy || !last || total() > 0;
      }
      function place(k) { if (busy) return; var v = S.bet; if (!afford(v)) return; hold(v); bets[k] = amtOf(k) + v; stack.push([k, v]); sfx.chip(); paintChips(); msg(fmt(total()) + " on the table"); }
      function removeOne(k) { if (busy) return; for (var i = stack.length - 1; i >= 0; i--) if (stack[i][0] === k) { var v = stack[i][1]; stack.splice(i, 1); bets[k] -= v; if (!bets[k]) delete bets[k]; unhold(v); sfx.click(); break; } paintChips(); }
      undoB.onclick = function () { if (busy || !stack.length) return; var s = stack.pop(); bets[s[0]] -= s[1]; if (!bets[s[0]]) delete bets[s[0]]; unhold(s[1]); sfx.click(); paintChips(); };
      clrB.onclick = function () { if (busy) return; unhold(total()); bets = {}; stack = []; sfx.click(); paintChips(); msg(""); };
      reB.onclick = function () { if (busy || !last) return; var t = last.reduce(function (a, s) { return a + s[1]; }, 0); if (!afford(t)) return; hold(t); last.forEach(function (s) { bets[s[0]] = amtOf(s[0]) + s[1]; stack.push([s[0], s[1]]); }); sfx.chip(); paintChips(); };
      // wheel drawing
      var SZ = 280;
      function drawWheel() {
        var d = Math.min(devicePixelRatio || 1, 2); cv.width = cv.height = SZ * d; cv.style.width = cv.style.height = SZ + "px"; var c = cv.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, SZ, SZ);
        var cx = SZ / 2, R = SZ / 2 - 4, step = Math.PI * 2 / 37, i;
        c.save(); c.translate(cx, cx); c.rotate(ang);
        var g = c.createRadialGradient(0, 0, R * .5, 0, 0, R); g.addColorStop(0, "#1a2336"); g.addColorStop(1, "#0d1422"); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
        for (i = 0; i < 37; i++) {
          var a0 = -Math.PI / 2 + i * step, n = WHEEL[i], k = rcol(n); c.beginPath(); c.moveTo(Math.cos(a0) * R * .62, Math.sin(a0) * R * .62); c.arc(0, 0, R * .92, a0, a0 + step); c.arc(0, 0, R * .62, a0 + step, a0, true); c.closePath();
          c.fillStyle = k === "g" ? "#16a26b" : k === "r" ? "#d6334b" : "#171e2e"; c.fill(); c.strokeStyle = "rgba(255,255,255,.14)"; c.lineWidth = 1; c.stroke();
          c.save(); c.rotate(a0 + step / 2 + Math.PI / 2); c.fillStyle = "#eaf8ff"; c.font = "700 10px Manrope, system-ui"; c.textAlign = "center"; c.fillText(n, 0, -R * .79); c.restore();
        }
        c.beginPath(); c.arc(0, 0, R * .93, 0, 7); c.strokeStyle = "rgba(212,239,255,.45)"; c.lineWidth = 3; c.stroke();
        c.beginPath(); c.arc(0, 0, R * .6, 0, 7); c.fillStyle = "#0b1220"; c.fill(); c.strokeStyle = "rgba(212,239,255,.35)"; c.lineWidth = 2; c.stroke();
        for (i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.fillStyle = "rgba(212,239,255,.5)"; c.fillRect(-2, -R * .5, 4, R * .5); }
        c.beginPath(); c.arc(0, 0, 14, 0, 7); c.fillStyle = "#d4efff"; c.fill(); c.restore();
        var bx = cx + Math.cos(ballA) * R * ballR, by = cx + Math.sin(ballA) * R * ballR; c.beginPath(); c.arc(bx, by, 6, 0, 7); c.fillStyle = "#fff"; c.shadowColor = "#fff"; c.shadowBlur = 10; c.fill(); c.shadowBlur = 0;
        c.beginPath(); c.moveTo(cx - 8, 0); c.lineTo(cx + 8, 0); c.lineTo(cx, 14); c.closePath(); c.fillStyle = "#ffd166"; c.fill();
      }
      function histDraw() { hist.innerHTML = ""; (S.rh || []).slice(0, 14).forEach(function (n) { hist.appendChild(T("i", "rn " + rcol(n), String(n))); }); }
      function ease(p, e) { return 1 - Math.pow(1 - p, e); }
      function spin() {
        if (busy || dead || !total()) return; busy = true; var t = total(); S.wag += t; save(); drawRank(); lockBet(true); paintChips(); msg("No more bets…"); sfx.click();
        last = stack.map(function (s) { return s.slice(); }); center.className = "cz-wc"; center.textContent = "";
        var pick = ri(37), idx = WHEEL.indexOf(pick), step = Math.PI * 2 / 37, a0 = ang, target = -(idx + .5) * step, m = Math.ceil((a0 + 6 * Math.PI - target) / (Math.PI * 2)), af = target + m * Math.PI * 2,
          b0 = ballA, bf = -Math.PI / 2 - Math.PI * 2 * 6, dur = 5200, t0 = performance.now(), lastTick = -1;
        (function f(now) {
          if (dead) return; var p = Math.min(1, (now - t0) / dur); ang = a0 + (af - a0) * ease(p, 4); ballA = b0 + (bf - b0) * ease(p, 3);
          var q = Math.max(0, (p - .62) / .38); ballR = .86 - .0 - (.86 - .76) * (q * q * (3 - 2 * q)) + (p < .62 ? .04 * Math.sin(p * 50) * (1 - p) : 0);
          var tk = Math.floor(((ballA - ang) % (Math.PI * 2)) / step); if (tk !== lastTick && p > .35 && p < .97) { lastTick = tk; sfx.tick(); }
          drawWheel(); if (p < 1) raf = requestAnimationFrame(f); else finishSpin(pick, t);
        })(t0);
      }
      function finishSpin(n, t) {
        var paid = 0;
        for (var k in bets) {
          var a = bets[k], p = k.split(":"), v = p[1], w = false, mult = 2;
          if (p[0] === "n") { w = +v === n; mult = 36; } else if (p[0] === "dz") { w = n > 0 && Math.ceil(n / 12) === +v; mult = 3; } else if (p[0] === "col") { w = n > 0 && (n - 1) % 3 === +v - 1; mult = 3; }
          else if (p[0] === "hl") w = n > 0 && (v === "l" ? n <= 18 : n >= 19); else if (p[0] === "eo") w = n > 0 && (v === "e" ? n % 2 === 0 : n % 2 === 1); else if (p[0] === "rb") w = n > 0 && rcol(n) === v;
          if (w) paid += a * mult;
        }
        busy = false; res = n; center.className = "cz-wc show " + rcol(n); center.textContent = n; S.rh = [n].concat(S.rh || []).slice(0, 14); histDraw();
        bets = {}; stack = []; var net = done("roulette", t, paid); lockBet(false); paintChips(); sfx.stop();
        if (paid > t) { sfx.win(); msg(n + " " + (rcol(n) === "r" ? "red" : rcol(n) === "b" ? "black" : "green") + ". You won " + fmt(net) + " coins.", 1); } else if (paid === t && t) { msg(n + ". Bets returned."); } else { sfx.lose(); msg(n + " " + (rcol(n) === "r" ? "red" : rcol(n) === "b" ? "black" : "green") + ". " + (paid ? "Lost " + fmt(-net) + "." : "No win."), 0); }
        Object.keys(cells).forEach(function (k2) { cells[k2].classList.remove("lit"); }); cells["n:" + n].classList.add("lit"); tm(function () { cells["n:" + n].classList.remove("lit"); }, 3500);
      }
      spinB.onclick = spin; histDraw(); drawWheel(); paintChips();
      return {
        busy: function () { return busy; },
        destroy: function () { dead = true; cancelAnimationFrame(raf); if (!busy) unhold(total()); betLabel = "Bet"; }
      };
    }

    // =================================================================== CRASH
    function gCrash(st) {
      var phase = "idle", bet = 0, m = 1, tcur = 0, crashAt = 1, cash = 0, dead = false, raf = 0, last = 0, cd = 0, auto = 2;
      var box = E("div", "cz-cr"), cv = E("canvas"), big = E("div", "cz-crm", "1.00×"), sub = E("div", "cz-crs", "Place a bet to launch"), hist = E("div", "cz-rh"), row = E("div", "cz-row"),
        go = T("button", "btn pri cz-go", "Launch"), ai = E("input", "cz-in"), al = T("label", "cz-al", "Auto cash out ×");
      ai.type = "number"; ai.min = 1.1; ai.step = .1; ai.value = auto; ai.setAttribute("aria-label", "Auto cash out multiplier"); al.appendChild(ai); go.type = "button";
      box.appendChild(cv); box.appendChild(big); box.appendChild(sub); st.appendChild(box); st.appendChild(hist); row.appendChild(al); row.appendChild(go); st.appendChild(row);
      function histDraw() { hist.innerHTML = ""; (S.ch || []).slice(0, 12).forEach(function (x) { hist.appendChild(T("i", "rn cx " + (x >= 2 ? "hi" : "lo"), x.toFixed(2) + "×")); }); }
      function pts() { var a = []; for (var tt = 0; tt <= tcur; tt += Math.max(.04, tcur / 140)) a.push([tt, Math.exp(.13 * tt)]); a.push([tcur, m]); return a; }
      function draw(crashed) {
        var W = box.clientWidth, H = box.clientHeight; if (!W || !H) return; var d = Math.min(devicePixelRatio || 1, 2); if (cv.width !== W * d) { cv.width = W * d; cv.height = H * d; } var c = cv.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
        var tx = Math.max(10, tcur * 1.15), my = Math.max(2, m * 1.2), pad = 26, X = function (t) { return pad + (t / tx) * (W - pad * 2); }, Y = function (v) { return H - pad - ((v - 1) / (my - 1)) * (H - pad * 2); };
        c.strokeStyle = "rgba(255,255,255,.07)"; c.lineWidth = 1; c.fillStyle = "rgba(220,240,255,.45)"; c.font = "700 11px Manrope, system-ui";
        for (var gv = 1; gv <= my; gv += Math.max(1, Math.round((my - 1) / 5))) { var y = Y(gv); c.beginPath(); c.moveTo(pad, y); c.lineTo(W - pad, y); c.stroke(); c.fillText(gv.toFixed(0) + "×", 4, y - 3); }
        var p = pts(); if (p.length > 1) {
          var col = crashed ? "#ff6b81" : "#d4efff"; c.beginPath(); p.forEach(function (q, i) { i ? c.lineTo(X(q[0]), Y(q[1])) : c.moveTo(X(q[0]), Y(q[1])); });
          var lg = c.createLinearGradient(0, 0, 0, H); c.save(); c.lineTo(X(tcur), H - pad); c.lineTo(X(0), H - pad); c.closePath(); lg.addColorStop(0, crashed ? "rgba(255,107,129,.35)" : "rgba(212,239,255,.3)"); lg.addColorStop(1, "rgba(212,239,255,0)"); c.fillStyle = lg; c.fill(); c.restore();
          c.beginPath(); p.forEach(function (q, i) { i ? c.lineTo(X(q[0]), Y(q[1])) : c.moveTo(X(q[0]), Y(q[1])); }); c.strokeStyle = col; c.lineWidth = 4; c.lineCap = "round"; c.lineJoin = "round"; c.shadowColor = col; c.shadowBlur = 16; c.stroke(); c.shadowBlur = 0;
          var e = p[p.length - 1], pe = p[Math.max(0, p.length - 4)], ag = Math.atan2(Y(e[1]) - Y(pe[1]), X(e[0]) - X(pe[0])); c.save(); c.translate(X(e[0]), Y(e[1])); c.rotate(ag);
          if (crashed) { c.fillStyle = "#ff6b81"; for (var k = 0; k < 8; k++) { c.rotate(Math.PI / 4); c.fillRect(8, -2, 14, 4); } } else { c.fillStyle = "#fff"; c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -8); c.lineTo(-3, 0); c.lineTo(-8, 8); c.closePath(); c.fill(); }
          c.restore();
        }
      }
      function setBtn() { go.textContent = phase === "idle" ? "Launch" : phase === "count" ? "Starting…" : phase === "run" ? (cash ? "Cashed out" : "Cash out " + fmt(Math.floor(bet * m))) : "Launch"; go.disabled = phase === "count" || phase === "crashed" || (phase === "run" && !!cash); ai.disabled = phase !== "idle"; }
      function loop(now) {
        if (dead) return; var dt = Math.min(100, now - (last || now)); last = now;
        if (phase === "count") { if (active()) cd -= dt; sub.textContent = "Launching in " + Math.max(0, cd / 1000).toFixed(1) + "s"; if (cd <= 0) { phase = "run"; tcur = 0; m = 1; setBtn(); sub.textContent = ""; } }
        else if (phase === "run") {
          if (active()) tcur += dt / 1000; m = Math.exp(.13 * tcur);
          if (m >= crashAt) { m = crashAt; tcur = Math.log(crashAt) / .13; boom(); }
          else { big.textContent = m.toFixed(2) + "×"; var tgt = +ai.value; if (!cash && tgt >= 1.1 && m >= tgt) cashOut(); else if (!cash) setBtn(); }
        }
        draw(phase === "crashed"); raf = requestAnimationFrame(loop);
      }
      function boom() {
        phase = "crashed"; big.textContent = crashAt.toFixed(2) + "×"; big.classList.add("x"); sub.textContent = "Crashed!"; S.ch = [crashAt].concat(S.ch || []).slice(0, 12); histDraw(); save();
        if (!cash) { sfx.boom(); var net = done("crash", bet, 0); msg("Crashed at " + crashAt.toFixed(2) + "×. You lost " + fmt(bet) + ".", 0); } else sfx.stop();
        lockBet(false); setBtn(); tm(function () { if (dead) return; phase = "idle"; big.classList.remove("x"); big.textContent = "1.00×"; sub.textContent = "Place a bet to launch"; tcur = 0; m = 1; setBtn(); }, 2200);
      }
      function cashOut() { if (phase !== "run" || cash) return; cash = Math.floor(bet * m); sfx.win(); var net = done("crash", bet, cash); sub.textContent = "Cashed out at " + m.toFixed(2) + "×"; msg("Cashed out " + fmt(cash) + " coins (+" + fmt(net) + ")", net > 0 ? 1 : 0); setBtn(); }
      go.onclick = function () {
        if (phase === "run") { cashOut(); return; } if (phase !== "idle") return; bet = S.bet; if (!afford(bet)) return; take(bet); lockBet(true); sfx.click(); msg("");
        var u = rnd(); crashAt = Math.min(1000, Math.max(1, Math.floor(97 / (1 - u)) / 100)); cash = 0; phase = "count"; cd = 1600; tcur = 0; m = 1; big.textContent = "1.00×"; setBtn();
      };
      histDraw(); setBtn(); raf = requestAnimationFrame(function (t) { last = t; loop(t); });
      return { busy: function () { return phase === "run" || phase === "count"; }, destroy: function () { dead = true; cancelAnimationFrame(raf); } };
    }

    // =================================================================== MINES
    var BOMB = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="14" r="7"/><path d="M16 8l2.5-2.5M18 3v2M21 6h-2"/></svg>';
    function gMines(st) {
      var cnt = 3, mines = [], seen = {}, live = false, bet = 0, safe = 0, dead = false;
      var top2 = E("div", "cz-row cz-mrow"), seg = E("div", "cz-seg"), info = E("div", "cz-mi"), board = E("div", "cz-mines"), row = E("div", "cz-row"), go = T("button", "btn pri cz-go", "Start");
      go.type = "button"; [1, 3, 5, 10, 20].forEach(function (v) { var b = T("button", "", v + (v === 1 ? " mine" : " mines")); b.type = "button"; b.setAttribute("aria-pressed", v === cnt ? "true" : "false"); b.onclick = function () { if (live) return; cnt = v; sfx.click(); Array.prototype.forEach.call(seg.children, function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); upd(); }; seg.appendChild(b); });
      top2.appendChild(seg); st.appendChild(top2); st.appendChild(info); st.appendChild(board); row.appendChild(go); st.appendChild(row);
      var tiles = []; for (var i = 0; i < 25; i++) (function (i) { var b = E("button", "cz-tile"); b.type = "button"; b.setAttribute("aria-label", "Tile " + (i + 1)); b.onclick = function () { pick(i); }; board.appendChild(b); tiles.push(b); })(i);
      function mult(k) { var m = .97; for (var j = 0; j < k; j++) m *= (25 - j) / (25 - cnt - j); return m; }
      function upd() {
        var cur = mult(safe), nx = safe < 25 - cnt ? mult(safe + 1) : cur;
        info.innerHTML = live ? '<div><small>Gems</small><b>' + safe + '</b></div><div><small>Multiplier</small><b>' + cur.toFixed(2) + '×</b></div><div><small>Next</small><b>' + nx.toFixed(2) + '×</b></div><div><small>Cash out</small><b>' + fmt(bet * cur) + '</b></div>'
          : '<div><small>Mines</small><b>' + cnt + '</b></div><div><small>Gems to find</small><b>' + (25 - cnt) + '</b></div><div><small>Top multiplier</small><b>' + (mult(25 - cnt) >= 1000 ? fmt(mult(25 - cnt)) : mult(25 - cnt).toFixed(2)) + '×</b></div>';
        go.textContent = live ? (safe ? "Cash out " + fmt(Math.floor(bet * cur)) : "Pick a tile") : "Start"; go.disabled = live && !safe;
      }
      function reset() { tiles.forEach(function (t) { t.className = "cz-tile"; t.innerHTML = ""; t.disabled = true; }); }
      reset(); upd();
      function reveal(all) { tiles.forEach(function (t, i) { if (seen[i]) return; t.disabled = true; if (mines.indexOf(i) > -1) { t.className = "cz-tile mine fade"; t.innerHTML = BOMB; } else if (all) { t.className = "cz-tile gem fade"; t.innerHTML = sym(5); } }); }
      function pick(i) {
        if (!live || seen[i]) return; seen[i] = 1; var t = tiles[i];
        if (mines.indexOf(i) > -1) {
          live = false; t.className = "cz-tile mine pop"; t.innerHTML = BOMB; sfx.boom(); board.classList.add("shake"); tm(function () { board.classList.remove("shake"); }, 500); reveal(true);
          done("mines", bet, 0); msg("Boom! You lost " + fmt(bet) + ".", 0); lockBet(false); upd();
        } else {
          safe++; t.className = "cz-tile gem pop"; t.innerHTML = sym(5); t.disabled = true; sfx.coin(); upd();
          if (safe === 25 - cnt) cash();
        }
      }
      function cash() { if (!live || !safe) return; live = false; var p = Math.floor(bet * mult(safe)), net = done("mines", bet, p); reveal(true); sfx.win(); msg("Cashed out " + fmt(p) + " coins (+" + fmt(net) + ")", 1); lockBet(false); upd(); }
      go.onclick = function () {
        if (live) { cash(); return; } bet = S.bet; if (!afford(bet)) return; take(bet); lockBet(true); sfx.click(); msg(""); seen = {}; safe = 0; mines = [];
        while (mines.length < cnt) { var r = ri(25); if (mines.indexOf(r) < 0) mines.push(r); } live = true; reset(); tiles.forEach(function (t) { t.disabled = false; }); upd();
      };
      return { busy: function () { return live; }, destroy: function () { dead = true; } };
    }

    // =================================================================== DICE
    function gDice(st) {
      var target = 50, over = true, busy = false, dead = false;
      var big = E("div", "cz-dn", "50.00"), track = E("div", "cz-dt"), mark = E("i", "cz-dm"), slider = E("input", "cz-ds"), seg = E("div", "cz-seg"), info = E("div", "cz-mi"), row = E("div", "cz-row"), go = T("button", "btn pri cz-go", "Roll");
      go.type = "button"; slider.type = "range"; slider.min = 2; slider.max = 98; slider.step = 1; slider.value = target; slider.setAttribute("aria-label", "Target");
      [["Roll over", true], ["Roll under", false]].forEach(function (o) { var b = T("button", "", o[0]); b.type = "button"; b.setAttribute("aria-pressed", o[1] === over ? "true" : "false"); b.onclick = function () { if (busy) return; over = o[1]; sfx.click(); Array.prototype.forEach.call(seg.children, function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); upd(); }; seg.appendChild(b); });
      track.appendChild(mark); st.appendChild(big); st.appendChild(track); st.appendChild(slider); st.appendChild(seg); st.appendChild(info); row.appendChild(go); st.appendChild(row);
      function chance() { return over ? (9999 - target * 100) / 100 : target; }
      function mult() { return 98 / chance(); }
      function upd() {
        var c = chance(); track.style.setProperty("--t", target + "%"); track.className = "cz-dt " + (over ? "over" : "under");
        info.innerHTML = '<div><small>Multiplier</small><b>' + mult().toFixed(2) + '×</b></div><div><small>Win chance</small><b>' + c.toFixed(2) + '%</b></div><div><small>Payout</small><b>' + fmt(S.bet * mult()) + '</b></div>';
      }
      onBet = upd; slider.oninput = function () { target = +slider.value; if (!busy) sfx.tick(); upd(); };
      go.onclick = function () {
        if (busy || dead) return; var bet = S.bet; if (!afford(bet)) return; busy = true; go.disabled = slider.disabled = true; take(bet); lockBet(true); msg(""); sfx.click(); big.className = "cz-dn";
        var roll = ri(10000) / 100, t0 = performance.now(), lt = 0;
        (function f(now) {
          if (dead) return; var p = Math.min(1, (now - t0) / 1100);
          if (p < 1) { var fake = rnd() * 100; big.textContent = fake.toFixed(2); mark.style.left = fake + "%"; if (now - lt > 75) { sfx.tick(); lt = now; } requestAnimationFrame(f); }
          else {
            big.textContent = roll.toFixed(2); mark.style.left = roll + "%"; var w = over ? roll > target : roll < target, paid = w ? Math.floor(bet * mult()) : 0, net = done("dice", bet, paid);
            big.className = "cz-dn " + (w ? "win" : "lose"); if (w) { sfx.win(); msg("Rolled " + roll.toFixed(2) + ". You won " + fmt(net) + " coins!", 1); } else { sfx.lose(); msg("Rolled " + roll.toFixed(2) + ". You lost " + fmt(bet) + ".", 0); }
            busy = false; go.disabled = slider.disabled = false; lockBet(false);
          }
        })(t0);
      };
      upd(); return { busy: function () { return busy; }, destroy: function () { dead = true; onBet = function () {}; } };
    }

    // =================================================================== COIN FLIP
    function gFlip(st) {
      var streak = 0, bet = 0, pot = 0, busy = false, rot = 0, live = false, dead = false;
      var coin = E("div", "cz-cf"), ladder = E("div", "cz-lad"), row = E("div", "cz-row"), hB = T("button", "btn pri cz-go", "Heads"), tB = T("button", "btn pri cz-go", "Tails"), cB = T("button", "btn", "Cash out");
      coin.innerHTML = '<div class="cz-cfi"><div class="fh">' + sym(4).replace('stroke="#b18cff"', 'stroke="#5b3b00"') + '<small>Heads</small></div><div class="ft">' + sym(5).replace('stroke="#7cd8ff"', 'stroke="#0b1a2a"') + '<small>Tails</small></div></div>';
      [hB, tB, cB].forEach(function (b) { b.type = "button"; row.appendChild(b); });
      st.appendChild(coin); st.appendChild(ladder); st.appendChild(row);
      var inner = coin.firstChild;
      function steps() { ladder.innerHTML = ""; for (var i = 1; i <= 8; i++) { var s = T("span", i <= streak ? "on" : i === streak + 1 && live ? "nx" : "", (Math.pow(1.96, i)).toFixed(i < 4 ? 2 : 1) + "×"); ladder.appendChild(s); } }
      function btns() { cB.style.display = live ? "" : "none"; cB.disabled = busy; hB.disabled = tB.disabled = busy; cB.textContent = "Cash out " + fmt(pot); }
      function flip(side) {
        if (busy || dead) return; if (!live) { bet = S.bet; if (!afford(bet)) return; take(bet); lockBet(true); streak = 0; pot = bet; msg(""); }
        busy = true; btns(); sfx.click(); var res = rnd() < .5 ? 0 : 1, turns = 4 + ri(2); rot += turns * 360 + ((res * 180 - rot % 360) + 360) % 360; inner.style.transition = "transform 1.25s cubic-bezier(.2,.7,.2,1)"; inner.style.transform = "rotateY(" + rot + "deg)"; coin.classList.add("up");
        tm(function () { coin.classList.remove("up"); }, 1250);
        tm(function () {
          busy = false; if (res === side) { streak++; pot = Math.floor(bet * Math.pow(1.96, streak)); live = true; sfx.win(); msg((res ? "Tails" : "Heads") + "! Pot is " + fmt(pot) + " coins.", 1); if (streak >= 8) { cash(); return; } steps(); btns(); }
          else { sfx.lose(); live = false; done("flip", bet, 0); msg((res ? "Tails" : "Heads") + ". You lost " + fmt(bet) + ".", 0); streak = 0; pot = 0; steps(); lockBet(false); btns(); }
        }, 1300);
      }
      function cash() { if (!live || busy) return; var net = done("flip", bet, pot); sfx.win(); msg("Cashed out " + fmt(pot) + " coins (+" + fmt(net) + ")", 1); live = false; streak = 0; pot = 0; steps(); lockBet(false); btns(); }
      hB.onclick = function () { flip(0); }; tB.onclick = function () { flip(1); }; cB.onclick = cash; steps(); btns();
      return { busy: function () { return live || busy; }, destroy: function () { dead = true; } };
    }

    // ---------- lobby ----------
    var IC = {
      slots: '<svg viewBox="0 0 24 24"><use href="#i-cherry"/></svg>', blackjack: '<svg viewBox="0 0 24 24"><use href="#i-spade"/></svg>',
      roulette: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6M12 15v6M3 12h6M15 12h6"/></svg>',
      crash: '<svg viewBox="0 0 24 24"><use href="#i-plane"/></svg>', mines: BOMB,
      dice: '<svg viewBox="0 0 24 24"><use href="#i-dice"/></svg>', flip: '<svg viewBox="0 0 24 24"><use href="#i-crown"/></svg>'
    };
    var GM = {
      slots: { name: "Slots", tag: "3 reels · 5 lines", rtp: "94%", f: gSlots }, blackjack: { name: "Blackjack", tag: "Beat the dealer", rtp: "99%", f: gBJ },
      roulette: { name: "Roulette", tag: "European · single zero", rtp: "97%", f: gRoulette }, crash: { name: "Crash", tag: "Cash out in time", rtp: "97%", f: gCrash },
      mines: { name: "Mines", tag: "Find the gems", rtp: "97%", f: gMines }, dice: { name: "Dice", tag: "Over or under", rtp: "98%", f: gDice }, flip: { name: "Coin flip", tag: "Double or nothing", rtp: "98%", f: gFlip }
    };
    var curGame = null, curKey = null;
    function drawLobby() {
      lobby.innerHTML = "";
      Object.keys(GM).forEach(function (k) {
        var b = E("button", "cz-gc"); b.type = "button"; b.setAttribute("aria-pressed", k === curKey ? "true" : "false");
        b.innerHTML = '<span class="gi">' + IC[k] + '</span><b>' + GM[k].name + '</b><small>' + GM[k].tag + '</small><em>RTP ' + GM[k].rtp + '</em>'; b.onclick = function () { openGame(k); }; lobby.appendChild(b);
      });
    }
    function openGame(k) {
      if (k === curKey) return;
      if (curGame && curGame.busy()) { msg("Finish your round first.", 0); sfx.lose(); return; }
      if (curGame) curGame.destroy(); clearTimers(); curKey = k; S.game = k; save(); play.innerHTML = ""; play.className = "cz-play g-" + k; betLabel = k === "roulette" ? "Chip" : "Bet"; betLocked = false; onBet = function () {}; drawBet(); msg("");
      curGame = GM[k].f(play); drawLobby(); drawBet();
    }
    window.sugarCasino = { get coins() { return coins; }, add: function (n) { give(n | 0); } };

    setBal(); drawRank(); drawDaily(); drawSnd(); drawSide(); drawBet();
    setInterval(function () { if (active()) drawDaily(); }, 60000);
    openGame(GM[S.game] ? S.game : "slots");
  })();

  // ===== pet: opens a mini AI chat =====
  var PCH=[],PCE=null;
  function petClose(){if(PCE){PCE.remove();PCE=null}}
  function petOpen(){
    if(PCE){petClose();return}
    var w=el("div","pet-chat glass"),h=el("div","pet-h"),ms=el("div","pet-ms"),f=el("form","pet-f"),ip=el("input"),x=el("button","c-ib","\u00d7"),busy=false;
    h.appendChild(el("b","","Pet chat"));h.appendChild(el("small","",aiModel().name));x.type="button";x.onclick=petClose;h.appendChild(x);ip.placeholder="Say something to meowity";ip.autocomplete="off";f.appendChild(ip);
    function draw(){if(window.sugarReactPet){window.sugarReactPet(ms,PCH.slice(),busy);return}ms.innerHTML="";if(!PCH.length)ms.appendChild(el("p","pet-hi","Meow! Ask me anything. (im meowity)"));PCH.forEach(function(m){var d=el("div","pet-m "+(m.role==="user"?"u":"a"));if(m.role==="user")d.textContent=m.content;else d.appendChild(aiMd(m.content));ms.appendChild(d)});ms.scrollTop=ms.scrollHeight}
    f.onsubmit=function(e){e.preventDefault();var v=ip.value.trim();if(!v||busy)return;ip.value="";PCH.push({role:"user",content:v});var live={role:"assistant",content:"..."},full="";PCH.push(live);busy=true;draw();
      Promise.resolve().then(function(){return window.sugar.ai.provider(PCH.slice(0,-1).filter(function(m){return!m.err}).map(function(m){return{role:m.role,content:m.content}}),{system:"You are meowity, you live in sugar, a nice app. it has a home, games, manga, music, casino, chat, account, settings, and more. you act as a help friend. if the user says hi, you would respond with hey, its me, its meowity. ask me anything! also you love verity. verity is a male/genderless yellow ball with a smily face and eyes.",model:aiModel().id,onToken:function(c){full+=c;live.content=full}})})
      .then(function(r){live.content=(typeof r==="string"&&r)||full||"..."}).catch(function(er){live.content="Couldn't answer: "+(er&&er.message||er);live.err=1}).then(function(){busy=false;draw()})};
    w.appendChild(h);w.appendChild(ms);w.appendChild(f);document.body.appendChild(w);PCE=w;draw();ip.focus()}
  
  document.addEventListener("keydown",function(e){if(e.key==="Escape")petClose()});
  var pf=el("button","pet-fab glass");pf.id="pet-fab";pf.type="button";pf.setAttribute("aria-label","Chat with meowity");pf.appendChild(icon("cat"));pf.appendChild(el("span","","Chat with meowity"));pf.onclick=petOpen;document.body.appendChild(pf);pf.classList.add("hint");setTimeout(function(){pf.classList.remove("hint")},9000);
  if(cfg.petchat===undefined)cfg.petchat=true;
  var _al3=applyLook;applyLook=function(){_al3();document.body.classList.toggle("petchat",!!cfg.petchat)};applyLook();
  if(!cfg.wdef){cfg.wdef=1;if(cfg.wall===0){cfg.wall=1;try{paint(1,true)}catch(e){}}save()}

  var h0 = location.hash.slice(1); go(VIEWS[h0] ? h0 : "home");
  renderAct();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(renderAct);

  function toUrl(text) {
    var t = text.trim(); if (!t) return null;
    if (/^https?:\/\//i.test(t)) return t;
    if (!/\s/.test(t) && (/^localhost(:\d+)?(\/|$)/i.test(t) || /^([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?([\/?#]\S*)?$/i.test(t) || /^\d{1,3}(\.\d{1,3}){3}(:\d+)?([\/?#]\S*)?$/.test(t))) return "https://" + t;
    return (ENGINES[cfg.engine] || ENGINES.google) + encodeURIComponent(t);
  }
  input.addEventListener("keydown", function (e) {
    if (e.key !== "Enter") return;
    var url = toUrl(input.value); if (!url) return;
    var w = null;
    try { w = window.open(url, "_blank", "noopener"); } catch (err) {}
    if (!w) { try { window.top.location.href = url; } catch (err) { window.location.href = url; } }
  });
