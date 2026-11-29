/* ===== Bunni custom wallpaper: uploaded picture =====
 * Settings → Appearance → Wallpaper → Image → "Upload".
 * The picture never leaves the device. It is shrunk to screen size (max 1920 px, 1280 px in
 * Lite mode) and re-saved as WebP/JPEG (usually 100–400 KB), then kept in IndexedDB
 * ("bunni-files" → "files" → "wallpaper"). If IndexedDB is unavailable (some locked-down
 * profiles) a smaller copy goes to localStorage instead.
 * Loaded in <head> right after prefs.js so the wallpaper shows on the first paint.
 *   BunniWallpaper.upload(file)  → Promise<{ w, h, bytes }> (rejects with a friendly Error)
 *   BunniWallpaper.remove()      → Promise
 *   BunniWallpaper.info()        → { has, url, w, h, bytes } or { has: false }
 */
(function () {
  "use strict";
  var DB = "bunni-files", STORE = "files", KEY = "wallpaper", LS = "bunni-wall-fallback";
  var MAX_IN = 30 * 1024 * 1024;    /* refuse files over 30 MB before decoding anything */
  var MAX_OUT = 1.5 * 1024 * 1024;  /* stored picture must end up under 1.5 MB */
  var current = null;               /* { url, w, h, bytes } */
  var P = window.BunniPrefs;

  function openDb() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error("no-idb"));
      var rq;
      try { rq = indexedDB.open(DB, 1); } catch (e) { return rej(e); }
      rq.onupgradeneeded = function () { rq.result.createObjectStore(STORE); };
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { rej(rq.error || new Error("idb")); };
      rq.onblocked = function () { rej(new Error("idb-blocked")); };
    });
  }
  function tx(mode, fn) {
    return openDb().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(STORE, mode), st = t.objectStore(STORE), out;
        var r = fn(st);
        if (r) r.onsuccess = function () { out = r.result; };
        t.oncomplete = function () { db.close(); res(out); };
        t.onerror = t.onabort = function () { db.close(); rej(t.error || new Error("idb")); };
      });
    });
  }

  function show(rec) {
    if (current && current.url && current.url.indexOf("blob:") === 0) URL.revokeObjectURL(current.url);
    current = rec;
    paint();
    document.dispatchEvent(new CustomEvent("bunni-wallpaper", { detail: info() }));
  }
  /* write the picture into --wall-img when "Upload" is the chosen source (prefs.js handles links) */
  function paint() {
    if (!P || P.get("wallpaperSrc") !== "upload") return;
    document.documentElement.style.setProperty("--wall-img", current && current.url ? 'url("' + current.url + '")' : "none");
  }
  function info() {
    return current ? { has: true, url: current.url, w: current.w, h: current.h, bytes: current.bytes } : { has: false };
  }

  function load() {
    return tx("readonly", function (st) { return st.get(KEY); }).then(function (rec) {
      if (rec && rec.blob) show({ url: URL.createObjectURL(rec.blob), w: rec.w, h: rec.h, bytes: rec.blob.size });
      else loadLs();
    }, loadLs);
  }
  function loadLs() {
    try {
      var j = JSON.parse(localStorage.getItem(LS) || "null");
      if (j && j.data) { show({ url: j.data, w: j.w, h: j.h, bytes: j.bytes }); return; }
    } catch (e) {}
    show(null);
  }

  /* decode → shrink → re-encode. Only one small canvas is ever held in memory. */
  function decode(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file).catch(function () { return decodeImg(file); });
    }
    return decodeImg(file);
  }
  function decodeImg(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { res({ img: im, width: im.naturalWidth, height: im.naturalHeight, close: function () { URL.revokeObjectURL(u); } }); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error("That file couldn't be opened as a picture. Try a JPG, PNG or WebP.")); };
      im.src = u;
    });
  }
  function encode(canvas, type, q) {
    return new Promise(function (res) {
      if (canvas.toBlob) canvas.toBlob(function (b) { res(b); }, type, q);
      else res(null);
    });
  }
  function shrink(file) {
    var lite = P && P.lite && P.lite();
    var scr = Math.max(screen.width || 1366, screen.height || 768) * Math.min(window.devicePixelRatio || 1, 2);
    var cap = Math.min(lite ? 1280 : 1920, Math.max(1024, Math.round(scr)));
    return decode(file).then(function (bm) {
      var src = bm.img || bm, w0 = bm.width, h0 = bm.height;
      if (!w0 || !h0) throw new Error("That picture looks empty.");
      var k = Math.min(1, cap / Math.max(w0, h0));
      var w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
      var c = document.createElement("canvas"); c.width = w; c.height = h;
      var g = c.getContext("2d");
      g.fillStyle = "#000"; g.fillRect(0, 0, w, h); /* transparent PNGs get a dark backing */
      g.imageSmoothingQuality = "high";
      g.drawImage(src, 0, 0, w, h);
      if (bm.close) bm.close();
      /* WebP if the browser can make it (Chrome can), else JPEG; lower quality until it fits */
      var tries = [["image/webp", .82], ["image/webp", .7], ["image/jpeg", .8], ["image/jpeg", .65], ["image/jpeg", .5]];
      function next(i) {
        if (i >= tries.length) throw new Error("That picture is still too big after shrinking. Try a smaller one.");
        return encode(c, tries[i][0], tries[i][1]).then(function (b) {
          if (b && b.size && b.type === tries[i][0] && b.size <= MAX_OUT) { c.width = c.height = 1; return { blob: b, w: w, h: h }; }
          return next(i + 1);
        });
      }
      return next(0);
    });
  }

  function upload(file) {
    if (!file) return Promise.reject(new Error("No file picked."));
    if (file.type && !/^image\//.test(file.type)) return Promise.reject(new Error("That isn't a picture. Pick a JPG, PNG, WebP or GIF."));
    if (!file.type && !/\.(jpe?g|png|gif|webp|bmp|avif|heic)$/i.test(file.name || "")) return Promise.reject(new Error("That isn't a picture. Pick a JPG, PNG, WebP or GIF."));
    if (file.size > MAX_IN) return Promise.reject(new Error("That file is " + Math.round(file.size / 1048576) + " MB. Pick one under 30 MB."));
    return shrink(file).then(function (out) {
      var rec = { blob: out.blob, w: out.w, h: out.h, name: file.name || "", t: Date.now() };
      return tx("readwrite", function (st) { return st.put(rec, KEY); }).then(function () {
        try { localStorage.removeItem(LS); } catch (e) {}
        return out;
      }, function () { return saveLs(out); });
    }).then(function (out) {
      if (P) P.set("wallpaperSrc", "upload");
      if (P && P.get("wallpaper") !== "image") P.set("wallpaper", "image");
      return load().then(function () { return { w: out.w, h: out.h, bytes: out.blob.size }; });
    });
  }
  /* no IndexedDB: keep a data URL in localStorage (its limit is ~5 MB, so stay well under) */
  function saveLs(out) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () {
        if (fr.result.length > 2.5 * 1024 * 1024) return rej(new Error("This browser can't store a picture that big. Try a smaller one."));
        try { localStorage.setItem(LS, JSON.stringify({ data: fr.result, w: out.w, h: out.h, bytes: out.blob.size })); res(out); }
        catch (e) { rej(new Error("There isn't enough storage space left for this picture.")); }
      };
      fr.onerror = function () { rej(new Error("Couldn't save the picture.")); };
      fr.readAsDataURL(out.blob);
    });
  }

  function remove() {
    try { localStorage.removeItem(LS); } catch (e) {}
    return tx("readwrite", function (st) { return st.delete(KEY); }).catch(function () {}).then(function () {
      show(null);
      if (P && P.get("wallpaperSrc") === "upload") {
        /* nothing uploaded any more: go back to the link (if any) or the default shapes */
        P.set("wallpaperSrc", "url");
        if (!P.get("wallpaperUrl") && P.get("wallpaper") === "image") P.set("wallpaper", "shapes");
      }
    });
  }

  /* prefs.js rewrites --wall-img from the link on every change; put the upload back after it */
  if (P) P.on(function () { paint(); });
  document.addEventListener("bunni-prefs", paint);

  window.BunniWallpaper = { upload: upload, remove: remove, info: info, reload: load };
  load();
})();
