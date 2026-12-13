/* kova/public/js/browser.js — vanilla JS, browser
   chromium-shell: tab strip + omnibox + settings + URL-synced navigation.
   ALL external sites route through scramjet.createFrame — one path, no
   exceptions. The omnibox URL updates in real time via UrlWatcherPlugin,
   and every tab's URL is written into history.replaceState so refresh
   restores the exact tab (no more accidental back-button). */

/* ---------------- app registry ---------------- */
const KOVA_APPS = [
  { id: "bunniTok", name: "bunniTok", sub: "tiktok", icn: "🎵", page: renderBunniTok },
  { id: "movies", name: "Movies", sub: "daoban.lol", icn: "🎬", url: "https://daoban.lol" },
  { id: "files", name: "Files", sub: "kova storage", icn: "🗂️", page: renderFilesApp },
  { id: "devtools", name: "Code", sub: "html/js tester", icn: "⌨️", page: renderDevtools },
  { id: "camera", name: "Camera", sub: "snapshot", icn: "📷", page: renderCameraApp },
  { id: "chat", name: "Chat", sub: "messaging", icn: "💬", page: renderChat },
  { id: "news", name: "News", sub: "headlines", icn: "📰", page: renderNews },
  { id: "games", name: "Games", sub: "arcade", icn: "🎮", url: "https://gn-math.dev/games.html" },
  { id: "music", name: "Music", sub: "ytify", url: "https://ytify.pp.ua/", icn: "🎧" },
  { id: "meet", name: "Meet", sub: "jitsi", icn: "📹", page: renderMeet },
  { id: "lives", name: "Lives", sub: "tiktok live", icn: "🔴", url: "https://www.tiktok.com/live" },
];

/* ---------------- tabs ---------------- */
let tabs = [];
let activeTabId = null;
let tabSeq = 0;

function uid() { return `t${++tabSeq}`; }

/* URL persistence: write current session state into the address bar so a
   refresh restores all tabs + active tab. this kills the refresh=back bug. */
function persistSession() {
  const state = {
    tabs: tabs.map((t) => ({ kind: t.kind, url: t.url, app: t.appId, title: t.title, icn: t.icn })),
    active: activeTabId ? tabs.findIndex((t) => t.id === activeTabId) : 0,
  };
  try { history.replaceState(state, ""); } catch {}
}

function newTab(opts = {}) {
  const id = uid();
  const tab = { id, title: opts.title || "New Tab", kind: opts.kind || "newtab", url: opts.url || null, frame: null, el: null, pane: null, appId: opts.appId || null, icn: opts.icn || "◻" };
  tabs.push(tab);
  renderTabStrip();
  activateTab(id, { skipPersist: true });
  if (opts.kind === "app") openApp(opts.app, tab);
  if (opts.kind === "site") navigateTab(tab, opts.url);
  if (opts.kind !== "app" && opts.kind !== "site") {
    const pane = ensurePane(tab);
    renderNewTab(pane);
  }
  persistSession();
  return tab;
}

function closeTab(id) {
  const i = tabs.findIndex((t) => t.id === id);
  if (i === -1) return;
  const tab = tabs[i];
  if (tab.frame && tab.frame.destroy) try { tab.frame.destroy(); } catch {}
  if (tab.pane) tab.pane.remove();
  tabs.splice(i, 1);
  if (tabs.length === 0) { newTab(); return; }
  if (activeTabId === id) activateTab(tabs[Math.max(0, i - 1)].id);
  else { renderTabStrip(); persistSession(); }
}

function activateTab(id, { skipPersist } = {}) {
  activeTabId = id;
  document.querySelectorAll(".kv-pane").forEach((p) => p.classList.remove("active"));
  const tab = tabs.find((t) => t.id === id);
  if (tab?.pane) tab.pane.classList.add("active");
  renderTabStrip();
  updateOmnibox();
  if (!skipPersist) persistSession();
}

