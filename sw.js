/* Bunni proxy service worker (replaces the old /proxy-sw.js).
 * It only answers requests under /~/sj/<id>/ (pages, images, audio and scripts loaded through
 * the proxy). Every other request (Bunni itself, Supabase, chat...) goes to the network untouched.
 * The actual network work happens in the Bunni page (js/proxy.js) through the epoxy transport. */
importScripts("/sj/controller.sw.js");

self.addEventListener("fetch", function (event) {
  if ($scramjetController.shouldRoute(event)) {
    event.respondWith($scramjetController.route(event));
  }
});
