/* ===== Bunni home widgets: greeting, clock, date, weather, search =====
 * Each part can be switched off in Settings → Home screen.
 */
(function () {
  "use strict";

  var P = window.BunniPrefs, W = window.BunniWeather;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- clock helpers (also used by the taskbar + weather panel) ---------- */
  function is24() {
    var f = P.get("clockFormat");
    if (f === "24") return true;
    if (f === "12") return false;
    try { return !/[ap]m|午/i.test(new Date(2020, 0, 1, 15).toLocaleTimeString()); } catch (e) { return false; }
  }
  function fmtTime(d, secs) {
    var o = { hour: is24() ? "2-digit" : "numeric", minute: "2-digit", hour12: !is24() };
    if (secs) o.second = "2-digit";
    return d.toLocaleTimeString([], o).replace(/\s?([AP]M)$/i, "\u2009$1");
  }
  function fmtDate(d, short) {
    var s = P.get("dateStyle");
    if (s === "mdy") return (d.getMonth() + 1) + "/" + d.getDate() + "/" + d.getFullYear();
    if (s === "dmy") return d.getDate() + "/" + (d.getMonth() + 1) + "/" + d.getFullYear();
    if (s === "iso") return d.toISOString().slice(0, 10);
    return d.toLocaleDateString([], short ? { weekday: "short", day: "numeric", month: "short" } : { weekday: "long", day: "numeric", month: "long" });
  }
  window.BunniClock = { is24: is24, time: fmtTime, date: fmtDate };

  function greet(h) {
    return h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : h < 22 ? "Good evening" : "Good night";
  }
  function who() {
    var A = window.BunniAuth;
    if (A && A.mode() === "user") {
      var pr = window.BunniProfile && window.BunniProfile.get();
      if (pr && pr.display) return pr.display;
      var l = A.label() || ""; return l.replace(/^@/, "");
    }
    return "";
  }

  var glance = $("glance"), clockEl = $("glance-clock"), hiEl = $("glance-hi"), dateEl = $("glance-date"), wxBtn = $("glance-wx");

  function tick() {
    var d = new Date();
    if (P.get("clock")) {
      var t = fmtTime(d, P.get("clockSeconds"));
      if (clockEl.textContent !== t) {
        var prev = clockEl.querySelectorAll(".gc-ch");
        if (prev.length === t.length) {
          /* only the digits that changed spring in again */
          t.split("").forEach(function (ch, i) {
            if (prev[i].textContent === ch) return;
            var n = document.createElement("span");
            n.className = "gc-ch"; n.style.setProperty("--n", 0); n.textContent = ch;
            clockEl.replaceChild(n, prev[i]);
          });
        } else {
          clockEl.innerHTML = t.split("").map(function (ch, i) { return '<span class="gc-ch" style="--n:' + i + '">' + ch + "</span>"; }).join("");
        }
      }
    }
    var name = who();
    hiEl.textContent = greet(d.getHours()) + (name ? ", " + name : "");
    dateEl.textContent = fmtDate(d);
  }

  function renderWx(st) {
    st = st || W.state();
    var show = P.get("weatherWidget") && P.get("locMode") !== "off";
    wxBtn.hidden = !show;
    if (!show) return;
    if (st.status === "ok" && st.data) {
      var c = st.data.current;
      wxBtn.innerHTML = W.icon(c.weather_code, c.is_day) + '<b>' + W.temp(c.temperature_2m) + '</b><span>' + W.info(c.weather_code).t +
        (P.get("locName") ? '<small> · ' + esc(P.get("locName")) + "</small>" : "") + "</span>";
      wxBtn.classList.remove("wx-cta");
    } else if (st.status === "loading") {
      wxBtn.innerHTML = '<span class="m3-loader small"></span><span>Getting the weather…</span>';
    } else if (st.status === "error" && !st.data) {
      wxBtn.innerHTML = W.icon(3, true) + "<span>Weather unavailable</span>";
    } else {
      wxBtn.innerHTML = W.icon(2, true) + "<span>Add weather</span>";
      wxBtn.classList.add("wx-cta");
    }
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  wxBtn.addEventListener("click", function () { W.openPanel(); });

  function sync() {
    var anyGlance = P.get("greeting") || P.get("clock") || P.get("showDate") || (P.get("weatherWidget") && P.get("locMode") !== "off");
    glance.hidden = !anyGlance;
    hiEl.hidden = !P.get("greeting");
    clockEl.hidden = !P.get("clock");
    dateEl.hidden = !P.get("showDate");
    $("home-search").hidden = !P.get("homeSearch");
    clockEl.textContent = "";
    tick(); renderWx();
  }

  /* ---------- home search (DuckDuckGo or whatever engine is picked) ---------- */
  $("home-search").addEventListener("submit", function (e) {
    e.preventDefault();
    var q = $("home-q").value.trim();
    if (!q) return;
    if (P.get("linksIn") === "newtab" || !window.BunniBrowser) window.open(window.BunniSearch.url(q), "_blank", "noopener");
    else { window.BunniShell.openApp("browser"); window.BunniBrowser.open(q); }
    $("home-q").value = "";
  });

  W.on(renderWx);
  P.on(function (k) { if (/^(greeting|clock|clockFormat|clockSeconds|showDate|weatherWidget|homeSearch|dateStyle|locMode|locName|\*)$/.test(k)) sync(); });
  if (window.BunniAuth) window.BunniAuth.onChange(tick);
  document.addEventListener("bunni-profile", tick);
  sync();
  setInterval(tick, 1000);
})();
