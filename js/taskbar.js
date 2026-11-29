/* ===== Bunni taskbar =====
 * A Material You dock: Bunni button (app launcher) · home + pinned apps (with an
 * active-app indicator and dots on apps you've opened) · weather · clock (quick settings).
 * Position, style, auto-hide, size, labels and pinned apps are in Settings → Taskbar.
 */
(function () {
  "use strict";

  var P = window.BunniPrefs, W = window.BunniWeather, S = window.BunniShell, T = window.BunniI18n.t;
  var ICONS = Object.assign({}, S.icons, {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"><path d="M4 11l8-7 8 7v8.5a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19.5z"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>'
  });
  var APPS = {
    home: { label: "home", app: "home" }, entertainment: { label: "entertainment", app: "entertainment" },
    browser: { label: "browser", app: "browser" }, games: { label: "games", app: "games" }, music: { label: "music", app: "music" },
    chat: { label: "chat", app: "chat" }, about: { label: "about", app: "about" }, vice: { label: "vice", app: "vice" }, ai: { label: "ai", app: "ai" },
    youtube: { label: "youtube", url: "https://www.youtube.com/" }, discord: { label: "discord", url: (window.BUNNI_CONFIG || {}).DISCORD_URL || "https://discord.com/app" }
  };
  window.BunniTaskbarApps = Object.keys(APPS).filter(function (k) { return k !== "home"; });

  var running = {};
  var bar = document.createElement("nav");
  bar.className = "taskbar"; bar.id = "taskbar"; bar.setAttribute("aria-label", "Taskbar");
  bar.innerHTML =
    '<button type="button" class="tb-start" id="tb-start" aria-label="All apps" aria-haspopup="dialog"><span class="tb-start-shape"></span><span class="mini-logo"><span class="lb-p">(</span><span class="lb-3">3</span></span></button>' +
    '<span class="tb-sep"></span><div class="tb-apps" id="tb-apps"><span class="tb-ind" aria-hidden="true"></span></div><span class="tb-gap"></span>' +
    '<button type="button" class="tb-wx" id="tb-wx" aria-label="Weather"></button>' +
    '<button type="button" class="tb-clock" id="tb-clock" aria-label="Quick settings" aria-haspopup="dialog"><b id="tb-time"></b><small id="tb-date"></small></button>';
  var hot = document.createElement("div"); hot.className = "tb-hot"; hot.id = "tb-hot";
  document.body.appendChild(hot); document.body.appendChild(bar);
  var appsEl = bar.querySelector("#tb-apps"), ind = bar.querySelector(".tb-ind");

  function go(id) {
    var a = APPS[id];
    closePops();
    if (a.url) {
      /* open external links in Bunni's Browser (proxied) unless links are set to open in a new tab */
      if (window.BunniBrowser && P.get("linksIn") !== "newtab") { S.openApp("browser"); window.BunniBrowser.open(a.url); return; }
      return window.open(a.url, "_blank", "noopener");
    }
    if (a.app === "home") S.goHome(); else S.openApp(a.app);
  }

  function render() {
    Array.prototype.forEach.call(appsEl.querySelectorAll(".tb-app"), function (b) { b.remove(); });
    ["home"].concat(P.get("tbPinned") || []).forEach(function (id, i) {
      if (!APPS[id]) return;
      var b = document.createElement("button");
      b.type = "button"; b.className = "tb-app"; b.setAttribute("data-app", id); b.style.setProperty("--n", i);
      b.setAttribute("aria-label", T(APPS[id].label));
      b.innerHTML = '<span class="tb-ico">' + ICONS[id] + '</span><span class="tb-label">' + T(APPS[id].label) + '</span><span class="tb-tip">' + T(APPS[id].label) + "</span>";
      b.addEventListener("click", function () { go(id); });
      appsEl.appendChild(b);
    });
    markActive();
  }

  function markActive() {
    var cur = window.BunniActiveApp || "home", hit = null;
    Array.prototype.forEach.call(appsEl.querySelectorAll(".tb-app"), function (b) {
      var id = b.getAttribute("data-app");
      var on = id === cur;
      b.classList.toggle("on", on);
      b.classList.toggle("running", !!running[id] && id !== "home" && P.get("tbRunning"));
      if (on) hit = b;
    });
    if (hit) {
      var vertical = P.get("tbPosition") !== "bottom";
      ind.style.opacity = 1;
      if (vertical) { ind.style.transform = "translateY(" + hit.offsetTop + "px)"; ind.style.height = hit.offsetHeight + "px"; ind.style.width = ""; }
      else { ind.style.transform = "translateX(" + hit.offsetLeft + "px)"; ind.style.width = hit.offsetWidth + "px"; ind.style.height = ""; }
    } else ind.style.opacity = 0;
  }

  /* ---------- clock + weather in the tray ---------- */
  function tick() {
    var d = new Date(), C = window.BunniClock;
    bar.querySelector("#tb-time").textContent = C ? C.time(d, false) : d.toLocaleTimeString();
    bar.querySelector("#tb-date").textContent = C ? C.date(d, true) : d.toDateString();
  }
  function renderWx(st) {
    st = st || W.state();
    var b = bar.querySelector("#tb-wx");
    var show = P.get("tbWeather") && P.get("locMode") !== "off";
    b.hidden = !show;
    if (!show) return;
    if (st.status === "ok" && st.data) b.innerHTML = W.icon(st.data.current.weather_code, st.data.current.is_day) + "<b>" + W.temp(st.data.current.temperature_2m) + "</b>";
    else if (st.status === "loading") b.innerHTML = '<span class="m3-loader small"></span>';
    else if (!W.hasPlace()) { b.innerHTML = W.icon(2, true) + '<b class="tb-wx-add">+</b>'; b.title = "Add weather"; }
    else b.innerHTML = W.icon(3, true) + "<b>–</b>";
  }
  bar.querySelector("#tb-wx").addEventListener("click", function () { closePops(); W.openPanel(); });

  /* ---------- pop-ups: launcher + quick settings ---------- */
  var launcher = document.createElement("div");
  launcher.className = "tb-pop tb-launcher"; launcher.id = "tb-launcher"; launcher.hidden = true; launcher.setAttribute("role", "dialog"); launcher.setAttribute("aria-label", "All apps");
  var quick = document.createElement("div");
  quick.className = "tb-pop tb-quick"; quick.id = "tb-quick"; quick.hidden = true; quick.setAttribute("role", "dialog"); quick.setAttribute("aria-label", "Quick settings");
  document.body.appendChild(launcher); document.body.appendChild(quick);

  function renderLauncher(filter) {
    filter = (filter || "").toLowerCase();
    var items = Object.keys(APPS).concat(["settings"]).filter(function (id) {
      var name = id === "settings" ? T("settings") : T(APPS[id].label);
      return !filter || name.toLowerCase().indexOf(filter) !== -1;
    });
    var grid = launcher.querySelector(".tl-grid");
    grid.innerHTML = items.map(function (id, i) {
      var name = id === "settings" ? T("settings") : T(APPS[id].label);
      return '<button type="button" class="tl-app" data-id="' + id + '" style="--n:' + i + '"><span class="tl-ico tl-' + id + '">' + ICONS[id] + "</span><span>" + name + "</span></button>";
    }).join("") + (filter ? '<button type="button" class="tl-app tl-web" data-web="1" style="--n:' + items.length + '"><span class="tl-ico">' + ICONS.search + "</span><span>Search the web for “" + esc(filter) + "”</span></button>" : "");
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  launcher.innerHTML =
    '<form class="tl-search" autocomplete="off"><span class="tl-s-ico">' + ICONS.search + '</span><input type="search" placeholder="Search apps or the web" aria-label="Search apps or the web"></form>' +
    '<p class="drawer-label">Apps</p><div class="tl-grid"></div>' +
    '<div class="tl-foot"><span class="tl-user" id="tl-user"></span><button type="button" class="icon-btn" data-act="settings" aria-label="Settings">' + ICONS.settings + "</button></div>";
  var lInput = launcher.querySelector("input");
  lInput.addEventListener("input", function () { renderLauncher(lInput.value); });
  launcher.querySelector("form").addEventListener("submit", function (e) {
    e.preventDefault();
    var first = launcher.querySelector(".tl-app");
    if (first) first.click();
  });
  launcher.addEventListener("click", function (e) {
    var a = e.target.closest(".tl-app");
    if (a) {
      if (a.getAttribute("data-web")) {
        var q = lInput.value.trim(); closePops();
        if (P.get("linksIn") === "newtab") window.open(window.BunniSearch.url(q), "_blank", "noopener");
        else { S.openApp("browser"); window.BunniBrowser.open(q); }
        return;
      }
      var id = a.getAttribute("data-id");
      if (id === "settings") { closePops(); window.BunniSettings.open(); } else go(id);
    }
    if (e.target.closest('[data-act="settings"]')) { closePops(); window.BunniSettings.open(); }
  });

  function qsTiles() {
    var mode = document.documentElement.getAttribute("data-mode");
    var tiles = [
      { id: "dark", on: mode === "dark", ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d=\"M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z\"/></svg>', name: "Dark theme", sub: mode === "dark" ? "On" : "Off" },
      { id: "follow", on: !!P.get("followSystem"), ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x=\"3\" y=\"4\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M8 20h8M12 16v4\"/></svg>', name: "Match device", sub: P.get("followSystem") ? "On" : "Off" },
      { id: "motion", on: P.get("motion") === "full", ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d=\"M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z\"/><path d=\"M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z\"/></svg>', name: "Animations", sub: { full: "Full", reduced: "Reduced", off: "Off" }[P.get("motion")] },
      { id: "weather", on: !!P.get("weatherWidget"), ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d=\"M17.5 19H8a5 5 0 1 1 1.1-9.88A6 6 0 0 1 20.6 11.5 3.75 3.75 0 0 1 17.5 19z\"/></svg>', name: "Weather", sub: P.get("weatherWidget") ? (P.get("locName") || "On") : "Hidden" },
      { id: "autohide", on: P.get("tbAutoHide") !== "never", ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x=\"3\" y=\"15\" width=\"18\" height=\"5\" rx=\"2.5\"/><path d=\"M12 4v7M9 8l3 3 3-3\"/></svg>', name: "Auto-hide bar", sub: { never: "Off", apps: "In apps", always: "Always" }[P.get("tbAutoHide")] },
      { id: "seconds", on: !!P.get("clockSeconds"), ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 7v5l3 2\"/></svg>', name: "Clock seconds", sub: P.get("clockSeconds") ? "On" : "Off" }
    ];
    return tiles.map(function (t, i) {
      return '<button type="button" class="qs-tile' + (t.on ? " on" : "") + '" data-qs="' + t.id + '" style="--n:' + i + '"><span class="qs-ico">' + t.ico + "</span><span><b>" + t.name + "</b><small>" + esc(t.sub) + "</small></span></button>";
    }).join("");
  }
  function calendar() {
    var d = new Date(), y = d.getFullYear(), m = d.getMonth(), first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate();
    var monStart = P.get("weekStart") !== "sun";
    var off = (first.getDay() + (monStart ? 6 : 0)) % 7;
    var names = monStart ? ["M", "T", "W", "T", "F", "S", "S"] : ["S", "M", "T", "W", "T", "F", "S"];
    var h = '<div class="cal-head"><b>' + first.toLocaleDateString([], { month: "long", year: "numeric" }) + '</b></div><div class="cal-grid">' +
      names.map(function (n) { return "<i>" + n + "</i>"; }).join("");
    for (var i = 0; i < off; i++) h += "<span></span>";
    for (var k = 1; k <= days; k++) h += '<span class="' + (k === d.getDate() ? "today" : "") + '">' + k + "</span>";
    return h + "</div>";
  }
  function renderQuick() {
    var d = new Date(), C = window.BunniClock;
    quick.innerHTML =
      '<div class="qs-top"><div><p class="qs-time">' + (C ? C.time(d) : "") + '</p><p class="hint">' + (C ? C.date(d) : "") + '</p></div><button type="button" class="icon-btn" data-act="settings" aria-label="All settings">' + ICONS.settings + "</button></div>" +
      '<div class="qs-tiles">' + qsTiles() + "</div>" +
      '<p class="drawer-label">Accent</p><div class="qs-accents">' + window.BunniTheme.ACCENTS.map(function (a, i) {
        return '<button type="button" class="qs-acc' + (a.c.toLowerCase() === window.BunniTheme.get().accent.toLowerCase() ? " on" : "") + '" data-acc="' + a.c + '" style="--dot:' + a.c + ";--n:" + i + '" aria-label="' + a.name + '"></button>';
      }).join("") + "</div>" +
      '<div class="qs-cal">' + calendar() + "</div>";
  }
  quick.addEventListener("click", function (e) {
    var t = e.target.closest("[data-qs]"), a = e.target.closest("[data-acc]");
    if (e.target.closest('[data-act="settings"]')) { closePops(); window.BunniSettings.open(); return; }
    if (a) { window.BunniTheme.setAccent(a.getAttribute("data-acc")); setTimeout(renderQuick, 30); return; }
    if (!t) return;
    var id = t.getAttribute("data-qs");
    if (id === "dark") window.BunniTheme.setMode(document.documentElement.getAttribute("data-mode") === "dark" ? "light" : "dark");
    if (id === "follow") P.set("followSystem", !P.get("followSystem"));
    if (id === "motion") P.set("motion", P.get("motion") === "full" ? "off" : "full");
    if (id === "weather") P.set("weatherWidget", !P.get("weatherWidget"));
    if (id === "autohide") P.set("tbAutoHide", { never: "apps", apps: "always", always: "never" }[P.get("tbAutoHide")]);
    if (id === "seconds") P.set("clockSeconds", !P.get("clockSeconds"));
    setTimeout(function () {
      var tiles = quick.querySelector(".qs-tiles");
      tiles.innerHTML = qsTiles();
      tiles.classList.add("qs-static");
    }, 40);
  });

  function placePop(pop, anchor) {
    var r = anchor.getBoundingClientRect(), pos = P.get("tbPosition");
    pop.style.left = pop.style.right = pop.style.top = pop.style.bottom = "";
    if (pos === "bottom") {
      pop.style.bottom = (innerHeight - r.top + 10) + "px";
      if (r.left + r.width / 2 > innerWidth / 2) pop.style.right = Math.max(8, innerWidth - r.right) + "px";
      else pop.style.left = Math.max(8, r.left) + "px";
    } else {
      if (pos === "left") pop.style.left = (r.right + 10) + "px"; else pop.style.right = (innerWidth - r.left + 10) + "px";
      if (r.top + r.height / 2 > innerHeight / 2) pop.style.bottom = Math.max(8, innerHeight - r.bottom) + "px";
      else pop.style.top = Math.max(8, r.top) + "px";
    }
    pop.style.setProperty("--ox", (r.left + r.width / 2) + "px"); pop.style.setProperty("--oy", (r.top + r.height / 2) + "px");
  }
  function toggle(pop, anchor, fill) {
    var open = pop.hidden;
    closePops();
    if (!open) return;
    fill(); placePop(pop, anchor); pop.hidden = false; anchor.classList.add("open"); bar.classList.add("peek");
    if (pop === launcher) setTimeout(function () { lInput.focus(); }, 40);
  }
  var pops = [launcher, quick];
  function closePops() {
    pops.forEach(function (p) { p.hidden = true; });
    bar.querySelectorAll(".open").forEach(function (b) { b.classList.remove("open"); });
  }
  bar.querySelector("#tb-start").addEventListener("click", function () {
    toggle(launcher, this, function () {
      lInput.value = ""; renderLauncher("");
      var A = window.BunniAuth;
      launcher.querySelector("#tl-user").textContent = A.mode() === "user" ? A.label() : (A.mode() === "guest" ? T("guest_mode") : "Not signed in");
    });
  });
  bar.querySelector("#tb-clock").addEventListener("click", function () { toggle(quick, this, renderQuick); });
  document.addEventListener("pointerdown", function (e) {
    if (e.target.closest(".tb-pop, #tb-start, #tb-clock, [data-pop-anchor]")) return;
    closePops();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePops(); });

  /* ---------- auto-hide: peek when the pointer reaches the edge ---------- */
  var hideT = 0;
  hot.addEventListener("pointerenter", function () { clearTimeout(hideT); bar.classList.add("peek"); });
  bar.addEventListener("pointerenter", function () { clearTimeout(hideT); bar.classList.add("peek"); });
  bar.addEventListener("pointerleave", function () {
    hideT = setTimeout(function () { if (pops.every(function (p) { return p.hidden; })) bar.classList.remove("peek"); }, 500);
  });

  document.addEventListener("bunni-app-open", function (e) {
    running[e.detail] = true; closePops();
    bar.classList.remove("peek");
    requestAnimationFrame(markActive);
  });
  P.on(function (k) {
    if (k === "tbPinned" || k === "tbRunning" || k === "*") render();
    if (k === "tbPosition" || k === "tbSize" || k === "tbLabels" || k === "tbStyle" || k === "taskbar") { closePops(); setTimeout(markActive, 60); setTimeout(markActive, 700); }
    if (/^(tbWeather|locMode|\*)$/.test(k)) renderWx();
    if (/^(clockFormat|dateStyle|\*)$/.test(k)) tick();
  });
  document.addEventListener("bunni-lang", render);
  window.addEventListener("resize", markActive);
  W.on(renderWx);

  render(); tick(); renderWx();
  setInterval(tick, 1000);
  window.BunniTaskbar = {
    render: render, close: closePops, bar: bar, launcher: launcher,
    addPop: function (p) { pops.push(p); }, toggle: toggle, place: placePop
  };
})();
