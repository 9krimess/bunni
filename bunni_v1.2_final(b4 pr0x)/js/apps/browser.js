/* ===== Bunni Browser =====
 * Tabs, back / forward / reload, address bar, DuckDuckGo as the default search.
 * All external loads go through BunniProxy.wrap() so the frame stays same-origin.
 * If the proxy isn't available, this falls back to the old "open in new tab" card.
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

  var tabsEl = $("br-tabs"), panes = $("br-panes"), addr = $("br-addr"), out = $("br-out");
  var tabs = [], active = null, seq = 0;

  /* ---- proxy helpers ---- */
  function px(u) {
    if (!u) return u;
    return (window.BunniProxy && BunniProxy.wrap) ? BunniProxy.wrap(u) : u;
  }
  function pxImg(u) { return PROXY_ICONS ? px(u) : u; }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
  function searchUrl(q) { return window.BunniSearch.url(q); }
  function blocksEmbed(u) {
    /* proxy handles framing — only fall back to the card if we have no proxy */
    if (window.BunniProxy) return false;
    var h = hostOf(u);
    return NO_EMBED.some(function (b) { return h === b || h.slice(-(b.length + 1)) === "." + b; });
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

  function renderBlocked(pane, url) {
    pane.className = "br-pane br-card-page";
    pane.innerHTML =
      '<div class="br-card">' +
        '<img class="br-card-ico" alt="" src="' + esc(pxImg("https://icons.duckduckgo.com/ip3/" + hostOf(url) + ".ico")) + '">' +
        "<h2>" + esc(hostOf(url)) + " opens in its own tab</h2>" +
        '<p class="hint">This site doesn\'t allow being shown inside other pages, so Bunni opens it in a new browser tab.</p>' +
        '<a class="btn" target="_blank" rel="noopener" href="' + esc(px(url)) + '">' + esc(T("open_new_tab")) + " ↗</a>" +
      "</div>";
  }

  function renderFrame(pane, url) {
    pane.className = "br-pane br-frame-page";
    pane.innerHTML =
      '<iframe class="app-frame" referrerpolicy="no-referrer-when-downgrade" allow="autoplay; fullscreen; clipboard-write"></iframe>' +
      '<div class="br-strip"><span>Blank page? Some sites block being shown inside Bunni.</span><a target="_blank" rel="noopener" href="' + esc(px(url)) + '">' + esc(T("open_new_tab")) + " ↗</a><button type=\"button\" aria-label=\"Hide\">×</button></div>";
    pane.querySelector("iframe").src = px(url);
    pane.querySelector(".br-strip button").addEventListener("click", function () { this.parentNode.remove(); });
  }

  function renderSearch(pane, q, tab) {
    pane.className = "br-pane br-search-page";
    var full = searchUrl(q);
    pane.innerHTML =
      '<div class="sr">' +
        '<div class="sr-head"><span class="sr-ddg">DuckDuckGo instant answer</span><h2></h2>' +
        '<a class="btn" target="_blank" rel="noopener" href="' + esc(px(full)) + '">All results on ' + esc(engine().name) + ' ↗</a></div>' +
        '<div class="sr-body"><p class="hint">Searching…</p></div>' +
      "</div>";
    pane.querySelector("h2").textContent = q;
    var body = pane.querySelector(".sr-body");
    fetch(px("https://api.duckduckgo.com/?q=" + encodeURIComponent(q) + "&format=json&no_html=1&skip_disambig=0&t=bunni"))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        body.innerHTML = "";
        var any = false;
        if (d.AbstractText || d.Answer || d.Definition) {
          any = true;
          var card = document.createElement("div");
          card.className = "sr-answer";
          var imgSrc = d.Image ? (/^https?:/.test(d.Image) ? d.Image : "https://duckduckgo.com" + d.Image) : "";
          var img = imgSrc ? '<img alt="" src="' + esc(pxImg(imgSrc)) + '">' : "";
          card.innerHTML = img + "<div><h3>" + esc(d.Heading || q) + "</h3><p>" + esc(d.Answer || d.AbstractText || d.Definition) + "</p>" +
            (d.AbstractURL ? '<button type="button" class="link" data-u="' + esc(d.AbstractURL) + '">' + esc(d.AbstractSource || hostOf(d.AbstractURL)) + "</button>" : "") + "</div>";
          body.appendChild(card);
        }
        var topics = [];
        (d.Results || []).concat(d.RelatedTopics || []).forEach(function (t) {
          if (t.Topics) t.Topics.forEach(function (x) { topics.push(x); }); else topics.push(t);
        });
        topics = topics.filter(function (t) { return t.FirstURL && t.Text; }).slice(0, 12);
        if (topics.length) {
          any = true;
          var ul = document.createElement("ul");
          ul.className = "sr-list";
          topics.forEach(function (t) {
            var li = document.createElement("li");
            li.innerHTML = '<button type="button" class="sr-item" data-u="' + esc(t.FirstURL) + '"><b></b><span></span></button>';
            var parts = t.Text.split(" - ");
            li.querySelector("b").textContent = parts[0];
            li.querySelector("span").textContent = parts.slice(1).join(" - ") || hostOf(t.FirstURL);
            ul.appendChild(li);
          });
          body.appendChild(ul);
        }
        if (!any) body.innerHTML = '<p class="hint">No quick answer for this one. “See all results” opens the full DuckDuckGo page.</p>';
        Array.prototype.forEach.call(body.querySelectorAll("[data-u]"), function (b) {
          b.addEventListener("click", function () { go(b.getAttribute("data-u")); });
        });
      })
      .catch(function () {
        body.innerHTML = '<p class="hint">Couldn\'t reach DuckDuckGo from here. “See all results” opens it in a new tab.</p>';
      });
    tab.title = q;
  }

  function render(tab) {
    var e = tab.hist[tab.idx];
    tab.icon = "";
    if (e.type === "newtab") { tab.title = T("new_tab"); renderNewTab(tab.pane); }
    else if (e.type === "search") { renderSearch(tab.pane, e.value, tab); tab.icon = "https://icons.duckduckgo.com/ip3/duckduckgo.com.ico"; }
    else {
      tab.title = hostOf(e.value) || e.value;
      tab.icon = "https://icons.duckduckgo.com/ip3/" + hostOf(e.value) + ".ico";
      if (blocksEmbed(e.value)) renderBlocked(tab.pane, e.value);
      else renderFrame(tab.pane, e.value);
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
    addr.value = e.type === "newtab" ? "" : e.value;
    var u = entryUrl(e);
    if (u) { out.href = px(u); out.classList.remove("off"); } else { out.removeAttribute("href"); out.classList.add("off"); }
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