function renderTabStrip() {
  const strip = document.getElementById("tabstrip");
  strip.innerHTML = "";
  tabs.forEach((t) => {
    const el = document.createElement("div");
    el.className = "kv-tab" + (t.id === activeTabId ? " active" : "");
    el.innerHTML = `<span class="kv-tab-icon">${t.icn || "◻"}</span><span class="kv-tab-title">${escapeHtml(t.title)}</span><button class="kv-tab-x" title="Close tab">✕</button>`;
    el.onclick = (e) => { if (!e.target.classList.contains("kv-tab-x")) activateTab(t.id); };
    el.querySelector(".kv-tab-x").onclick = (e) => { e.stopPropagation(); closeTab(t.id); };
    // middle-click closes, like chromium
    el.onauxclick = (e) => { if (e.button === 1) closeTab(t.id); };
    strip.appendChild(el);
  });
}

function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

function ensurePane(tab) {
  if (tab.pane) return tab.pane;
  const pane = document.createElement("div");
  pane.className = "kv-pane" + (tab.id === activeTabId ? " active" : "");
  document.getElementById("kv-content").appendChild(pane);
  tab.pane = pane;
  return pane;
}

/* ---------------- app launching (internal pages, native) ---------------- */
function openApp(app, tab) {
  tab.title = app.name;
  tab.icn = app.icn;
  tab.appId = app.id;
  tab.kind = "app";
  tab.url = null;
  const pane = ensurePane(tab);
  pane.innerHTML = "";
  app.page(pane, tab);
  renderTabStrip();
  persistSession();
}

/* relaunch an app tab from restored session (after refresh) */
function restoreAppTab(appId, tab) {
  const app = KOVA_APPS.find((a) => a.id === appId);
  if (app) openApp(app, tab);
  else renderNewTab(ensurePane(tab));
}

/* ---------------- site navigation — everything through scramjet ---------------- */
function targetFromInput(raw) {
  let s = raw.trim();
  if (!s) return null;
  if (/^kova:\/\/(\w+)/i.test(s)) { openKovaPage(RegExp.$1); return null; }
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[\w-]+(\.[\w-]+)+([\/?#].*)?$/.test(s)) return "https://" + s;
  return "https://duckduckgo.com/?q=" + encodeURIComponent(s);
}

function navigateTab(tab, url) {
  tab.url = url;
  tab.appId = null;
  tab.title = (() => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } })();
  tab.icn = "🌐";
  tab.kind = "site";
  const pane = ensurePane(tab);
  pane.innerHTML = `<div class="kv-loadbar"><i></i></div>`;
  renderTabStrip();
  updateOmnibox();
  persistSession();

  if (!proxyReady || !controller) {
    pane.innerHTML = `<div class="kv-blocked">proxy offline — transport failed to bind.<br>reload kova to retry epoxy/libcurl.</div>`;
    return;
  }
  const iframe = document.createElement("iframe");
  iframe.className = "kv-frame";
  iframe.allow = "camera; microphone; fullscreen; autoplay; clipboard-read; clipboard-write; encrypted-media; display-capture; geolocation";
  iframe.setAttribute("allowfullscreen", "");
  pane.innerHTML = "";
  pane.appendChild(iframe);

  const frame = controller.createFrame(iframe, {
    plugins: [
      new $scramjetUtils.UrlWatcherPlugin((u) => {
        // omnibox + tab title sync as the in-proxy page navigates
        if (!u || !u.href) return;
        tab.url = u.href;
        try { tab.title = u.hostname.replace(/^www\./, ""); } catch {}
        if (tab.id === activeTabId) updateOmnibox();
        renderTabStrip();
        persistSession();
      }),
      new $scramjetUtils.CatchEscapedLinksPlugin((u) =>
        new URL(`/?goto=${encodeURIComponent(u.href)}`, location.origin)
      ),
    ],
  });
  tab.frame = frame;
  frame.go(url);
}

function updateOmnibox() {
  const box = document.getElementById("omnibox");
  const tab = tabs.find((t) => t.id === activeTabId);
  box.value = tab?.url || "";
  document.getElementById("kv-save").style.display = tab?.url ? "" : "none";
}

