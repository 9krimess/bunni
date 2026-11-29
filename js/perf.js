/* ===== Bunni performance helper =====
 * - pauses every animation while the tab is in the background
 * - Performance "Auto": measures the frame rate for a few seconds after Bunni opens.
 *   If this device can't keep up (under ~40 fps), Lite mode switches on and stays on here.
 */
(function () {
  "use strict";
  var root = document.documentElement;
  var P = window.BunniPrefs;

  function onVis() { root.classList.toggle("bunni-hidden", document.hidden); }
  document.addEventListener("visibilitychange", onVis);
  onVis();

  function isLite() { return root.getAttribute("data-lite") === "on"; }

  function notice(text) {
    var host = document.getElementById("notif-toasts");
    if (!host) return;
    var el = document.createElement("div");
    el.className = "notif-toast";
    el.innerHTML = "<b>Bunni</b><span></span>";
    el.lastChild.textContent = text;
    host.appendChild(el);
    setTimeout(function () { el.remove(); }, 7000);
  }

  /* average frame time over ~3 s while the home screen is animating */
  function probe(cb) {
    if (!window.requestAnimationFrame) return;
    var frames = 0, slow = 0, start = 0, last = 0;
    function step(t) {
      if (document.hidden) return; /* background tabs throttle frames; don't judge them */
      if (!start) { start = last = t; requestAnimationFrame(step); return; }
      frames++;
      if (t - last > 34) slow++;
      last = t;
      if (t - start < 3000) { requestAnimationFrame(step); return; }
      var fps = frames / ((t - start) / 1000);
      cb(fps, slow / Math.max(1, frames));
    }
    requestAnimationFrame(step);
  }

  function maybeProbe() {
    if (!P || P.get("perf") !== "auto" || isLite()) return;
    try { if (localStorage.getItem("bunni-slow") === "0") return; } catch (e) {}
    probe(function (fps, slowShare) {
      window.BunniFps = Math.round(fps);
      if (fps >= 40 && slowShare < 0.25) return;
      try { localStorage.setItem("bunni-slow", "1"); } catch (e) {}
      P.set("perf", "auto"); /* re-applies; "auto" now sees the slow flag */
      notice("Bunni switched to Lite mode so it runs smoother on this device. Change it in Settings → Motion & animation.");
    });
  }
  /* wait for the opening animations to settle, then measure */
  if (document.readyState === "complete") setTimeout(maybeProbe, 2500);
  else addEventListener("load", function () { setTimeout(maybeProbe, 2500); });

  window.BunniPerf = {
    probe: probe,
    /* Settings: "Auto" again forgets an earlier measurement */
    resetAuto: function () { try { localStorage.removeItem("bunni-slow"); } catch (e) {} }
  };
})();
