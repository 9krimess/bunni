/* ===== viCe: how school web filters work =====
 * The article lives in js/apps/vice-content.js and loads the first time viCe opens.
 * Links inside the page (#how, #src-3 ...) scroll inside viCe instead of changing
 * Bunni's address (which would switch apps).
 */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var body = $("vice-body"), scroller = $("vice-scroll"), loaded = false;

  function load() {
    if (loaded) return;
    loaded = true;
    var s = document.createElement("script");
    s.src = "js/apps/vice-content.js";
    s.onload = function () { body.innerHTML = window.BUNNI_VICE_HTML || "<p>viCe couldn't load.</p>"; reveal(); markActive(); };
    s.onerror = function () { loaded = false; body.innerHTML = '<p class="hint">viCe couldn\'t load. Check your connection and open it again.</p>'; };
    document.body.appendChild(s);
  }
  function go(id) {
    var el = body.querySelector("#" + CSS.escape(id));
    if (!el) return;
    var smooth = !(window.BunniMotion && (window.BunniMotion.reduced() || window.BunniMotion.lite()));
    scroller.scrollTo({ top: el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 12, behavior: smooth ? "smooth" : "auto" });
    if (/^src-/.test(id)) { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
  }
  body.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    e.preventDefault();
    go(a.getAttribute("href").slice(1));
  });
  Array.prototype.forEach.call(document.querySelectorAll("#vice-tabs [data-to]"), function (b) {
    b.addEventListener("click", function () { go(b.getAttribute("data-to")); });
  });
  /* cards rise in as they scroll into view, the way Bunni's other panels rise in.
     Skipped in Lite mode, with reduced motion, or where the browser can't watch scrolling cheaply. */
  function reveal() {
    var cards = body.querySelectorAll(".vice-card");
    var still = window.BunniMotion && (window.BunniMotion.reduced() || window.BunniMotion.lite());
    if (still || !window.IntersectionObserver) return;
    Array.prototype.forEach.call(body.querySelectorAll(".vice-grid"), function (g) {
      Array.prototype.forEach.call(g.children, function (c, i) { c.style.setProperty("--n", Math.min(i, 5)); });
    });
    var io = new IntersectionObserver(function (list) {
      list.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("vin"); io.unobserve(en.target); } });
    }, { root: scroller, rootMargin: "0px 0px -6% 0px" });
    Array.prototype.forEach.call(cards, function (c) { io.observe(c); });
    body.classList.add("vice-anim");
  }
  /* highlight the section you're reading (checked at most ~6 times a second) */
  var tick = 0;
  function markActive() {
    var secs = body.querySelectorAll(".vice-sec"), cur = null, top = scroller.getBoundingClientRect().top + 90;
    Array.prototype.forEach.call(secs, function (s) { if (s.getBoundingClientRect().top <= top) cur = s.id; });
    Array.prototype.forEach.call(secs, function (s) { s.classList.toggle("here", s.id === cur); });
    Array.prototype.forEach.call(document.querySelectorAll("#vice-tabs [data-to]"), function (b) { b.classList.toggle("on", b.getAttribute("data-to") === cur); });
  }
  scroller.addEventListener("scroll", function () {
    if (tick) return;
    tick = setTimeout(function () { tick = 0; markActive(); }, 160);
  }, { passive: true });
  document.addEventListener("bunni-app-open", function (e) { if (e.detail === "vice") load(); });
  if (window.BunniActiveApp === "vice") load();
})();