/* ---------------- new tab page ---------------- */
function renderNewTab(pane) {
  pane.innerHTML = `
    <div class="kv-newtab">
      <img class="kv-nt-logo" src="/assets/kova-mark.png" alt="kova">
      <div class="kv-nt-search">
        <span class="kv-nt-mag">🔍</span>
        <input id="kv-nt-input" placeholder="Search the web or type a URL — proxied through kova" autocomplete="off" spellcheck="false">
      </div>
      <div class="kv-nt-grid" id="kv-nt-grid"></div>
    </div>`;
  pane.querySelector("#kv-nt-input").addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const t = targetFromInput(e.target.value);
    if (t) navigateTab(tabs.find((x) => x.id === activeTabId), t);
  });
  const grid = pane.querySelector("#kv-nt-grid");
  KOVA_APPS.forEach((a) => {
    const el = document.createElement("div");
    el.className = "kv-nt-app";
    el.innerHTML = `<div class="kv-nt-icn">${a.icn}</div><div class="kv-nt-nm">${a.name}</div><div class="kv-nt-sub">${a.sub}</div>`;
    el.onclick = () => {
      const tab = tabs.find((x) => x.id === activeTabId);
      if (a.url) navigateTab(tab, a.url);
      else openApp(a, tab);
    };
    grid.appendChild(el);
  });
}

