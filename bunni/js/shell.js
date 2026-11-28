/* ===== Bunni shell: home screen, shortcuts, app switching, settings ===== */
(function () {
  "use strict";

  var CFG = window.BUNNI_CONFIG || {};
  var T = window.BunniI18n.t;
  var $ = function (id) { return document.getElementById(id); };
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ---------- icons ---------- */
  var ICONS = {
    entertainment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="13" rx="3"/><path d="M10 9.5v4.5l4-2.25z" fill="currentColor"/><path d="M8 21h8"/></svg>',
    browser: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9S14.6 18.4 12 21c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/></svg>',
    about: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r="1.2" fill="currentColor" stroke="none"/></svg>',
    discord: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.6 1.3a18 18 0 0 0-5.6 0L8.6 3a19.5 19.5 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18a19.8 19.8 0 0 0 6 3l1.3-2.1a12.8 12.8 0 0 1-2-1l.5-.4a14 14 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.7 19.7 0 0 0 6-3c.5-5.1-.8-9.6-3.6-13.6ZM8 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>',
    youtube: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8ZM9.8 15.1V8.9l5.4 3.1-5.4 3.1Z"/></svg>',
    games: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 7h10a5 5 0 0 1 4.8 6.3l-.9 3.4a2.6 2.6 0 0 1-4.4 1.2L14.6 16H9.4l-1.9 1.9a2.6 2.6 0 0 1-4.4-1.2l-.9-3.4A5 5 0 0 1 7 7z"/><path d="M8 10.5v3M6.5 12h3"/><circle cx="15.5" cy="11" r=".9" fill="currentColor"/><circle cx="17.5" cy="13" r=".9" fill="currentColor"/></svg>',
    music: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    vice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7.5 3v5.5c0 4.6-3.1 8.2-7.5 9.5-4.4-1.3-7.5-4.9-7.5-9.5V6z"/><circle cx="12" cy="11" r="2.6"/><path d="M14 13l2.6 2.6"/></svg>',
    ai: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M11 3.5l1.9 5.1 5.1 1.9-5.1 1.9L11 17.5l-1.9-5.1L4 10.5l5.1-1.9z"/><path d="M18.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="currentColor"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>'
  };

  /* Built-in shortcut types. kind "app" opens a Bunni app; kind "link" opens a new browser tab. */
  var BUILTINS = {
    entertainment: { kind: "app", app: "entertainment", key: "entertainment" },
    browser:       { kind: "app", app: "browser", key: "browser" },
    about:         { kind: "app", app: "about", key: "about" },
    discord:       { kind: "link", url: CFG.DISCORD_URL || "https://discord.com/app", key: "discord" },
    youtube:       { kind: "link", url: "https://www.youtube.com/", key: "youtube" },
    games:         { kind: "app", app: "games", key: "games" },
    music:         { kind: "app", app: "music", key: "music" },
    chat:          { kind: "app", app: "chat", key: "chat" },
    vice:          { kind: "app", app: "vice", key: "vice" },
    ai:            { kind: "app", app: "ai", key: "ai" }
  };
  var DEFAULT_SHORTCUTS = ["entertainment", "browser", "about", "discord", "youtube", "games", "music", "chat", "vice", "ai"].map(function (id) { return { id: id }; });

  var SC_KEY = "bunni-shortcuts";
  function loadShortcuts() {
    try {
      var v = JSON.parse(lsGet(SC_KEY, "null"));
      if (Array.isArray(v)) {
        /* v2: Chat joined the default shortcuts; add it once for people who saved a list before */
        if (lsGet("bunni-sc-v2", "") !== "1") {
          lsSet("bunni-sc-v2", "1");
          if (!v.some(function (s) { return s.id === "chat"; })) { v.push({ id: "chat" }); lsSet(SC_KEY, JSON.stringify(v)); }
        }
        /* v3 (Bunni 1.2 update): Music was missing from the home screen, and viCe is new; add them once */
        if (lsGet("bunni-sc-v3", "") !== "1") {
          lsSet("bunni-sc-v3", "1");
          ["music", "vice"].forEach(function (id) { if (!v.some(function (s) { return s.id === id; })) v.push({ id: id }); });
          lsSet(SC_KEY, JSON.stringify(v));
        }
        /* v4 (Bunni 1.2, AI): add the AI app once */
        if (lsGet("bunni-sc-v4", "") !== "1") {
          lsSet("bunni-sc-v4", "1");
          if (!v.some(function (s) { return s.id === "ai"; })) { v.push({ id: "ai" }); lsSet(SC_KEY, JSON.stringify(v)); }
        }
        return v;
      }
    } catch (e) {}
    return DEFAULT_SHORTCUTS.slice();
  }
  var shortcuts = loadShortcuts();
  function saveShortcuts() { lsSet(SC_KEY, JSON.stringify(shortcuts)); }

  function normUrl(u) {
    u = (u || "").trim();
    if (!u) return "";
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    try { return new URL(u).href; } catch (e) { return ""; }
  }
  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }

  function launch(sc) {
    var b = BUILTINS[sc.id];
    if (b && b.kind === "app") return openApp(b.app);
    /* link shortcuts (YouTube, Discord, your own) open in Bunni's Browser, which loads them
     * through Bunni's proxy; Settings → "links open in a new tab" keeps the old behaviour */
    var url = (b && b.kind === "link") ? b.url : sc.url;
    if (url) {
      sc = { url: url };
      if (window.BunniBrowser && !(window.BunniPrefs && window.BunniPrefs.get("linksIn") === "newtab")) { openApp("browser"); window.BunniBrowser.open(sc.url); }
      else window.open(sc.url, "_blank", "noopener");
    }
  }

  function renderShortcuts() {
    var host = $("shortcuts");
    host.innerHTML = "";
    shortcuts.forEach(function (sc, i) {
      var b = BUILTINS[sc.id];
      var tile = document.createElement("div");
      tile.className = "sc";
      tile.style.setProperty("--i", i);
      tile.setAttribute("data-sc", b && b.kind === "app" ? b.app : sc.id);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sc-btn";
      var ico = document.createElement("span");
      ico.className = "sc-ico" + (b ? " sc-ico-" + sc.id : "");
      if (b) ico.innerHTML = ICONS[sc.id];
      else {
        var img = new Image();
        img.alt = "";
        img.src = "https://icons.duckduckgo.com/ip3/" + hostOf(sc.url) + ".ico";
        img.onerror = function () { ico.textContent = (sc.name || "?").charAt(0).toUpperCase(); ico.classList.add("sc-letter"); };
        ico.appendChild(img);
      }
      var lab = document.createElement("span");
      lab.className = "sc-label";
      lab.textContent = b ? T(b.key) : sc.name;
      btn.appendChild(ico);
      btn.appendChild(lab);
      btn.addEventListener("click", function () { launch(sc); });
      var rm = document.createElement("button");
      rm.type = "button";
      rm.className = "sc-rm";
      rm.title = T("remove");
      rm.setAttribute("aria-label", T("remove") + " " + lab.textContent);
      rm.textContent = "×";
      rm.addEventListener("click", function (e) {
        e.stopPropagation();
        tile.classList.add("leaving");
        setTimeout(function () {
          var k = shortcuts.indexOf(sc);
          if (k !== -1) shortcuts.splice(k, 1);
          saveShortcuts();
          renderShortcuts();
          Array.prototype.forEach.call(document.querySelectorAll("#shortcuts .sc"), function (t) { t.style.animation = "none"; });
        }, 360);
      });
      tile.appendChild(btn);
      tile.appendChild(rm);
      host.appendChild(tile);
    });

    var add = document.createElement("div");
    add.className = "sc sc-add";
    add.style.setProperty("--i", shortcuts.length);
    add.innerHTML = '<button type="button" class="sc-btn"><span class="sc-ico">' + ICONS.plus + '</span><span class="sc-label">' + T("add") + "</span></button>";
    add.querySelector("button").addEventListener("click", openAddModal);
    host.appendChild(add);
  }

  /* ---------- add-shortcut modal ---------- */
  var modal = $("sc-modal"), form = $("sc-form"), pick = $("sc-app-pick"), msg = $("sc-msg");
  var picked = null;
  function openAddModal() {
    picked = null;
    msg.textContent = "";
    $("sc-name").value = ""; $("sc-url").value = "";
    pick.innerHTML = "";
    var shown = shortcuts.map(function (s) { return s.id; });
    var any = false;
    Object.keys(BUILTINS).forEach(function (id) {
      if (shown.indexOf(id) !== -1) return;
      any = true;
      var c = document.createElement("button");
      c.type = "button";
      c.className = "chip-pick";
      c.innerHTML = '<span class="chip-ico">' + ICONS[id] + "</span>" + T(BUILTINS[id].key);
      c.addEventListener("click", function () {
        picked = picked === id ? null : id;
        Array.prototype.forEach.call(pick.children, function (x) { x.classList.toggle("on", x === c && picked === id); });
      });
      pick.appendChild(c);
    });
    if (!any) pick.innerHTML = '<span class="hint">All Bunni apps are already on your home screen.</span>';
    modal.hidden = false;
    setTimeout(function () { (pick.querySelector("button") || $("sc-name")).focus(); }, 30);
  }
  function closeAddModal() { modal.hidden = true; }
  $("sc-cancel").addEventListener("click", closeAddModal);
  modal.addEventListener("click", function (e) { if (e.target === modal) closeAddModal(); });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (picked) {
      shortcuts.push({ id: picked });
    } else {
      var url = normUrl($("sc-url").value);
      if (!url) { msg.textContent = "Pick a Bunni app or enter a web address."; return; }
      var name = ($("sc-name").value || "").trim() || hostOf(url);
      shortcuts.push({ id: "custom-" + Date.now(), name: name.slice(0, 24), url: url });
    }
    saveShortcuts();
    renderShortcuts();
    closeAddModal();
  });

  /* ---------- apps ---------- */
  var APPS = ["entertainment", "browser", "games", "music", "about", "chat", "vice", "ai"];
  window.BunniActiveApp = "home";

  function showApp(id) {
    if (APPS.indexOf(id) === -1) id = "home";
    window.BunniActiveApp = id;
    document.body.setAttribute("data-app", id);
    Array.prototype.forEach.call(document.querySelectorAll("section.app"), function (s) {
      s.hidden = s.getAttribute("data-app") !== id;
    });
    $("desktop").setAttribute("aria-hidden", id === "home" ? "false" : "true");
    if (id === "chat") loadChat();
    document.dispatchEvent(new CustomEvent("bunni-app-open", { detail: id }));
  }
  /* Chat lives in this page now (no iframe). Its code loads the first time Chat opens,
     so nothing connects to the chat server until someone actually uses it. */
  var chatLoaded = false;
  function loadChat() {
    if (chatLoaded) return;
    chatLoaded = true;
    var s = document.createElement("script");
    s.src = "js/vendor/bunni-chat.js";
    s.onload = function () { document.body.classList.add("chat-ready"); };
    s.onerror = function () { var l = $("chat-loading"); if (l) l.textContent = "Chat could not load. Check your connection and reload."; };
    document.body.appendChild(s);
  }

  function openApp(id) {
    if (location.hash !== "#/" + id) location.hash = "#/" + id;
    else showApp(id);
  }
  function goHome() {
    if (location.hash && location.hash !== "#/") location.hash = "#/";
    else showApp("home");
  }
  window.addEventListener("hashchange", function () { showApp(location.hash.replace(/^#\/?/, "")); });
  Array.prototype.forEach.call(document.querySelectorAll("[data-go-home]"), function (b) { b.addEventListener("click", goHome); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !modal.hidden) closeAddModal();
  });

  /* ---------- account chip + settings ---------- */
  var chip = $("account-chip");
  function renderAccount() {
    var mode = window.BunniAuth.mode();
    if (mode === "user") {
      chip.innerHTML = (window.BunniProfile ? window.BunniProfile.avatarHTML("pf-av-chip") : "") + "<span></span>";
      chip.lastChild.textContent = (window.BunniProfile && window.BunniProfile.get().display) || window.BunniAuth.label();
      chip.classList.remove("cta"); chip.classList.add("has-av");
    }
    else if (mode === "guest") { chip.textContent = T("guest_mode"); chip.classList.remove("cta", "has-av"); }
    else { chip.textContent = T("set_up_account"); chip.classList.add("cta"); chip.classList.remove("has-av"); }

    var box = $("settings-account");
    if (!box) return;
    box.innerHTML = "";
    var p = document.createElement("p");
    p.className = "hint";
    if (mode === "user") p.textContent = T("signed_in_as") + " " + window.BunniAuth.label();
    else p.textContent = mode === "guest" ? T("guest_mode") : "—";
    box.appendChild(p);
    var b = document.createElement("button");
    b.type = "button";
    b.className = "pill-btn";
    if (mode === "user") {
      b.textContent = T("sign_out");
      b.addEventListener("click", function () { window.BunniAuth.signOut(); });
    } else {
      b.textContent = T("set_up_account");
      b.addEventListener("click", function () { closeSettings(); window.BunniOnboarding.open(2, true); });
    }
    box.appendChild(b);
  }
  /* signed in: chat connects in the background so message notifications arrive anywhere in Bunni */
  function maybeBgChat() {
    var P = window.BunniPrefs;
    if (window.BunniAuth.mode() === "user" && (!P || (P.get("notifBg") && P.get("notifMessages")))) {
      /* Lite mode: wait until the page is idle so starting chat doesn't stutter the first seconds */
      var lite = P && P.lite && P.lite();
      setTimeout(function () { if (lite && window.requestIdleCallback) requestIdleCallback(loadChat, { timeout: 8000 }); else loadChat(); }, lite ? 6000 : 2500);
    }
  }
  window.BunniAuth.onChange(maybeBgChat);
  /* the chat's own "edit profile" and picture buttons open Settings → Account, so there's one profile editor */
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("#dc-profile-btn, #me-avatar-btn")) { e.preventDefault(); e.stopImmediatePropagation(); openSettings("account"); }
  }, true);

  chip.addEventListener("click", function () {
    if (window.BunniAuth.mode() === "user") openSettings();
    else window.BunniOnboarding.open(2, true);
  });
  window.BunniAuth.onChange(renderAccount);

  function openSettings(sec) { window.BunniSettings.open(sec); }
  document.addEventListener("bunni-profile", function () { renderAccount(); });
  function closeSettings() { window.BunniSettings.close(); }
  $("settings-open").addEventListener("click", function () { openSettings(); });
  $("about-discord").href = CFG.DISCORD_INVITE;
  $("chat-open").addEventListener("click", function () { openApp("chat"); });
  $("chat-profile-open").addEventListener("click", function () { window.BunniSettings.open("account"); });

  document.addEventListener("bunni-lang", function () { renderShortcuts(); renderAccount(); });

  window.BunniShell = {
    openApp: openApp, goHome: goHome, icons: ICONS, renderAccount: renderAccount, loadChat: loadChat,
    reloadShortcuts: function () { shortcuts = loadShortcuts(); renderShortcuts(); }
  };

  window.BunniI18n.apply();
  renderShortcuts();
  renderAccount();
  showApp(location.hash.replace(/^#\/?/, ""));
})();
