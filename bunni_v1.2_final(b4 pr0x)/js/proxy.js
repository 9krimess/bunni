/* Bunni proxy client.
 * - registers the service worker
 * - exposes BunniProxy.wrap(url) for iframes / links
 * - patches external target="_blank" anchors and window.open
 */
(function () {
  "use strict";

  var WSS  = (window.BUNNI_CONFIG && window.BUNNI_CONFIG.PROXY_WSS) || "wss://itcode.vip/api/";
  var PATH = "/__bunni_proxy__/";

  function isExternal(u) {
    try { return new URL(u, location.href).origin !== location.origin; }
    catch (e) { return false; }
  }

  /* toProxy('https://x.com/a?b=1') -> '/__bunni_proxy__/<encOrigin>/a?b=1' */
  function toProxy(u) {
    if (!u) return u;
    u = String(u).trim();
    if (!/^https?:\/\//i.test(u)) return u;
    if (!isExternal(u)) return u;
    var p = new URL(u);
    return PATH + encodeURIComponent(p.origin) + p.pathname + p.search + p.hash;
  }

  function wrap(u) { return toProxy(u); }

  function open(u, name, features) {
    return window.open(toProxy(u), name || "_blank", features || "noopener");
  }

  function patchAnchor(a) {
    if (!a || a.__bunniPatched) return;
    var href = a.getAttribute("href");
    if (!href || !/^https?:\/\//i.test(href)) return;
    if (!isExternal(href)) return;
    a.__bunniPatched = true;
    a.setAttribute("href", toProxy(href));
    if (!a.target) a.target = "_blank";
    a.setAttribute("rel", "noopener");
  }

  function scan(root) {
    var list = (root || document).querySelectorAll("a[href]");
    for (var i = 0; i < list.length; i++) patchAnchor(list[i]);
  }

  document.addEventListener("DOMContentLoaded", function () {
    scan(document);
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        for (var i = 0; i < m.addedNodes.length; i++) {
          var n = m.addedNodes[i];
          if (n.nodeType === 1) {
            if (n.tagName === "A") patchAnchor(n);
            scan(n);
          }
        }
      });
    }).observe(document.documentElement, { childList: true, subtree: true });
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/proxy-sw.js", { scope: "/" })
      .catch(function (e) { console.warn("bunni proxy sw:", e); });
  }
  /* click-time safety net: rewrite any external _blank anchor that slipped past the observer */
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var href = a.getAttribute("href");
    if (!href || !/^https?:\/\//i.test(href)) return;
    if (!isExternal(href)) return;
    if (a.__bunniPatched) return;
    a.setAttribute("href", toProxy(href));
    a.__bunniPatched = true;
    a.target = a.target || "_blank";
    a.rel = "noopener";
  }, true);
  window.BunniProxy = { wss: WSS, path: PATH, wrap: wrap, open: open, isExternal: isExternal };
})();