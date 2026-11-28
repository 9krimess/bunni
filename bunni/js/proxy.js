/* ===== Bunni proxy client =====
 * Built-in web proxy, served from Bunni's own address (no separate embed site, no third-party
 * Wisp server, nothing loaded from a CDN at runtime).
 *
 *   Scramjet 2.1.0 + scramjet-controller 0.1.0   rewrite pages so they run inside a Bunni frame
 *   libcurl-transport 2.0.6 (or epoxy 3.0.2)      does HTTP + TLS inside this page
 *   /wisp/ on the same server (server.js)          relays the encrypted TCP bytes
 *
 * Works from a sub-folder too: the service worker, its scope and the proxy prefix sit next to the
 * page (e.g. https://cdn.jsdelivr.net/gh/USER/bunni@COMMIT/index.xml -> .../bunni@COMMIT/sw.js).
 * On cdn.jsdelivr.net the proxy files come from jsDelivr's pinned npm copies of the same versions
 * (same origin, immutable URLs), because sj/ is not in the git repo. See PROXY_VENDOR in config.js.
 *
 * API (window.BunniProxy):
 *   ready                 Promise that resolves when the proxy is usable (rejects if it can't start)
 *   isReady()             true once ready
 *   attach(iframe, opts)  Promise<frame>: frame.go(url), frame.back(), frame.forward(), frame.reload(),
 *                         frame.url() (real address), frame.title(), frame.destroy();
 *                         opts.onUrl(url, title) is called whenever the page inside changes address
 *   fetch(url, init)      like window.fetch, but the request goes through the proxy transport
 *                         (for JSON / API calls: music search, AI ...). Follows redirects.
 *   wrap(url)             same-origin address for <img src>, <audio src>, links. Before the proxy is
 *                         ready (or if it is off) it returns the original url unchanged.
 *   decode(href)          proxied address -> real address (for the address bar)
 *   status()              { enabled, ready, error, transport, wisp }
 */
