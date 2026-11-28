/* ===== Bunni Entertainment =====
 * Two underlined dropdowns above the frame: category (Movies & TV / Anime) and Sources.
 * Sources and their addresses come from BUNNI_CONFIG.ENTERTAINMENT_SOURCES (js/config.js).
 * External sites load through the proxy (BunniProxy.wrap) so the frame stays same-origin.
 */
(function () {
  "use strict";

  var CFG = window.BUNNI_CONFIG || {};
  var SOURCES = CFG.ENTERTAINMENT_SOURCES || [];
  var CATS = CFG.ENTERTAINMENT_CATEGORIES || [];
  var T = window.BunniI18n.t;
  var $ = function (id) { return document.getElementById(id); };
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* sources that have a URL for the given category id */
  function sourcesFor(catId) {
    return SOURCES.filter(function (s) {
      return s && s.urls && s.urls[catId];
    });
  }

  var cat = lsGet("bunni-ent-cat", CATS[0] && CATS[0].id);
  if (!CATS.some(function (c) { return c.id === cat; })) cat = CATS[0] && CATS[0].id;

  /* src must be valid FOR THE CURRENT CATEGORY, not just exist in the full list */
  var src = lsGet("bunni-ent-src", "");
  if (!sourcesFor(cat).some(function (s) { return s.id === src; })) {
    var firstSrc = sourcesFor(cat)[0];
    src = firstSrc ? firstSrc.id : "";
  }

  var frame = $("ent-frame"), now = $("ent-now"), out = $("ent-newtab");
  var loaded = false;

  var CHECK = '<svg class="dd-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  /* generic custom dropdown */
  function makeDropdown(root, getItems, onPick, labelFn) {
    var trig = root.querySelector(".dd-trigger"), menu = root.querySelector(".dd-menu");
    function render() {
      menu.innerHTML = "";
      getItems().forEach(function (it) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "dd-item" + (it.on ? " on" : "");
        b.setAttribute("role", "menuitemradio");
        b.setAttribute("aria-checked", it.on ? "true" : "false");
        b.innerHTML = '<span class="dd-tick">' + (it.on ? CHECK : "") + '</span><span class="dd-name"></span>' + (it.sub ? '<span class="dd-sub"></span>' : "");
        b.querySelector(".dd-name").textContent = it.label;
        if (it.sub) b.querySelector(".dd-sub").textContent = it.sub;
        b.addEventListener("click", function () { close(); onPick(it.id); });
        menu.appendChild(b);
      });
      if (labelFn) root.querySelector(".dd-label").textContent = labelFn();
    }
    function open() {
      closeAll();
      render();
      menu.hidden = false;
      root.classList.add("open");
      trig.setAttribute("aria-expanded", "true");
    }
    function close() {
      menu.hidden = true;
      root.classList.remove("open");
      trig.setAttribute("aria-expanded", "false");
    }
    trig.addEventListener("click", function (e) {
      e.stopPropagation();
      if (menu.hidden) open(); else close();
    });
    root._close = close;
    render();
    return { render: render };
  }
  function closeAll() {
    Array.prototype.forEach.call(document.querySelectorAll(".dd"), function (d) { if (d._close) d._close(); });
  }
  document.addEventListener("click", function (e) { if (!e.target.closest(".dd")) closeAll(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeAll(); });

  function catLabel() {
    var c = CATS.filter(function (x) { return x.id === cat; })[0];
    return c ? c.label : "";
  }

  /* current source; falls back to first valid one if src drifted */
  function current() {
    var list = sourcesFor(cat);
    return list.filter(function (s) { return s.id === src; })[0] || list[0] || null;
  }

  var catDD = makeDropdown($("ent-cat-dd"), function () {
    return CATS.map(function (c) { return { id: c.id, label: c.label, on: c.id === cat }; });
  }, function (id) {
    cat = id;
    lsSet("bunni-ent-cat", id);
    /* if the old src has no URL for the new category, drop to first valid */
    if (!sourcesFor(cat).some(function (s) { return s.id === src; })) {
      var first = sourcesFor(cat)[0];
      src = first ? first.id : "";
      lsSet("bunni-ent-src", src);
    }
    catDD.render();
    srcDD.render();
    load();
  }, catLabel);

  var srcDD = makeDropdown($("ent-src-dd"), function () {
    return sourcesFor(cat).map(function (s) {
      var u = s.urls && s.urls[cat];
      var host = "";
      try { host = new URL(u).hostname.replace(/^www\./, ""); } catch (e) {}
      return { id: s.id, label: s.name, sub: host, on: s.id === src };
    });
  }, function (id) { src = id; lsSet("bunni-ent-src", id); srcDD.render(); load(); });

  function load() {
    var s = current();
    var u = s && s.urls && s.urls[cat];
    if (!u) {
      frame.src = "about:blank";
      now.textContent = "No address set for this source yet (edit js/config.js).";
      out.removeAttribute("href");
      return;
    }
    var proxied = (window.BunniProxy && BunniProxy.wrap) ? BunniProxy.wrap(u) : u;
    loaded = true;
    frame.src = proxied;
    now.textContent = s.name + " · " + catLabel();
    out.href = proxied;
  }

  document.addEventListener("bunni-app-open", function (e) {
    if (e.detail === "entertainment" && !loaded) load();
  });
  document.addEventListener("bunni-lang", function () { srcDD.render(); catDD.render(); });
})();