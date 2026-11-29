/* ===== Bunni Browser =====
 * Tabs, back / forward / reload, address bar, DuckDuckGo as the default search.
 * Pages load through Bunni's own proxy (js/proxy.js): each tab has one same-origin frame, so the
 * address bar and tab title follow navigation inside the page (links, YouTube's in-page navigation).
 * If the proxy can't start, the tab shows why and offers "Open in a new tab".
 */
(function () {
  "use strict";

  var CFG = window.BUNNI_CONFIG || {};
  var T = window.BunniI18n.t;
  var PROXY_ICONS = CFG.PROXY_ICONS !== false; /* config flag, default on */

  /* search engines (Settings → Browser & apps). DuckDuckGo stays the default. */
  var ENGINES = {
    duckduckgo: { name: "DuckDuckGo", url: CFG.SEARCH_URL || "https://duckduckgo.com/?q=%s" },
    google:     { name: "Google",     url: "https://www.google.com/search?q=%s" },
    bing:       { name: "Bing",       url: "https://www.bing.com/search?q=%s" },
    brave:      { name: "Brave",      url: "https://search.brave.com/search?q=%s" },
    startpage:  { name: "Startpage",  url: "https://www.startpage.com/do/search?q=%s" },
    ecosia:     { name: "Ecosia",     url: "https://www.ecosia.org/search?q=%s" },
    qwant:      { name: "Qwant",      url: "https://www.qwant.com/?q=%s" }
  };
  function engine() { var k = window.BunniPrefs ? window.BunniPrefs.get("engine") : "duckduckgo"; return ENGINES[k] || ENGINES.duckduckgo; }
  window.BunniSearch = { engines: ENGINES, engine: engine, url: function (q) { return engine().url.replace("%s", encodeURIComponent(q)); } };
  var NO_EMBED = CFG.NO_EMBED_HOSTS || [];
  var $ = function (id) { return document.getElementById(id); };

  var tabsEl = $("br-tabs"), panes = $("br-panes"), addr = $("br-addr"), out = null;
  var tabs = [], active = null, seq = 0;

  /* ---- proxy helpers ---- */
  var BP = window.BunniProxy;
  function pxImg(u) { return PROXY_ICONS && BP ? BP.wrap(u) : u; }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
  function searchUrl(q) { return window.BunniSearch.url(q); }
  function blocksEmbed(u) {
    if (BP && BP.status().enabled) return false; /* the proxy removes frame blocking */
    var h = hostOf(u);
    return NO_EMBED.some(function (d) { return h === d || h.slice(-d.length - 1) === "." + d; });
  }

  /* text → {type, value} */
  function resolve(q) {
    q = (q || "").trim();
    if (!q) return null;
    if (/^https?:\/\//i.test(q)) return { type: "url", value: q };
    if (/^[^\s]+\.[a-z]{2,}(\/\S*)?$/i.test(q) || /^localhost(:\d+)?/.test(q)) return { type: "url", value: "https://" + q };
    return { type: "search", value: q };
  }

  /* ---------- pages ---------- */
  function renderNewTab(pane) {
    pane.className = "br-pane br-newtab-page";
    pane.innerHTML =
      '<div class="nt">' +
        '<h1 class="logo-b small"><span class="lb-p">(</span><span class="lb-3">3</span></h1>' +
        '<form class="nt-search"><span class="br-omni-ico">⌕</span><input type="text" spellcheck="false" placeholder="' + esc(T("search_ph")) + '"></form>' +
        '<p class="hint">' + esc(engine().name) + " · " + esc(T("new_tab")) + "</p>" +
        '<div class="nt-quick"></div>' +
      "</div>";
    var f = pane.querySelector("form"), inp = pane.querySelector("input");
    f.addEventListener("submit", function (e) { e.preventDefault(); go(inp.value); });
    var quick = pane.querySelector(".nt-quick");
    [["Wikipedia", "https://www.wikipedia.org/"], ["Example", "https://example.com/"], ["OpenStreetMap", "https://www.openstreetmap.org/export/embed.html"], ["Desmos", "https://www.desmos.com/calculator"]].forEach(function (q) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "nt-q";
      b.innerHTML = '<img alt="" src="' + esc(pxImg("https://icons.duckduckgo.com/ip3/" + hostOf(q[1]) + ".ico")) + '"><span>' + esc(q[0]) + "</span>";
      b.addEventListener("click", function () { go(q[1]); });
      quick.appendChild(b);
    });
    setTimeout(function () { if (tabs.length && active && active.pane === pane) inp.focus(); }, 30);
  }

  function renderBlocked(pane, url, why) {
    destroyFrame(pane);
    pane.className = "br-pane br-blocked-page";
    pane.innerHTML =
      '<div class="nt"><p class="hint"></p>' +
      '<p><a class="btn" target="_blank" rel="noopener"></a></p></div>';
    pane.querySelector(".hint").textContent = why || "This site can't be shown inside Bunni.";
    var a = pane.querySelector("a");
    a.href = url;
    a.textContent = "Open in a new tab ↗";
  }

  function destroyFrame(pane) {
    if (pane.__frame) { try { pane.__frame.destroy(); } catch (e) {} }
    pane.__frame = null; pane.__frameP = null;
  }

  /* one proxied iframe per tab, reused for every navigation in that tab */
  function ensureFrame(tab) {
    var pane = tab.pane;
    if (pane.__frameP) return pane.__frameP;
    pane.className = "br-pane br-frame-page";
    pane.innerHTML = '<iframe class="app-frame" allow="autoplay; fullscreen; clipboard-write; picture-in-picture; encrypted-media"></iframe>';
    var iframe = pane.querySelector("iframe");
    pane.__frameP = BP.attach(iframe, {
      onUrl: function (url, title, changed) { frameMoved(tab, url, title, changed); }
    }).then(function (f) { pane.__frame = f; return f; });
    return pane.__frameP;
  }

  function renderFrame(tab, url) {
    if (!BP) return renderBlocked(tab.pane, url, "The proxy script (js/proxy.js) isn't loaded.");
    tab.pending = true;
    ensureFrame(tab).then(function (f) { f.go(url); }, function (e) {
      tab.pane.__frameP = null;
      renderBlocked(tab.pane, url, "Bunni's proxy couldn't start: " + (e && e.message || e));
    });
  }

  /* the page inside the frame changed address (link, redirect, pushState) */
  function frameMoved(tab, url, title, changed) {
    var e = tab.hist[tab.idx];
    if (changed) {
      if (tab.pending || !e || e.type === "newtab") {
        /* the navigation we started (including its redirects): update the entry in place */
        tab.hist[tab.idx] = { type: "url", value: url };
      } else if (e.value !== url) {
        tab.hist = tab.hist.slice(0, tab.idx + 1);
        tab.hist.push({ type: "url", value: url });
        tab.idx++;
      }
      tab.pending = false;
      tab.icon = "https://icons.duckduckgo.com/ip3/" + hostOf(url) + ".ico";
    }
    tab.title = title || hostOf(url) || url;
    if (tab === active) syncBar();
    renderTabs();
  }

  function renderSearch(tab, q) {
    renderFrame(tab, searchUrl(q));
    tab.title = q;
  }

  function render(tab) {
    var e = tab.hist[tab.idx];
    tab.icon = "";
    if (e.type === "newtab") { destroyFrame(tab.pane); tab.title = T("new_tab"); renderNewTab(tab.pane); }
    else if (e.type === "search") { renderSearch(tab, e.value); tab.icon = "https://icons.duckduckgo.com/ip3/" + hostOf(searchUrl(e.value)) + ".ico"; }
    else {
      tab.title = hostOf(e.value) || e.value;
      tab.icon = "https://icons.duckduckgo.com/ip3/" + hostOf(e.value) + ".ico";
      if (blocksEmbed(e.value)) renderBlocked(tab.pane, e.value);
      else renderFrame(tab, e.value);
    }
    syncBar();
    renderTabs();
  }

  function entryUrl(e) {
    if (!e || e.type === "newtab") return "";
    return e.type === "search" ? searchUrl(e.value) : e.value;
  }

  function syncBar() {
    if (!active) return;
    var e = active.hist[active.idx];
    /* don't overwrite what someone is typing */
    if (document.activeElement !== addr) addr.value = e.type === "newtab" ? "" : e.value;
    var u = entryUrl(e);
    /* out link removed */
    $("br-back").disabled = active.idx <= 0;
    $("br-fwd").disabled = active.idx >= active.hist.length - 1;
  }

  /* ---------- tabs ---------- */
  function newTab(entry) {
    var pane = document.createElement("div");
    panes.appendChild(pane);
    var tab = { id: ++seq, pane: pane, hist: [entry || { type: "newtab" }], idx: 0, title: "", icon: "" };
    tabs.push(tab);
    activate(tab);
    render(tab);
    return tab;
  }

  function activate(tab) {
    active = tab;
    tabs.forEach(function (t) { t.pane.hidden = t !== tab; });
    syncBar();
    renderTabs();
  }

  function closeTab(tab) {
    var i = tabs.indexOf(tab);
    if (i === -1) return;
    if (window.BunniPrefs && window.BunniPrefs.get("confirmCloseTabs") && tab.hist && tab.hist.length && !confirm("Close this tab?")) return;
    destroyFrame(tab.pane);
    tab.pane.remove();
    tabs.splice(i, 1);
    if (!tabs.length) { newTab(); return; }
    if (active === tab) activate(tabs[Math.max(0, i - 1)]);
    else renderTabs();
  }

  function renderTabs() {
    tabsEl.innerHTML = "";
    tabs.forEach(function (t) {
      var el = document.createElement("div");
      el.className = "br-tab" + (t === active ? " on" : "");
      el.setAttribute("role", "tab");
      el.title = t.title;
      el.innerHTML = (t.icon ? '<img alt="" src="' + esc(pxImg(t.icon)) + '">' : '<span class="br-tab-dot"></span>') +
        '<span class="br-tab-title"></span><button type="button" class="br-tab-x" aria-label="Close tab">×</button>';
      el.querySelector(".br-tab-title").textContent = t.title || T("new_tab");
      var img = el.querySelector("img");
      if (img) img.onerror = function () { img.replaceWith(Object.assign(document.createElement("span"), { className: "br-tab-dot" })); };
      el.addEventListener("click", function () { activate(t); });
      el.addEventListener("auxclick", function (e) { if (e.button === 1) closeTab(t); });
      el.querySelector(".br-tab-x").addEventListener("click", function (e) { e.stopPropagation(); closeTab(t); });
      tabsEl.appendChild(el);
    });
  }

  /* ---------- navigation ---------- */
  function go(text) {
    var e = resolve(text);
    if (!e || !active) return;
    active.hist = active.hist.slice(0, active.idx + 1);
    active.hist.push(e);
    active.idx++;
    render(active);
  }

  $("br-form").addEventListener("submit", function (e) { e.preventDefault(); go(addr.value); addr.blur(); });
  addr.addEventListener("focus", function () { addr.select(); });
  $("br-newtab").addEventListener("click", function () { newTab(); });
  $("br-back").addEventListener("click", function () { if (active && active.idx > 0) { active.idx--; render(active); } });
  $("br-fwd").addEventListener("click", function () { if (active && active.idx < active.hist.length - 1) { active.idx++; render(active); } });
  $("br-reload").addEventListener("click", function () { if (active) render(active); });

  document.addEventListener("keydown", function (e) {
    if (window.BunniActiveApp !== "browser") return;
    if (window.BunniPrefs && !window.BunniPrefs.get("hotkeys")) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") { e.preventDefault(); addr.focus(); }
    if (e.altKey && e.key.toLowerCase() === "t") { e.preventDefault(); newTab(); }
    if (e.altKey && e.key.toLowerCase() === "w" && active) { e.preventDefault(); closeTab(active); }
  });

  document.addEventListener("bunni-app-open", function (e) {
    if (e.detail === "browser" && !tabs.length) newTab();
  });
  document.addEventListener("bunni-lang", function () { renderTabs(); });

  window.BunniBrowser = {
    open: function (url) {
      var e = resolve(url);
      if (!tabs.length) newTab(e);
      else newTab(e);
    }
  };
})();