(function () {
  "use strict";

  var CFG = window.BUNNI_CONFIG || {};
  var ENABLED = CFG.PROXY_ENABLED !== false;
  /* folder this page is in: "/" on your own server, "/gh/USER/bunni@REF/" on jsDelivr */
  var BASE = new URL(".", location.href).pathname;
  var PREFIX = BASE + "~/sj/";
  /* where the pinned proxy files come from:
   *   "local"    -> sj/ next to this page (npm install / copy-vendor.js puts them there)
   *   "jsdelivr" -> /npm/... on cdn.jsdelivr.net (exact versions, same origin as the page there)
   *   "auto"     -> "jsdelivr" when the page itself is on cdn.jsdelivr.net, otherwise "local" */
  var VENDOR_MODE = CFG.PROXY_VENDOR === "local" || CFG.PROXY_VENDOR === "jsdelivr" ? CFG.PROXY_VENDOR
    : (location.hostname === "cdn.jsdelivr.net" ? "jsdelivr" : "local");
  var NPM = "/npm/@mercuryworkshop/";
  var V = VENDOR_MODE === "jsdelivr" ? {
    "scramjet.js": NPM + "scramjet@2.1.0/dist/scramjet.js",
    "scramjet.wasm": NPM + "scramjet@2.1.0/dist/scramjet.wasm",
    "controller.api.js": NPM + "scramjet-controller@0.1.0/dist/controller.api.js",
    "controller.inject.js": NPM + "scramjet-controller@0.1.0/dist/controller.inject.js",
    "controller.sw.js": NPM + "scramjet-controller@0.1.0/dist/controller.sw.js",
    "libcurl": NPM + "libcurl-transport@2.0.6/dist/index.mjs",
    "epoxy": NPM + "epoxy-transport@3.0.2/dist/index.mjs"
  } : {
    "scramjet.js": BASE + "sj/scramjet.js",
    "scramjet.wasm": BASE + "sj/scramjet.wasm",
    "controller.api.js": BASE + "sj/controller.api.js",
    "controller.inject.js": BASE + "sj/controller.inject.js",
    "controller.sw.js": BASE + "sj/controller.sw.js",
    "libcurl": BASE + "sj/libcurl/index.js",
    "epoxy": BASE + "sj/epoxy/index.js"
  };
  /* libcurl is the default: in testing, epoxy 2.1.20-1 (epoxy-transport 3.0.2) failed on www.youtube.com
   * with hyper::Error(Http2, PROTOCOL_ERROR) because YouTube's response headers (~20 KB) are larger
   * than epoxy's HTTP/2 header-list limit (~16 KB). libcurl 2.0.6 loaded the same pages. */
  var TRANSPORT = CFG.PROXY_TRANSPORT === "epoxy" ? "epoxy" : "libcurl";
  /* a CDN can't run /wisp/: there PROXY_WISP must name your relay (your Northflank server's /wisp/) */
  var WISP = CFG.PROXY_WISP || (VENDOR_MODE === "jsdelivr" ? "" : (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/wisp/");

  var controller = null, transport = null, util = null, isReady = false, lastError = null;
  var PREFIX_RE = /\/~\/sj\/[a-z0-9]+\/[a-z0-9]+\/(.*)$/i;

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script");
      s.src = src;
      s.onload = function () { res(); };
      s.onerror = function () { rej(new Error("couldn't load " + src)); };
      document.head.appendChild(s);
    });
  }

  function waitForController() {
    if (navigator.serviceWorker.controller) return Promise.resolve();
    return new Promise(function (res, rej) {
      var t = setTimeout(function () { rej(new Error("service worker didn't take control (try reloading)")); }, 15000);
      navigator.serviceWorker.addEventListener("controllerchange", function () { clearTimeout(t); res(); }, { once: true });
    });
  }

  function start() {
    if (!ENABLED) return Promise.reject(new Error("proxy is switched off (PROXY_ENABLED: false)"));
    if (!WISP) return Promise.reject(new Error("set PROXY_WISP in js/config.js to your relay, e.g. wss://api.daylit.net/wisp/ (this host can't run /wisp/)"));
    if (!("serviceWorker" in navigator)) return Promise.reject(new Error("this browser has no service workers here (private window, file://, or plain http on a non-localhost address)"));
    var sw = navigator.serviceWorker;
    return sw.getRegistrations().then(function (regs) {
      /* remove the old, broken /proxy-sw.js if a visitor still has it */
      return Promise.all(regs.map(function (r) {
        var w = r.active || r.waiting || r.installing;
        if (w && /\/proxy-sw\.js(\?|$)/.test(w.scriptURL)) return r.unregister();
      }));
    }).then(function () {
      /* sw.js is told where controller.sw.js is (same origin only; checked again in sw.js) */
      var swUrl = BASE + "sw.js" + (VENDOR_MODE === "jsdelivr" ? "?c=" + encodeURIComponent(V["controller.sw.js"]) : "");
      return sw.register(swUrl, { scope: BASE, updateViaCache: "none" });
    }).then(function () { return sw.ready; })
      .then(waitForController)
      .then(function () { return loadScript(V["scramjet.js"]); })
      .then(function () { return loadScript(V["controller.api.js"]); })
      .then(function () { return import(V[TRANSPORT]); })
      .then(function (mod) {
        var T = mod.default;
        transport = TRANSPORT === "libcurl" ? new T({ websocket: WISP }) : new T({ wisp: WISP });
        return transport.init ? transport.init() : null;
      })
      .then(function () {
        var C = window.$scramjetController;
        controller = new C.Controller({
          serviceworker: navigator.serviceWorker.controller,
          transport: transport,
          config: {
            prefix: PREFIX,
            scramjetPath: V["scramjet.js"],
            injectPath: V["controller.inject.js"],
            wasmPath: V["scramjet.wasm"]
          }
        });
        return controller.wait();
      })
      .then(function () {
        /* a frame that is never shown: its address prefix is used for images, audio and links */
        util = controller.createFrame(document.createElement("iframe"));
        isReady = true;
        document.dispatchEvent(new CustomEvent("bunni-proxy-ready"));
      })
      .catch(function (e) {
        lastError = e;
        console.warn("bunni proxy:", e);
        document.dispatchEvent(new CustomEvent("bunni-proxy-error", { detail: String(e && e.message || e) }));
        throw e;
      });
  }

  var ready = start();
  ready.catch(function () {});

  function isHttp(u) { return /^https?:\/\//i.test(String(u || "")); }

  function decode(href) {
    if (!href) return href;
    var m = PREFIX_RE.exec(String(href));
    if (!m) return href;
    var u;
    try { u = decodeURIComponent(m[1]); } catch (e) { u = m[1]; }
    /* Scramjet adds its own bookkeeping parameters ($io, $rfs, $csr, $fs ...) to addresses inside
     * the frame; they are not part of the real address, so drop them for the address bar. */
    try {
      var url = new URL(u), drop = [];
      url.searchParams.forEach(function (v, k) { if (k.charAt(0) === "$") drop.push(k); });
      if (drop.length) {
        drop.forEach(function (k) { url.searchParams.delete(k); });
        u = url.href.replace(/\?(#|$)/, "$1");
      }
    } catch (e) {}
    return u;
  }

  function wrap(u) {
    if (!isReady || !isHttp(u)) return u;
    if (PREFIX_RE.test(u)) return u;
    return location.origin + util.prefix + encodeURIComponent(String(u));
  }

  /* ---------- fetch through the transport ---------- */
  function toRawHeaders(h) {
    var out = [];
    new Headers(h || {}).forEach(function (v, k) { out.push([k, v]); });
    return out;
  }
  function bodyBuffer(body) {
    if (body == null) return Promise.resolve(null);
    if (body instanceof ArrayBuffer) return Promise.resolve(body);
    return new Response(body).arrayBuffer();
  }
  function withAbort(p, signal) {
    if (!signal) return p;
    if (signal.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
    return new Promise(function (res, rej) {
      signal.addEventListener("abort", function () { rej(new DOMException("Aborted", "AbortError")); }, { once: true });
      p.then(res, rej);
    });
  }
  function proxFetch(url, init) {
    init = init || {};
    var method = (init.method || "GET").toUpperCase();
    var headers = toRawHeaders(init.headers);
    if (typeof init.body === "string" && !headers.some(function (h) { return h[0] === "content-type"; })) {
      headers.push(["content-type", "text/plain;charset=UTF-8"]);
    }
    return withAbort(ready.then(function () { return bodyBuffer(init.body); }).then(function (body) {
      var hops = 0;
      function one(target, m, b) {
        return transport.request(new URL(target), m, b, headers, init.signal).then(function (r) {
          var loc = null;
          (r.headers || []).forEach(function (h) { if (String(h[0]).toLowerCase() === "location") loc = h[1]; });
          if (loc && [301, 302, 303, 307, 308].indexOf(r.status) !== -1 && init.redirect !== "manual" && hops++ < 10) {
            try { if (r.body && r.body.cancel) r.body.cancel(); } catch (e) {}
            var keep = r.status === 307 || r.status === 308;
            return one(new URL(loc, target).href, keep ? m : (m === "HEAD" ? "HEAD" : "GET"), keep ? b : null);
          }
          var h = new Headers();
          (r.headers || []).forEach(function (x) { try { h.append(x[0], x[1]); } catch (e) {} });
          var nullBody = [101, 103, 204, 205, 304].indexOf(r.status) !== -1 || m === "HEAD";
          var status = r.status >= 200 && r.status <= 599 ? r.status : 502;
          var res = new Response(nullBody ? null : r.body, { status: status, statusText: r.statusText || "", headers: h });
          try { Object.defineProperty(res, "url", { value: target }); } catch (e) {}
          return res;
        });
      }
      return one(String(url), method, body);
    }), init.signal);
  }

  /* fetch(): through the proxy when it's ready; if the proxy can't start, fall back to a direct
   * request so music search and the AI still work on hosts without the proxy (config switch). */
  function smartFetch(url, init) {
    if (!isHttp(url)) return fetch(url, init);
    if (!ENABLED) return fetch(url, init);
    var direct = CFG.PROXY_FALLBACK_DIRECT !== false;
    return ready.then(function () {
      return proxFetch(url, init).catch(function (e) {
        /* transport-level failure (e.g. /wisp/ unreachable on a static host). HTTP errors
         * like 404/429 are normal responses and never get here. */
        if (!direct || (e && e.name === "AbortError")) throw e;
        console.warn("bunni proxy: request failed through the proxy, trying directly:", e);
        return fetch(url, init);
      });
    }, function () {
      if (!direct) throw lastError || new Error("proxy unavailable");
      return fetch(url, init);
    });
  }

  /* ---------- frames (browser tabs, entertainment) ---------- */
  function attach(iframe, opts) {
    opts = opts || {};
    return ready.then(function () {
      var f = controller.createFrame(iframe);
      var last = "", lastTitle = "", timer = 0;
      function current() {
        try { return decode(iframe.contentWindow.location.href); } catch (e) { return ""; }
      }
      function title() {
        try { return (iframe.contentDocument && iframe.contentDocument.title) || ""; } catch (e) { return ""; }
      }
      function check() {
        var u = current(), t = title();
        if (!isHttp(u)) return;
        if (u !== last || t !== lastTitle) {
          var changed = u !== last;
          last = u; lastTitle = t;
          if (opts.onUrl) try { opts.onUrl(u, t, changed); } catch (e) { console.error(e); }
        }
      }
      iframe.addEventListener("load", check);
      /* single-page sites (YouTube, Reddit...) change address with history.pushState and never
       * fire "load", so also look every half second. Same-origin, so this is a cheap property read. */
      timer = setInterval(check, 500);
      return {
        raw: f,
        go: function (u) { f.go(u); },
        back: function () { f.back(); },
        forward: function () { f.forward(); },
        reload: function () { f.reload(); },
        url: current,
        title: title,
        destroy: function () {
          clearInterval(timer);
          iframe.removeEventListener("load", check);
          var i = controller.frames.indexOf(f);
          if (i !== -1) controller.frames.splice(i, 1);
        }
      };
    });
  }

  window.BunniProxy = {
    ready: ready,
    isReady: function () { return isReady; },
    attach: attach,
    fetch: smartFetch,
    wrap: wrap,
    decode: decode,
    status: function () {
      return { enabled: ENABLED, ready: isReady, error: lastError ? String(lastError.message || lastError) : null, transport: TRANSPORT, wisp: WISP, vendor: VENDOR_MODE, base: BASE };
    }
  };
})();
