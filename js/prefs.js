/* ===== Bunni preferences store =====
 * Every setting lives in one localStorage entry ("bunni-prefs") as JSON.
 * Loaded in <head> so look-related settings apply before the first paint.
 *   BunniPrefs.get(key)       current value (or its default)
 *   BunniPrefs.set(key, val)  save + re-apply + fire "bunni-prefs" on document
 *   BunniPrefs.on(fn)         fn(key, value) after every change
 * Theme mode / accent and language keep their own older keys (theme.js, i18n.js).
 */
(function () {
  "use strict";
  var KEY = "bunni-prefs";
  var sysReduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  var DEFAULTS = {
    /* appearance */
    followSystem: false, contrast: "standard", shape: "round", textSize: 100, font: "nunito",
    displayHeadings: true, wallpaper: "shapes", wallpaperUrl: "", wallpaperSrc: "url", glass: true, tileStyle: "colourful",
    /* home */
    greeting: true, clock: true, clockFormat: "auto", clockSeconds: false, showDate: true,
    weatherWidget: true, homeSearch: false, logoSize: 100, tileSize: "m", tileLabels: true, homeLayout: "center",
    /* taskbar */
    taskbar: true, tbPosition: "bottom", tbStyle: "floating", tbAutoHide: "never", tbClock: true,
    tbWeather: true, tbLabels: false, tbRunning: true, tbSize: "comfy",
    tbPinned: ["entertainment", "browser", "games", "music", "chat", "ai"],
    /* location + weather */
    locMode: "unset", locName: "", locLat: null, locLon: null, tempUnit: "c", windUnit: "kmh",
    weatherRefresh: 30, feelsLike: true, weatherAnim: true,
    /* motion */
    motion: sysReduce ? "reduced" : "full", motionSpeed: 100, ripples: true, parallax: true, sweep: true,
    appAnim: "grow", intro: true, bgSpin: true,
    /* performance: "auto" turns Lite mode on for Chromebooks and slow devices; "on" / "off" force it */
    perf: "auto",
    /* seasonal effects: "auto" picks by date (leaves, turkeys, Halloween, snow, New Year); or one of them; or "off" */
    fx: "auto", fxAmount: "normal", fxWhere: "home",
    /* browser + apps */
    engine: "duckduckgo", linksIn: "bunni", chatButton: true, musicHistory: true, confirmCloseTabs: false,
    /* AI app: which AI opens ("bunni", "akash", "carpathian", "duck"), and whether Bunni AI remembers the chat */
    aiProvider: "bunni", aiHistory: true,
    /* language + region */
    dateStyle: "auto", weekStart: "mon",
    /* accessibility */
    underlineLinks: false, bigTargets: false, boldText: false, focusAlways: false,
    /* keyboard */
    hotkeys: true,
    /* notifications */
    notifUpdates: true, notifMessages: true, notifPopups: true, notifBadge: true, notifSound: true, notifBg: true, notifHomeBell: true
  };

  var store = {};
  try { store = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { store = {}; }
  var subs = [];

  function get(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : DEFAULTS[k]; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }
  function set(k, v) {
    store[k] = v; save(); apply();
    subs.forEach(function (fn) { try { fn(k, v); } catch (e) { console.error(e); } });
    document.dispatchEvent(new CustomEvent("bunni-prefs", { detail: { key: k, value: v } }));
  }
  function on(fn) { subs.push(fn); }

  /* settings that are pure CSS: write them onto <html> as data-* attributes / variables */
  var ATTRS = ["contrast", "shape", "font", "wallpaper", "tileStyle", "tileSize", "homeLayout", "tbPosition",
    "tbStyle", "tbAutoHide", "tbSize", "motion", "appAnim", "perf"];
  var FLAGS = ["displayHeadings", "glass", "tileLabels", "taskbar", "tbLabels", "bgSpin", "underlineLinks",
    "bigTargets", "boldText", "focusAlways", "chatButton", "parallax", "tbClock", "weatherAnim", "ripples", "notifBadge", "notifHomeBell"];

  /* Lite mode: same look, far less work for the graphics chip (no blur, no spinning background,
     cheap app animations). Auto = on for ChromeOS, low-memory or 2-core devices, or when Bunni
     measured low frame rates here before (see js/perf.js). */
  function slowDevice() {
    var n = navigator || {};
    if (/\bCrOS\b/.test(n.userAgent || "")) return true;
    if (n.deviceMemory && n.deviceMemory <= 4) return true;
    if (n.hardwareConcurrency && n.hardwareConcurrency <= 2) return true;
    try { if (localStorage.getItem("bunni-slow") === "1") return true; } catch (e) {}
    return false;
  }
  function lite() { var v = get("perf"); return v === "on" || (v === "auto" && slowDevice()); }

  function apply() {
    var r = document.documentElement;
    r.setAttribute("data-lite", lite() ? "on" : "off");
    ATTRS.forEach(function (k) { r.setAttribute("data-" + k.toLowerCase(), get(k)); });
    FLAGS.forEach(function (k) { r.setAttribute("data-" + k.toLowerCase(), get(k) ? "on" : "off"); });
    r.style.setProperty("--text-scale", (get("textSize") / 100).toFixed(2));
    r.style.setProperty("--logo-scale", (get("logoSize") / 100).toFixed(2));
    /* "Upload" pictures are painted by js/wallpaper.js (they live in IndexedDB) */
    if (get("wallpaperSrc") !== "upload") {
      var url = get("wallpaperUrl");
      r.style.setProperty("--wall-img", url ? 'url("' + String(url).replace(/["\\]/g, "") + '")' : "none");
    }
  }
  apply();

  window.BunniPrefs = {
    get: get, set: set, on: on, DEFAULTS: DEFAULTS,
    all: function () { var o = {}; Object.keys(DEFAULTS).forEach(function (k) { o[k] = get(k); }); return o; },
    replace: function (obj) { store = obj || {}; save(); apply(); document.dispatchEvent(new CustomEvent("bunni-prefs", { detail: { key: "*" } })); },
    reset: function () { store = {}; save(); apply(); document.dispatchEvent(new CustomEvent("bunni-prefs", { detail: { key: "*" } })); },
    reduced: function () { return get("motion") !== "full"; },
    lite: lite, slowDevice: slowDevice
  };
})();
