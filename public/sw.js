/* KOVA service worker — routes /~/sj/ (scramjet) traffic through the controller */
importScripts("/controller/controller.sw.js");

addEventListener("fetch", (e) => {
	if ($scramjetController.shouldRoute(e)) {
		e.respondWith($scramjetController.route(e));
	}
});