/* ---------------- settings — endless customizability ---------------- */
function renderSettings(pane) {
  const s = KovaSettings.data;
  pane.innerHTML = `
  <div class="kv-settings">
    <div class="kvs-head"><img src="/assets/kova-mark.png" class="kvs-logo"><h2>Settings</h2><span class="kvs-sub">every change saves instantly</span></div>
    <div class="kvs-groups" id="kvs-groups"></div>
  </div>`;
  const groups = pane.querySelector("#kvs-groups");

  const GROUPS = [
    { title: "Appearance", items: [
      { key: "theme", label: "Theme", type: "select", options: [["dark", "Dark"], ["darker", "Pure black"], ["gray", "Gray"], ["light", "Light"]], help: "overall shell colors" },
      { key: "accent", label: "Accent color", type: "color", help: "highlights, buttons, active tab underline" },
      { key: "fontScale", label: "Font size", type: "range", min: 85, max: 130, step: 5, help: "%" },
      { key: "tabWidth", label: "Tab width", type: "range", min: 120, max: 280, step: 10, help: "px" },
      { key: "animations", label: "Animations", type: "toggle", help: "tab transitions, app launches, boot shimmer" },
      { key: "blurEffects", label: "Blur effects", type: "toggle", help: "backdrop blur on overlays (disable for speed)" },
      { key: "rounded", label: "Round corners", type: "toggle", help: "0px = sharp chromium classic" },
    ]},
    { title: "New tab page", items: [
      { key: "ntColumns", label: "Shortcut columns", type: "range", min: 3, max: 8, step: 1 },
      { key: "ntShowLogos", label: "Show kova logo", type: "toggle" },
      { key: "ntClock", label: "Show clock", type: "toggle" },
    ]},
    { title: "bunniTok", items: [
      { key: "tokAutoplay", label: "Autoplay videos", type: "toggle", help: "auto-play the card on screen" },
      { key: "tokSound", label: "Sound on by default", type: "toggle", help: "on = videos start unmuted" },
      { key: "tokRegion", label: "Feed region", type: "select", options: [["US","United States"],["GB","United Kingdom"],["PK","Pakistan"],["IN","India"],["DE","Germany"],["FR","France"],["BR","Brazil"],["ID","Indonesia"]], help: "which region's for-you feed loads" },
      { key: "tokCount", label: "Videos per fetch", type: "range", min: 10, max: 50, step: 5 },
    ]},
    { title: "Proxy", items: [
      { key: "pxEngine", label: "Engine info", type: "info", help: () => `scramjet v3 · ${usingEpoxy ? "epoxy transport (active)" : "libcurl backup (active)"}` },
      { key: "pxAutoFailover", label: "Auto libcurl failover", type: "toggle", help: "if epoxy dies, switch automatically" },
      { key: "pxSearchEngine", label: "Omnibox search engine", type: "select", options: [["duckduckgo","DuckDuckGo"],["google","Google"],["bing","Bing"],["brave","Brave"]] },
    ]},
    { title: "About", items: [
      { key: "aboutInfo", label: "Kova", type: "info", help: () => `v2.1 — bunni remastered<br>proxy: scramjet v3 · ${usingEpoxy ? "epoxy" : "libcurl"} · wisp tunnel<br>apps: ${KOVA_APPS.length}` },
      { key: "resetAll", label: "Reset all settings", type: "button", action: () => { KovaSettings.reset(); toast("settings reset"); renderSettings(pane); }, help: "back to defaults" },
    ]},
  ];

  groups.innerHTML = "";
  GROUPS.forEach((g) => {
    const sec = document.createElement("div");
    sec.className = "kvs-group";
    sec.innerHTML = `<div class="kvs-gtitle">${g.title}</div><div class="kvs-items"></div>`;
    const wrap = sec.querySelector(".kvs-items");
    g.items.forEach((it) => {
      const row = document.createElement("div");
      row.className = "kvs-item";
      let control = "";
      const val = s[it.key];
      if (it.type === "select") control = `<select class="kvs-ctl" data-k="${it.key}">${it.options.map(([v, l]) => `<option value="${v}" ${String(val) === String(v) ? "selected" : ""}>${l}</option>`).join("")}</select>`;
      else if (it.type === "color") control = `<input type="color" class="kvs-ctl kvs-color" data-k="${it.key}" value="${val}">`;
      else if (it.type === "range") control = `<div class="kvs-rangewrap"><input type="range" class="kvs-ctl" data-k="${it.key}" min="${it.min}" max="${it.max}" step="${it.step}" value="${val}"><span class="kvs-rval">${val}${it.key === "fontScale" ? "%" : it.key === "tabWidth" ? "px" : ""}</span></div>`;
      else if (it.type === "toggle") control = `<button class="kvs-toggle ${val ? "on" : ""}" data-k="${it.key}"><i></i></button>`;
      else if (it.type === "info") control = `<span class="kvs-info">${it.help()}</span>`;
      else if (it.type === "button") control = `<button class="kvs-btn">${it.label}</button>`;
      const helpTxt = it.help && it.type !== "info" ? `<div class="kvs-help">${typeof it.help === "function" ? "" : it.help}</div>` : "";
      row.innerHTML = `<div class="kvs-label">${it.type === "button" ? "" : it.label}${helpTxt}</div><div class="kvs-ctlwrap">${control}</div>`;
      if (it.type === "button") row.querySelector(".kvs-btn").onclick = it.action;
      wrap.appendChild(row);
    });
    groups.appendChild(sec);
  });

  // wire controls
  groups.querySelectorAll(".kvs-ctl").forEach((ctl) => {
    const k = ctl.dataset.k;
    if (ctl.type === "range") {
      ctl.addEventListener("input", () => {
        KovaSettings.set(k, Number(ctl.value));
        ctl.parentElement.querySelector(".kvs-rval").textContent = ctl.value + (k === "fontScale" ? "%" : k === "tabWidth" ? "px" : "");
      });
    } else if (ctl.tagName === "SELECT" || ctl.type === "color") {
      ctl.addEventListener("change", () => KovaSettings.set(k, ctl.value));
    }
  });
  groups.querySelectorAll(".kvs-toggle").forEach((tg) => {
    tg.onclick = () => {
      const nv = !KovaSettings.data[tg.dataset.k];
      KovaSettings.set(tg.dataset.k, nv);
      tg.classList.toggle("on", nv);
    };
  });
}

function openKovaPage(id) {
  if (id === "settings") {
    const tab = tabs.find((t) => t.id === activeTabId);
    tab.title = "Settings"; tab.icn = "⚙️"; tab.appId = "settings"; tab.kind = "app"; tab.url = null;
    const pane = ensurePane(tab);
    pane.innerHTML = "";
    renderSettings(pane);
    renderTabStrip();
    persistSession();
  }
}

