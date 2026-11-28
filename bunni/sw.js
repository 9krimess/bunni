/* Bunni proxy service worker (replaces the old /proxy-sw.js).
 * It only answers requests under <this folder>/~/sj/<id>/ (pages, images, audio and scripts loaded
 * through the proxy). Every other request (Bunni itself, Supabase, chat...) goes to the network untouched.
 * The actual network work happens in the Bunni page (js/proxy.js) through the libcurl/epoxy transport.
 *
 * Where controller.sw.js comes from:
 *   default        sj/controller.sw.js next to this file (your own server: /sj/controller.sw.js)
 *   ?c=/npm/...    set by js/proxy.js on cdn.jsdelivr.net (jsDelivr's pinned npm copy).
 *                  Only same-origin addresses are accepted. */
(function () {
  var def = new URL("sj/controller.sw.js", self.location.href);
  var src = def;
  var c = new URL(self.location.href).searchParams.get("c");
  if (c) {
    try {
      var u = new URL(c, self.location.href);
      if (u.origin === self.location.origin && /^\/npm\/@mercuryworkshop\/scramjet-controller@[0-9.]+\/dist\/controller\.sw\.js$/.test(u.pathname)) src = u;
    } catch (e) {}
  }
  importScripts(src.href);
})();

self.addEventListener("fetch", function (event) {
  if ($scramjetController.shouldRoute(event)) {
    event.respondWith($scramjetController.route(event));
  }
});
