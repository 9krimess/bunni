/* ===== Bunni weather + location =====
 * Forecasts come from Open-Meteo (open-meteo.com): free, no API key, no account.
 * City search uses Open-Meteo's geocoding; "Use my location" uses the browser's
 * location permission, and BigDataCloud's free client lookup turns the coordinates
 * into a place name. Nothing is sent anywhere else.
 * The place you pick is kept in Bunni's settings on this device only.
 */
(function () {
  "use strict";

  var P = window.BunniPrefs;
  var CACHE = "bunni-weather-cache";
  var subs = [];
  var state = { status: "idle", data: null, error: "" };

  /* ---------- WMO weather codes → words + icon ---------- */
  function info(code) {
    var c = +code;
    if (c === 0) return { t: "Clear", k: "clear" };
    if (c === 1) return { t: "Mostly clear", k: "clear" };
    if (c === 2) return { t: "Partly cloudy", k: "partly" };
    if (c === 3) return { t: "Cloudy", k: "cloud" };
    if (c === 45 || c === 48) return { t: "Fog", k: "fog" };
    if (c >= 51 && c <= 57) return { t: "Drizzle", k: "rain" };
    if (c >= 61 && c <= 67) return { t: c >= 65 ? "Heavy rain" : "Rain", k: "rain" };
    if (c >= 71 && c <= 77) return { t: "Snow", k: "snow" };
    if (c >= 80 && c <= 82) return { t: "Showers", k: "rain" };
    if (c === 85 || c === 86) return { t: "Snow showers", k: "snow" };
    if (c >= 95) return { t: "Thunderstorm", k: "storm" };
    return { t: "—", k: "cloud" };
  }

  /* ---------- animated icons (SVG; the motion is in CSS: .wx-*) ---------- */
  var CLOUD = '<path class="wx-cloud" d="M17.5 19H8a5 5 0 1 1 1.1-9.88A6 6 0 0 1 20.6 11.5 3.75 3.75 0 0 1 17.5 19z"/>';
  function sun(cx, cy, r) {
    var rays = "";
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4, x1 = cx + Math.cos(a) * (r + 2.2), y1 = cy + Math.sin(a) * (r + 2.2), x2 = cx + Math.cos(a) * (r + 4.4), y2 = cy + Math.sin(a) * (r + 4.4);
      rays += '<line x1="' + x1.toFixed(2) + '" y1="' + y1.toFixed(2) + '" x2="' + x2.toFixed(2) + '" y2="' + y2.toFixed(2) + '"/>';
    }
    return '<g class="wx-sun" style="transform-origin:' + cx + 'px ' + cy + 'px"><g class="wx-rays">' + rays + '</g><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '"/></g>';
  }
  var MOON = '<g class="wx-moon"><path d="M15.5 3.5a8 8 0 1 0 5 13.6A7 7 0 0 1 15.5 3.5z"/><circle class="wx-star" cx="5" cy="5" r=".9"/><circle class="wx-star s2" cx="9" cy="2.6" r=".6"/></g>';
  function icon(code, isDay, cls) {
    var k = info(code).k, day = isDay === undefined ? true : !!isDay, inner = "";
    if (k === "clear") inner = day ? sun(12, 12, 4.6) : MOON;
    else if (k === "partly") inner = (day ? '<g transform="translate(-3 -3) scale(.8)">' + sun(12, 12, 4.4) + '</g>' : '<g transform="translate(-4 -4) scale(.75)">' + MOON + '</g>') + CLOUD;
    else if (k === "cloud") inner = '<path class="wx-cloud back" d="M19 13.5H11a4 4 0 1 1 .9-7.9A5 5 0 0 1 21.5 9 2.6 2.6 0 0 1 19 13.5z"/>' + CLOUD;
    else if (k === "fog") inner = '<g class="wx-fog"><line x1="3" y1="8" x2="17" y2="8"/><line x1="6" y1="12" x2="21" y2="12"/><line x1="3" y1="16" x2="15" y2="16"/><line x1="8" y1="20" x2="20" y2="20"/></g>';
    else if (k === "rain") inner = '<g transform="translate(0 -3)">' + CLOUD + '</g><g class="wx-drops"><line x1="8" y1="19" x2="7" y2="22"/><line x1="12.5" y1="19" x2="11.5" y2="22"/><line x1="17" y1="19" x2="16" y2="22"/></g>';
    else if (k === "snow") inner = '<g transform="translate(0 -3)">' + CLOUD + '</g><g class="wx-flakes"><circle cx="8" cy="20.5" r="1.1"/><circle cx="12.5" cy="21.5" r="1.1"/><circle cx="17" cy="20.5" r="1.1"/></g>';
    else if (k === "storm") inner = '<g transform="translate(0 -3)">' + CLOUD + '</g><path class="wx-bolt" d="M13 15l-3 5h3l-1.5 4L16 18h-3l1.5-3z"/>';
    return '<svg class="wx-ico wx-' + k + (day ? "" : " wx-night") + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" aria-hidden="true">' + inner + "</svg>";
  }

  /* ---------- units ---------- */
  function unitT() { return P.get("tempUnit") === "f" ? "°F" : "°C"; }
  function temp(v) { return v == null || isNaN(v) ? "–" : Math.round(v) + "°"; }
  function windLabel() { return { kmh: "km/h", mph: "mph", ms: "m/s" }[P.get("windUnit")] || "km/h"; }

  /* ---------- fetching ---------- */
  function hasPlace() { return P.get("locMode") !== "off" && P.get("locLat") != null && P.get("locLon") != null; }
  function cacheKey() { return [(+P.get("locLat")).toFixed(2), (+P.get("locLon")).toFixed(2), P.get("tempUnit"), P.get("windUnit")].join("|"); }
  function emit() { subs.forEach(function (fn) { try { fn(state); } catch (e) { console.error(e); } }); }

  function refresh(force) {
    if (P.get("locMode") === "off") { state = { status: "off", data: null }; emit(); return Promise.resolve(state); }
    if (!hasPlace()) { state = { status: "unset", data: null }; emit(); return Promise.resolve(state); }
    var key = cacheKey(), maxAge = (+P.get("weatherRefresh") || 30) * 60000;
    if (!force) {
      try {
        var c = JSON.parse(localStorage.getItem(CACHE) || "null");
        if (c && c.key === key && Date.now() - c.ts < maxAge) { state = { status: "ok", data: c.data, ts: c.ts }; emit(); return Promise.resolve(state); }
      } catch (e) {}
    }
    if (state.status !== "ok") { state = { status: "loading", data: null }; emit(); }
    var q = "https://api.open-meteo.com/v1/forecast?latitude=" + P.get("locLat") + "&longitude=" + P.get("locLon") +
      "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m,precipitation" +
      "&hourly=temperature_2m,weather_code,is_day,precipitation_probability" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max" +
      "&timezone=auto&forecast_days=7" +
      (P.get("tempUnit") === "f" ? "&temperature_unit=fahrenheit" : "") +
      "&wind_speed_unit=" + ({ kmh: "kmh", mph: "mph", ms: "ms" }[P.get("windUnit")] || "kmh");
    return fetch(q).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(function (d) {
      var ts = Date.now();
      try { localStorage.setItem(CACHE, JSON.stringify({ key: key, ts: ts, data: d })); } catch (e) {}
      state = { status: "ok", data: d, ts: ts }; emit(); return state;
    }).catch(function (e) {
      state = { status: "error", data: state.data, error: "Couldn't reach the weather service." }; emit(); return state;
    });
  }

  /* ---------- location ---------- */
  var quiet = false;
  function setPlace(mode, name, lat, lon) {
    quiet = true;
    P.set("locName", name || ""); P.set("locLat", lat); P.set("locLon", lon); P.set("locMode", mode);
    quiet = false;
    return refresh(true);
  }
  function placeName(lat, lon) {
    return fetch("https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=" + lat + "&longitude=" + lon + "&localityLanguage=en")
      .then(function (r) { return r.json(); })
      .then(function (j) { return j.city || j.locality || j.principalSubdivision || j.countryName || "My location"; })
      .catch(function () { return "My location"; });
  }
  function useDevice() {
    return new Promise(function (res, rej) {
      if (!navigator.geolocation) return rej(new Error("This browser can't share its location."));
      navigator.geolocation.getCurrentPosition(function (pos) {
        var lat = +pos.coords.latitude.toFixed(4), lon = +pos.coords.longitude.toFixed(4);
        placeName(lat, lon).then(function (n) { setPlace("device", n, lat, lon).then(res); });
      }, function (err) {
        rej(new Error(err && err.code === 1 ? "Location permission was blocked. Allow it in the browser's site settings, or pick a city instead." : "Couldn't get your location. Try picking a city instead."));
      }, { timeout: 12000, maximumAge: 30 * 60000 });
    });
  }
  function search(q) {
    q = (q || "").trim();
    if (q.length < 2) return Promise.resolve([]);
    return fetch("https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&name=" + encodeURIComponent(q))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        return (j.results || []).map(function (x) {
          return { name: x.name, region: [x.admin1, x.country].filter(Boolean).join(", "), lat: +x.latitude.toFixed(4), lon: +x.longitude.toFixed(4), cc: x.country_code };
        });
      });
  }

  /* ---------- the weather panel (opens from the home widget or the taskbar) ---------- */
  var panel, scrim;
  function fmtHour(iso) {
    var d = new Date(iso);
    var h24 = window.BunniClock ? window.BunniClock.is24() : false;
    return d.toLocaleTimeString([], h24 ? { hour: "2-digit", minute: "2-digit", hour12: false } : { hour: "numeric" });
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function panelHtml() {
    var name = esc(P.get("locName") || "Your location");
    if (state.status === "unset" || state.status === "off") {
      return '<div class="wxp-empty"><div class="wxp-empty-ico">' + icon(2, true) + '</div><h3>Where are you?</h3>' +
        '<p class="hint">Weather needs a place. Use your device location, or pick a city. It stays on this device.</p>' +
        '<div class="wxp-actions"><button type="button" class="btn" data-wx="device">Use my location</button><button type="button" class="pill-btn" data-wx="city">Choose a city</button></div><p class="form-msg" id="wxp-msg"></p></div>';
    }
    var d = state.data;
    if (!d) return '<div class="wxp-empty"><span class="m3-loader small"></span><p class="hint">' + (state.status === "error" ? esc(state.error) : "Getting the weather…") + "</p></div>";
    var c = d.current, I = info(c.weather_code), day = d.daily;
    var now = Date.now(), hours = [], h = d.hourly;
    for (var i = 0; i < h.time.length && hours.length < 12; i++) if (new Date(h.time[i]).getTime() > now - 3600000) hours.push(i);
    var lo = Math.min.apply(null, day.temperature_2m_min.slice(0, 7)), hi = Math.max.apply(null, day.temperature_2m_max.slice(0, 7));
    var html = '<div class="wxp-head"><div><p class="wxp-place">' + (P.get("locMode") === "device" ? "◉ " : "") + name + '</p><p class="hint">Updated ' +
      new Date(state.ts || now).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + '</p></div><button type="button" class="pill-btn" data-wx="change">Change</button></div>' +
      '<div class="wxp-now"><div class="wxp-big">' + icon(c.weather_code, c.is_day) + '</div><div><p class="wxp-temp">' + (c.temperature_2m == null ? "–" : Math.round(c.temperature_2m)) + '<small>' + unitT() + '</small></p>' +
      '<p class="wxp-cond">' + I.t + '</p>' + (P.get("feelsLike") ? '<p class="hint">Feels like ' + temp(c.apparent_temperature) + " · H " + temp(day.temperature_2m_max[0]) + " L " + temp(day.temperature_2m_min[0]) + "</p>" : "") + "</div></div>" +
      '<div class="wxp-chips"><span class="wxp-chip"><b>' + Math.round(c.relative_humidity_2m) + '%</b>Humidity</span><span class="wxp-chip"><b>' + Math.round(c.wind_speed_10m) + " " + windLabel() + '</b>Wind</span>' +
      '<span class="wxp-chip"><b>' + (day.precipitation_probability_max ? day.precipitation_probability_max[0] : 0) + '%</b>Rain chance</span><span class="wxp-chip"><b>' + (day.uv_index_max ? Math.round(day.uv_index_max[0]) : "–") + '</b>UV</span>' +
      '<span class="wxp-chip"><b>' + fmtHour(day.sunrise[0]) + '</b>Sunrise</span><span class="wxp-chip"><b>' + fmtHour(day.sunset[0]) + "</b>Sunset</span></div>" +
      '<p class="drawer-label">Next hours</p><div class="wxp-hours">' + hours.map(function (k, n) {
        return '<div class="wxp-hour" style="--n:' + n + '"><small>' + (n === 0 ? "Now" : fmtHour(h.time[k])) + "</small>" + icon(h.weather_code[k], h.is_day[k]) + "<b>" + temp(h.temperature_2m[k]) + "</b>" +
          (h.precipitation_probability && h.precipitation_probability[k] > 10 ? '<i class="wxp-pop">' + h.precipitation_probability[k] + "%</i>" : "<i></i>") + "</div>";
      }).join("") + "</div>" +
      '<p class="drawer-label">This week</p><div class="wxp-days">' + day.time.slice(0, 7).map(function (t, k) {
        var a = (day.temperature_2m_min[k] - lo) / ((hi - lo) || 1) * 100, b = (day.temperature_2m_max[k] - lo) / ((hi - lo) || 1) * 100;
        return '<div class="wxp-day" style="--n:' + k + '"><span class="wxp-dname">' + (k === 0 ? "Today" : new Date(t + "T12:00").toLocaleDateString([], { weekday: "short" })) + "</span>" +
          icon(day.weather_code[k], true) + '<span class="wxp-lo">' + temp(day.temperature_2m_min[k]) + '</span><span class="wxp-range"><i style="left:' + a.toFixed(1) + "%;right:" + (100 - b).toFixed(1) + '%"></i></span><span class="wxp-hi">' + temp(day.temperature_2m_max[k]) + "</span></div>";
      }).join("") + "</div>" +
      '<p class="wxp-credit">Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></p>';
    return html;
  }

  function openPanel() {
    if (!panel) {
      scrim = document.createElement("div"); scrim.className = "wxp-scrim"; scrim.hidden = true;
      panel = document.createElement("div"); panel.className = "wxp"; panel.id = "wx-panel"; panel.hidden = true;
      panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Weather");
      document.body.appendChild(scrim); document.body.appendChild(panel);
      scrim.addEventListener("click", closePanel);
      panel.addEventListener("click", function (e) {
        var b = e.target.closest("[data-wx]"); if (!b) return;
        var act = b.getAttribute("data-wx");
        if (act === "device") {
          var m = panel.querySelector("#wxp-msg"); if (m) m.textContent = "Asking the browser…";
          useDevice().catch(function (err) { var m2 = panel.querySelector("#wxp-msg"); if (m2) m2.textContent = err.message; });
        } else if (act === "city" || act === "change") { closePanel(); if (window.BunniSettings) window.BunniSettings.open("location"); }
      });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) closePanel(); });
      on(function () { if (!panel.hidden) panel.innerHTML = '<button type="button" class="icon-btn wxp-x" aria-label="Close">✕</button>' + panelHtml(); });
      panel.addEventListener("click", function (e) { if (e.target.closest(".wxp-x")) closePanel(); });
    }
    var pt = window.BunniMotion ? window.BunniMotion.lastPoint() : { x: innerWidth / 2, y: innerHeight / 2 };
    panel.style.setProperty("--ox", pt.x + "px"); panel.style.setProperty("--oy", pt.y + "px");
    panel.innerHTML = '<button type="button" class="icon-btn wxp-x" aria-label="Close">✕</button>' + panelHtml();
    panel.hidden = false; scrim.hidden = false;
    if (state.status === "ok") refresh(false);
  }
  function closePanel() { if (panel) { panel.hidden = true; scrim.hidden = true; } }

  function on(fn) { subs.push(fn); }

  P.on(function (k) {
    if (quiet || ["locLat", "locLon", "locName"].indexOf(k) !== -1) return;
    if (k === "locMode" || k === "tempUnit" || k === "windUnit" || k === "*") refresh(false);
  });
  setInterval(function () { if (hasPlace()) refresh(false); }, 5 * 60000);

  window.BunniWeather = {
    on: on, refresh: refresh, state: function () { return state; }, info: info, icon: icon, temp: temp, unit: unitT,
    useDevice: useDevice, search: search, setCity: function (c) { return setPlace("city", c.name, c.lat, c.lon); },
    clear: function () { quiet = true; P.set("locLat", null); P.set("locLon", null); P.set("locName", ""); P.set("locMode", "unset"); quiet = false; try { localStorage.removeItem(CACHE); } catch (e) {} refresh(true); },
    hasPlace: hasPlace, openPanel: openPanel, closePanel: closePanel
  };
  document.addEventListener("DOMContentLoaded", function () { refresh(false); });
})();