/* ---------------- chrome init ---------------- */
function initBrowserChrome() {
  document.getElementById("kv-new").onclick = () => newTab();
  document.getElementById("kv-home").onclick = () => {
    const tab = tabs.find((t) => t.id === activeTabId);
    if (!tab) return;
    if (tab.frame?.destroy) try { tab.frame.destroy(); } catch {}
    tab.frame = null; tab.url = null; tab.title = "New Tab"; tab.icn = "◻"; tab.appId = null; tab.kind = "newtab";
    const pane = ensurePane(tab);
    pane.innerHTML = "";
    renderNewTab(pane);
    renderTabStrip(); updateOmnibox(); persistSession();
  };
  document.getElementById("kv-settings").onclick = () => openKovaPage("settings");
  document.getElementById("kv-reload").onclick = () => {
    const tab = tabs.find((t) => t.id === activeTabId);
    if (tab?.kind === "site" && tab?.url) navigateTab(tab, tab.url);
    else if (tab?.kind === "app" && tab?.appId) { const a = KOVA_APPS.find((x) => x.id === tab.appId); if (a) openApp(a, tab); }
    else if (tab?.kind === "app" && tab?.appId === "settings") openKovaPage("settings");
  };
  document.getElementById("kv-back").onclick = () => tabs.find((t) => t.id === activeTabId)?.frame?.back?.();
  document.getElementById("kv-fwd").onclick = () => tabs.find((t) => t.id === activeTabId)?.frame?.forward?.();
  document.getElementById("omnibox").addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const t = targetFromInput(e.target.value);
    const tab = tabs.find((x) => x.id === activeTabId);
    if (t && tab) navigateTab(tab, t);
  });
  document.getElementById("kv-save").onclick = async () => {
    const tab = tabs.find((t) => t.id === activeTabId);
    if (!tab?.url) return;
    toast("saving page to kova files…");
    try {
      const name = (tab.title || "page").replace(/[^\w.-]+/g, "_") + ".html";
      await KovaFiles.saveFromUrl(tab.url, name, { source: "proxy" });
      toast(`saved ${name} to Files`);
    } catch (e) {
      toast("save failed: " + (e.message || e));
    }
  };

  // Ctrl+T new tab, Ctrl+W close tab, like chromium
  window.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    if (e.key === "t") { e.preventDefault(); newTab(); }
    if (e.key === "w") { e.preventDefault(); if (activeTabId) closeTab(activeTabId); }
  });

  // restore session after refresh (or from ?goto= deep link)
  const restoreTabs = () => {
    const params = new URLSearchParams(location.search);
    const goto = params.get("goto");
    const st = history.state;
    if (goto) {
      params.delete("goto");
      history.replaceState(null, "", location.pathname + (params.size ? "?" + params : ""));
      newTab();
      navigateTab(tabs[0], goto);
      return;
    }
    if (st?.tabs?.length) {
      st.tabs.forEach((t) => {
        const id = uid();
        const tab = { id, title: t.title || "New Tab", kind: t.kind, url: t.url, frame: null, el: null, pane: null, appId: t.app, icn: t.icn || "◻" };
        tabs.push(tab);
      });
      const actIdx = Math.min(Math.max(st.active || 0, 0), tabs.length - 1);
      renderTabStrip();
      activateTab(tabs[actIdx].id, { skipPersist: true });
      // rebuild each tab's content
      tabs.forEach((tab) => {
        if (tab.kind === "site" && tab.url) navigateTab(tab, tab.url);
        else if (tab.kind === "app" && tab.appId) restoreAppTab(tab.appId, tab);
        else { renderNewTab(ensurePane(tab)); }
      });
      // activateTab already handled classes; re-point pane active classes
      tabs.forEach((tab) => tab.pane?.classList.toggle("active", tab.id === activeTabId));
      renderTabStrip(); updateOmnibox();
      return;
    }
    newTab();
  };
  restoreTabs();
  persistSession();
}

// deep-link support: kova://settings etc (omnibox)
document.addEventListener("DOMContentLoaded", () => {});
