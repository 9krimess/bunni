/* ===== Bunni Music =====
 * Find and play music without leaving Bunni.
 *  - Discover: mixes and songs show straight away, before you search (js/apps/music-picks.js).
 *  - Search: songs or videos, results right in the app (no new tabs).
 *    Uses the YouTube Data API when a key is set in js/config.js (most reliable),
 *    otherwise free public search servers (Piped / Invidious) listed in config.
 *  - Two ways to play, picked automatically:
 *      1. YouTube's official embedded player (IFrame Player API) – video + sound.
 *      2. Audio mode – the song's sound through a public Invidious server, in a normal
 *         <audio> element. Used when YouTube's player can't run on this page
 *         ("Error 153": Bunni opened as a file, inside a sandboxed embed, or a host that
 *         hides the page address), when YouTube's player is blocked, or for songs whose
 *         uploader doesn't allow playing outside YouTube.
 *  - It keeps playing while you use any other Bunni app; controls in the app and on the taskbar.
 *  - Up next queue, recently played, paste a link, keyboard: Space = play/pause in the app.
 */
(function () {
  "use strict";

  var CFG = window.BUNNI_CONFIG || {};
  var PICKS = (window.BUNNI_MUSIC_PICKS && window.BUNNI_MUSIC_PICKS.mixes) || [];
  var $ = function (id) { return document.getElementById(id); };
  var RECENT_KEY = "bunni-music-recent", QUEUE_KEY = "bunni-music-queue", VOL_KEY = "bunni-music-vol";
  var msg = $("music-msg"), resultsEl = $("music-results");
  var recentEl = $("music-recent"), queueEl = $("music-queue");
  var discoverEl = $("music-discover"), foundEl = $("music-found"), mdList = $("md-list"), mdMixes = $("md-mixes");

  function lsJson(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(sec) {
    sec = Math.max(0, Math.floor(+sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return (h ? h + ":" + (m < 10 ? "0" : "") : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }
  function thumbOf(v) { return "https://i.ytimg.com/vi/" + v + "/mqdefault.jpg"; }
  function ytUrl(t) { return t && t.v ? "https://www.youtube.com/watch?v=" + t.v : t && t.list ? "https://www.youtube.com/playlist?list=" + t.list : "https://www.youtube.com/"; }
  /* plain text, or text + an "Open on YouTube" link for when nothing else works */
  function setMsg(t, yt) {
    msg.textContent = t || "";
    if (t && yt) {
      var a = document.createElement("a");
      a.className = "music-msg-link"; a.href = ytUrl(yt); a.target = "_blank"; a.rel = "noopener";
      a.textContent = "Open on YouTube ↗";
      msg.appendChild(document.createTextNode(" ")); msg.appendChild(a);
    }
  }
  function stagger(list) { Array.prototype.forEach.call(list.children, function (li, i) { li.style.setProperty("--n", i); }); }

  /* ---------- links ---------- */
  /* link → { v: videoId?, list: playlistId? } */
  function parse(text) {
    text = (text || "").trim();
    if (/^[\w-]{11}$/.test(text)) return { v: text };
    if (!/[./]/.test(text) || /\s/.test(text)) return null;
    var u;
    try { u = new URL(/^https?:/i.test(text) ? text : "https://" + text); } catch (e) { return null; }
    var h = u.hostname.replace(/^(www|m|music)\./, "");
    var v = null, list = u.searchParams.get("list");
    if (h === "youtu.be") v = u.pathname.slice(1, 12);
    else if (/(^|\.)youtube\.com$/.test(h) || h === "youtube-nocookie.com") {
      v = u.searchParams.get("v");
      var m = /^\/(shorts|embed|live)\/([\w-]{11})/.exec(u.pathname);
      if (m) v = m[2];
    } else return null;
    if (v && !/^[\w-]{11}$/.test(v)) v = null;
    if (list && !/^[\w-]+$/.test(list)) list = null;
    if (!v && !list) return null;
    return { v: v, list: list };
  }

  /* ---------- servers ---------- */
  var filter = "songs";
  var PIPED = CFG.MUSIC_PIPED_APIS || ["https://api.piped.private.coffee", "https://pipedapi.ducks.party"];
  var INVID = CFG.MUSIC_INVIDIOUS_APIS || ["https://yt.chocolatemoo53.com"];
  var goodServer = lsJson("bunni-music-server", null);

  function getJson(url, ms) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 8000);
    return fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }, function (e) { clearTimeout(timer); throw e; });
  }
  /* try a list of servers in order (the one that worked last time first) */
  function firstOk(bases, key, fn) {
    var good = lsJson(key, null), list = bases.slice();
    if (good) list.sort(function (a, b) { return (b === good) - (a === good); });
    var i = 0;
    function next() {
      if (i >= list.length) return Promise.reject(new Error("all"));
      var b = list[i++];
      return fn(b).then(function (r) { if (good !== b) { good = b; lsSet(key, b); } return r; }, next);
    }
    return next();
  }

  /* ---------- search ---------- */
  function viaYouTubeApi(q) {
    var url = "https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=25&videoEmbeddable=true&safeSearch=moderate" +
      (filter === "songs" ? "&videoCategoryId=10" : "") + "&q=" + encodeURIComponent(q) + "&key=" + encodeURIComponent(CFG.YOUTUBE_API_KEY);
    return getJson(url).then(function (d) {
      return (d.items || []).map(function (it) {
        var sn = it.snippet || {};
        return { v: it.id && it.id.videoId, title: decode(sn.title), author: decode(sn.channelTitle), dur: 0 };
      });
    });
  }
  var decoder = document.createElement("textarea");
  function decode(s) { decoder.innerHTML = s || ""; return decoder.value; }

  function viaPiped(base, q) {
    var f = filter === "songs" ? "music_songs" : "videos";
    return getJson(base + "/search?q=" + encodeURIComponent(q) + "&filter=" + f).then(function (d) {
      return (d.items || []).filter(function (it) { return it.type === "stream" && /[?&]v=/.test(it.url || ""); }).map(function (it) {
        return { v: (/[?&]v=([\w-]{11})/.exec(it.url) || [])[1], title: it.title, author: String(it.uploaderName || "").replace(/ - Topic$/, ""), dur: it.duration > 0 ? it.duration : 0 };
      });
    });
  }
  function viaInvidious(base, q) {
    return getJson(base + "/api/v1/search?type=video&q=" + encodeURIComponent(q + (filter === "songs" ? " song" : ""))).then(function (d) {
      return (Array.isArray(d) ? d : []).filter(function (it) { return it.type === "video"; }).map(function (it) {
        return { v: it.videoId, title: it.title, author: String(it.author || "").replace(/ - Topic$/, ""), dur: it.lengthSeconds || 0 };
      });
    });
  }

  function searchAll(q) {
    var tries = [];
    if (CFG.YOUTUBE_API_KEY) tries.push({ id: "yt", run: function () { return viaYouTubeApi(q); } });
    PIPED.forEach(function (b) { tries.push({ id: b, run: function () { return viaPiped(b, q); } }); });
    INVID.forEach(function (b) { tries.push({ id: b, run: function () { return viaInvidious(b, q); } }); });
    if (goodServer) tries.sort(function (a, b) { return (b.id === goodServer) - (a.id === goodServer); });
    var i = 0;
    function next() {
      if (i >= tries.length) return Promise.reject(new Error("all"));
      var t = tries[i++];
      return t.run().then(function (list) {
        list = list.filter(function (r) { return r.v && /^[\w-]{11}$/.test(r.v); });
        if (!list.length && i < tries.length) return next();
        if (goodServer !== t.id) { goodServer = t.id; lsSet("bunni-music-server", t.id); }
        return list;
      }, next);
    }
    return next();
  }

  /* ---------- views: Discover (before any search) and search results ---------- */
  function showView(which) {
    var found = which === "found";
    if (foundEl.hidden === !found) return;
    discoverEl.hidden = found; foundEl.hidden = !found;
    var el = found ? foundEl : discoverEl;
    el.classList.remove("view-in"); void el.offsetWidth; el.classList.add("view-in");
  }

  var lastQuery = "", searchSeq = 0, results = [];
  function runSearch(q) {
    q = (q || "").trim();
    if (!q) return;
    var link = parse(q);
    if (link) { playLink(link); $("music-q").value = ""; return; }
    lastQuery = q;
    var my = ++searchSeq;
    showView("found");
    setMsg("");
    resultsEl.innerHTML = Array(7).join('<li class="mr-skel"></li>');
    stagger(resultsEl);
    searchAll(q).then(function (list) {
      if (my !== searchSeq) return;
      results = list;
      renderResults();
      if (!list.length) setMsg("No results for “" + q + "”. Try different words.");
    }, function () {
      if (my !== searchSeq) return;
      resultsEl.innerHTML = "";
      setMsg("Music search is busy right now (the free search servers didn't answer). Try again in a minute, pick a mix from Discover, or paste a YouTube link into the search box.");
    });
  }

  var ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15L20 12z"/></svg>';
  var ICON_ADD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h11M4 12h11M4 17h7M18 13v8M14 17h8"/></svg>';
  var ICON_SPARK = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2zM19 15.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z"/></svg>';
  var ICON_EQ = '<span class="mr-eq" aria-hidden="true"><b></b><b></b><b></b></span>';
  function trackRow(t, opts) {
    var li = document.createElement("li");
    li.className = "mr-item" + (cur && t.v && cur.v === t.v ? " playing" : "");
    li.setAttribute("data-v", t.v || "");
    li.innerHTML = '<button type="button" class="mr-main"><span class="mr-art">' + (t.v ? '<img alt="" loading="lazy" src="' + esc(thumbOf(t.v)) + '">' : "") + "<i>" + ICON_PLAY + "</i>" + ICON_EQ + "</span>" +
      '<span class="mr-text"><b></b><small></small></span></button>' +
      (opts && opts.noAdd ? "" : '<button type="button" class="icon-btn sm mr-add" aria-label="Add to Up next" title="Add to Up next">' + ICON_ADD + "</button>") +
      (opts && opts.remove ? '<button type="button" class="icon-btn sm mr-rm" aria-label="Remove" title="Remove">✕</button>' : "");
    li.querySelector(".mr-text b").textContent = t.title || "Untitled";
    li.querySelector(".mr-text small").textContent = (t.author || "YouTube") + (t.dur ? " · " + fmt(t.dur) : "");
    var img = li.querySelector("img");
    if (img) img.addEventListener("error", function () { img.remove(); });
    li.querySelector(".mr-main").addEventListener("click", function () { opts && opts.onPlay ? opts.onPlay() : playTrack(t); });
    var add = li.querySelector(".mr-add");
    if (add) add.addEventListener("click", function () { enqueue(t); });
    var rm = li.querySelector(".mr-rm");
    if (rm) rm.addEventListener("click", function () { opts.remove(); });
    return li;
  }
  /* playing one song from a list lines up the rest of that list after it, like a radio */
  function renderList(el, list) {
    el.innerHTML = "";
    var frag = document.createDocumentFragment();
    list.forEach(function (t, i) {
      frag.appendChild(trackRow(t, { onPlay: function () { queue = list.slice(i + 1, i + 26); saveQueue(); playTrack(t); } }));
    });
    el.appendChild(frag);
    stagger(el);
  }
  function renderResults() { renderList(resultsEl, results); }

  /* ---------- Discover ---------- */
  var SHAPES = { foryou: "cookie12", pop: "sunny", hiphop: "clover", chill: "flower8", rock: "pentagon", kpop: "burst", throwback: "cookie6" };
  function song(a) { return { v: a[0], title: a[1], author: a[2], dur: a[3] || 0 }; }
  function forYou() {
    /* two from every mix, mixed together, then what you played lately */
    var out = [], seen = {};
    for (var r = 0; r < 2; r++) PICKS.forEach(function (m) { var s = m.songs[r]; if (s && !seen[s[0]]) { seen[s[0]] = 1; out.push(song(s)); } });
    return out;
  }
  var mixes = [{ id: "foryou", name: "For you", list: forYou, more: "top hits" }].concat(PICKS.map(function (m) {
    return { id: m.id, name: m.name, list: function () { return m.songs.map(song); }, more: m.name + " hits" };
  }));
  var mixOn = lsJson("bunni-music-mix", "foryou"), mdSongs = [];
  function renderMixes() {
    mdMixes.innerHTML = "";
    mixes.forEach(function (m, i) {
      var first = m.list()[0];
      var b = document.createElement("button");
      b.type = "button";
      b.className = "mx-card" + (m.id === mixOn ? " on" : "");
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", m.id === mixOn ? "true" : "false");
      b.style.setProperty("--n", i);
      b.style.setProperty("--shape", "var(--" + (SHAPES[m.id] || "cookie9") + ")");
      b.setAttribute("data-mix", m.id);
      var face = m.id === "foryou" ? '<span class="mx-face">' + ICON_SPARK + "</span>" : first ? '<img alt="" loading="lazy" src="' + esc(thumbOf(first.v)) + '">' : "";
      b.innerHTML = '<span class="mx-shape' + (m.id === "foryou" ? " mx-foryou" : "") + '"><span class="mx-halo"></span>' + face + '<span class="mx-play">' + ICON_PLAY + "</span></span><b></b>";
      b.querySelector(":scope > b").textContent = m.name;
      var img = b.querySelector("img");
      if (img) img.addEventListener("error", function () { img.remove(); });
      b.addEventListener("click", function (e) {
        /* the little play button on the card plays the whole mix; the card itself opens it */
        if (e.target.closest(".mx-play") || mixOn === m.id) { pickMix(m.id); playAll(false); return; }
        pickMix(m.id);
      });
      mdMixes.appendChild(b);
    });
  }
  function pickMix(id) {
    var m = mixes.filter(function (x) { return x.id === id; })[0] || mixes[0];
    mixOn = m.id; lsSet("bunni-music-mix", m.id);
    Array.prototype.forEach.call(mdMixes.children, function (b) {
      var on = b.getAttribute("data-mix") === m.id;
      b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false");
    });
    $("md-list-title").textContent = m.name;
    $("md-more").textContent = m.id === "foryou" ? "More top hits" : "More " + m.name;
    mdSongs = m.list();
    renderList(mdList, mdSongs);
    markPlaying();
  }
  function playAll(shuffle) {
    var list = mdSongs.slice();
    if (shuffle) for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = list[i]; list[i] = list[j]; list[j] = x; }
    if (!list.length) return;
    queue = list.slice(1); saveQueue(); playTrack(list[0]);
  }
  $("md-play").addEventListener("click", function () { playAll(false); });
  $("md-shuffle").addEventListener("click", function () { playAll(true); });
  $("md-more").addEventListener("click", function () {
    var m = mixes.filter(function (x) { return x.id === mixOn; })[0] || mixes[0];
    $("music-q").value = m.more;
    runSearch(m.more);
  });
  $("mf-back").addEventListener("click", function () { searchSeq++; lastQuery = ""; $("music-q").value = ""; setMsg(""); showView("discover"); });

  /* ---------- queue + recent ---------- */
  var queue = lsJson(QUEUE_KEY, []), history = [], cur = null;
  function saveQueue() { lsSet(QUEUE_KEY, queue.slice(0, 100)); renderQueue(); }
  function enqueue(t) {
    queue.push(t); saveQueue();
    setMsg("Added “" + (t.title || "song") + "” to Up next.");
    if (!cur) next();
  }
  function renderQueue() {
    queueEl.innerHTML = "";
    if (!queue.length) { queueEl.innerHTML = '<li class="hint">Use + on a song to line it up here.</li>'; return; }
    queue.forEach(function (t, i) {
      queueEl.appendChild(trackRow(t, { noAdd: true,
        onPlay: function () { queue.splice(0, i + 1); saveQueue(); playTrack(t); },
        remove: function () { queue.splice(i, 1); saveQueue(); } }));
    });
    stagger(queueEl);
  }
  function remember(t) {
    if (window.BunniPrefs && !window.BunniPrefs.get("musicHistory")) return;
    var key = (t.v || "") + "|" + (t.list || "");
    var list = lsJson(RECENT_KEY, []).filter(function (r) { return ((r.v || "") + "|" + (r.list || "")) !== key; });
    list.unshift({ v: t.v, list: t.list, title: t.title, author: t.author, dur: t.dur });
    lsSet(RECENT_KEY, list.slice(0, 20));
    renderRecent();
  }
  function renderRecent() {
    var list = lsJson(RECENT_KEY, []);
    recentEl.innerHTML = "";
    if (!list.length) { recentEl.innerHTML = '<li class="hint">Nothing yet. Songs you play show up here.</li>'; return; }
    list.forEach(function (r) {
      if (!r.v && r.list) recentEl.appendChild(trackRow({ v: "", title: r.title || "Playlist", author: "Playlist" }, { noAdd: true, onPlay: function () { playLink({ list: r.list }); } }));
      else if (r.v) recentEl.appendChild(trackRow(r, {}));
    });
    stagger(recentEl);
  }
  document.addEventListener("bunni-music-cleared", renderRecent);
  $("mq-clear").addEventListener("click", function () { queue = []; saveQueue(); });

  /* =====================================================================
   * Playback
   * mode "yt": YouTube's embedded player. mode "audio": <audio> through Invidious.
   * ===================================================================== */
  var playing = false, fails = 0, mode = null;
  /* YouTube's player needs the page's address (sent as the "Referer"). Pages opened as a
     file (file://) or inside a sandboxed embed have none, and YouTube answers "Error 153".
     There is nothing a page can do about that, so go straight to audio mode there. */
  var NO_ORIGIN = location.protocol === "file:" || !location.origin || location.origin === "null";
  var ytBroken = NO_ORIGIN || !!CFG.MUSIC_AUDIO_ONLY;
  var audioBroken = false;
  var VOLUME = +lsJson(VOL_KEY, 80);

  /* ---------- engine 1: YouTube IFrame Player API ---------- */
  var player = null, ready = false, pending = null, apiState = 0, ytHost = "https://www.youtube.com", watchdog = 0;
  function loadApi() {
    if (apiState) return;
    apiState = 1;
    var prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () { if (prev) try { prev(); } catch (e) {} apiState = 2; makePlayer(); };
    var s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = function () { apiState = 0; ytFailed("blocked"); };
    document.head.appendChild(s);
  }
  function freshSlot() {
    var box = $("music-frame-box"), old = $("music-yt");
    if (old) old.remove();
    var d = document.createElement("div");
    d.id = "music-yt";
    box.insertBefore(d, box.firstChild);
  }
  function makePlayer() {
    ready = false;
    var vars = { autoplay: 1, rel: 0, playsinline: 1, enablejsapi: 1, origin: location.origin, widget_referrer: location.href.split("#")[0] };
    player = new YT.Player("music-yt", {
      width: "100%", height: "100%", host: ytHost, playerVars: vars,
      events: {
        onReady: function () {
          ready = true;
          try { player.setVolume(VOLUME); } catch (e) {}
          /* belt and braces: make sure the frame tells YouTube where it is */
          try { var f = player.getIframe(); if (f && !f.getAttribute("referrerpolicy")) f.setAttribute("referrerpolicy", "strict-origin-when-cross-origin"); } catch (e) {}
          if (pending) { var p = pending; pending = null; p(); }
        },
        onStateChange: function (e) {
          if (mode !== "yt") return;
          if (e.data === 1 || e.data === 2 || e.data === 3) clearTimeout(watchdog);
          playing = e.data === 1 || e.data === 3;
          if (e.data === 0) next(true);
          if (e.data === 1) { refreshTitle(); fails = 0; setMsg(""); }
          paint();
        },
        onError: function (e) {
          if (mode !== "yt") return;
          clearTimeout(watchdog);
          var c = +e.data;
          if (c === 101 || c === 150) return songFailed("embed");      /* this uploader blocks other sites: try audio for this song */
          if (c === 100) return songFailed("gone");
          if (c === 2) return songFailed("bad");
          ytFailed("config");                                          /* 5, 152, 153 and anything new: the player itself can't run here */
        }
      }
    });
  }
  /* YouTube's player can't run on this page: retry once with youtube-nocookie.com, then switch to audio mode */
  function ytFailed(why) {
    clearTimeout(watchdog);
    if (why !== "blocked" && ytHost.indexOf("nocookie") === -1) {
      ytHost = "https://www.youtube-nocookie.com";
      try { player && player.destroy(); } catch (e) {}
      player = null; ready = false; freshSlot();
      if (cur && cur.v) { pending = function () { ytLoad(cur); }; } else pending = null;
      if (window.YT && YT.Player) makePlayer();
      return;
    }
    ytBroken = true;
    try { player && player.stopVideo && player.stopVideo(); } catch (e) {}
    if (cur) startTrack(cur, true);
  }
  function ytLoad(t) {
    clearTimeout(watchdog);
    /* if nothing starts within 12 s, the player is stuck on an error screen we can't read */
    watchdog = setTimeout(function () { if (mode === "yt" && !playing) ytFailed("stuck"); }, 12000);
    if (t.list) player.loadPlaylist({ listType: "playlist", list: t.list, index: 0 });
    else player.loadVideoById(t.v);
  }
  function withYt(fn) {
    if (ready && player) return fn();
    pending = fn;
    if (apiState === 2 && !player) makePlayer();
    else loadApi();
  }

  /* ---------- engine 2: audio mode ---------- */
  var audio = new Audio();
  audio.preload = "auto";
  audio.volume = VOLUME / 100;
  var audioSeq = 0;
  function pickAudio(d, base) {
    var fmts = (d.adaptiveFormats || []).filter(function (f) { return /^audio\//.test(f.type || "") && f.url; });
    var can = function (f) { return audio.canPlayType((f.type || "").split(";")[0]) !== ""; };
    fmts = fmts.filter(can).sort(function (a, b) {
      var am = /mp4/.test(a.type) ? 1 : 0, bm = /mp4/.test(b.type) ? 1 : 0;   /* m4a first: it plays everywhere */
      return bm - am || (+b.bitrate || 0) - (+a.bitrate || 0);
    });
    var f = fmts[0] || (d.formatStreams || [])[0];
    if (!f || !f.url) return null;
    return f.url.charAt(0) === "/" ? base + f.url : f.url;
  }
  function streamOf(v) {
    return firstOk(INVID, "bunni-music-audio", function (base) {
      return getJson(base + "/api/v1/videos/" + v + "?local=true&fields=title,author,lengthSeconds,adaptiveFormats,formatStreams", 10000).then(function (d) {
        var url = pickAudio(d, base);
        if (!url) throw new Error("no audio");
        return { url: url, title: d.title, author: d.author, dur: d.lengthSeconds };
      });
    });
  }
  function audioLoad(t) {
    var my = ++audioSeq;
    showArt(t, true);
    if (t.list && !t.v) return playlistToQueue(t.list);
    streamOf(t.v).then(function (s) {
      if (my !== audioSeq || mode !== "audio") return;
      if (cur && (cur.title === "Loading…" || !cur.dur)) { cur.title = cur.title === "Loading…" ? s.title : cur.title; cur.author = cur.author === "YouTube" ? s.author : cur.author; cur.dur = s.dur; remember(cur); paint(); }
      audio.src = s.url;
      var p = audio.play();
      if (p && p.catch) p.catch(function (e) {
        if (my !== audioSeq) return;
        if (e && e.name === "NotAllowedError") { playing = false; paint(); setMsg("Press play to start the music."); }
      });
    }, function () {
      if (my !== audioSeq) return;
      songFailed("audio");
    });
  }
  function playlistToQueue(list) {
    firstOk(INVID, "bunni-music-audio", function (base) { return getJson(base + "/api/v1/playlists/" + list + "?fields=title,videos", 10000); }).then(function (d) {
      var vids = (d.videos || []).filter(function (x) { return x.videoId; }).map(function (x) { return { v: x.videoId, title: x.title, author: String(x.author || "").replace(/ - Topic$/, ""), dur: x.lengthSeconds || 0 }; });
      if (!vids.length) throw new Error("empty");
      queue = vids.slice(1).concat(queue); saveQueue();
      cur = null; playTrack(vids[0]);
    }).catch(function () { songFailed("audio"); });
  }
  audio.addEventListener("playing", function () { if (mode !== "audio") return; playing = true; fails = 0; setMsg(modeNote()); paint(); });
  audio.addEventListener("pause", function () { if (mode !== "audio") return; playing = false; paint(); });
  audio.addEventListener("ended", function () { if (mode !== "audio") return; playing = false; next(true); });
  audio.addEventListener("error", function () { if (mode !== "audio" || !audio.getAttribute("src")) return; songFailed("audio"); });

  function modeNote() {
    if (mode !== "audio") return "";
    if (NO_ORIGIN) return "Audio mode: Bunni is open as a file (or inside an embed), where YouTube's video player can't run. Songs play as sound only.";
    if (ytBroken) return "Audio mode: YouTube's video player isn't available here, so songs play as sound only.";
    return "";
  }

  /* ---------- shared ---------- */
  function showArt(t, on) {
    var art = $("music-art");
    art.hidden = !on;
    $("music-yt").style.visibility = on ? "hidden" : "";
    if (on && t) {
      var img = $("music-art-img");
      if (t.v) { img.src = thumbOf(t.v); img.hidden = false; } else img.hidden = true;
      $("music-art-tag").textContent = "Audio only";
    }
  }
  /* one song can't play: say why, try audio, and move on if there's more lined up */
  function songFailed(why) {
    var t = cur;
    if (!t) return;
    if ((why === "embed" || why === "bad") && mode === "yt" && !audioBroken) { startTrack(t, true); return; }
    var name = "“" + (t.title && t.title !== "Loading…" ? t.title : "That song") + "”";
    playing = false; paint();
    var text = why === "gone" ? name + " isn't on YouTube any more." : name + " can't play inside Bunni right now.";
    if (++fails <= 3 && queue.length) {
      setMsg(text + " Skipping to the next song…", t);
      setTimeout(function () { if (cur === t) next(true); }, 1800);
    } else {
      fails = 0;
      setMsg(text + (why === "audio" ? " The free audio server didn't answer; try again in a minute." : ""), t);
    }
  }
  /* start a track on the best engine; audio=true forces audio mode for this one */
  function startTrack(t, forceAudio) {
    var useAudio = forceAudio || ytBroken;
    $("music-idle").hidden = true;
    if (useAudio) {
      if (mode === "yt" && player && ready) try { player.stopVideo(); } catch (e) {}
      mode = "audio";
      audioLoad(t);
    } else {
      audio.pause(); audioSeq++;
      mode = "yt";
      showArt(t, false);
      withYt(function () { ytLoad(t); });
    }
    paint();
  }
  function setMedia(t) {
    if (!("mediaSession" in navigator) || !t) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: t.title || "", artist: t.author || "", artwork: t.v ? [{ src: thumbOf(t.v), sizes: "320x180", type: "image/jpeg" }] : [] });
    } catch (e) {}
  }
  if ("mediaSession" in navigator) {
    try {
      navigator.mediaSession.setActionHandler("play", function () { if (!playing) toggle(); });
      navigator.mediaSession.setActionHandler("pause", function () { if (playing) toggle(); });
      navigator.mediaSession.setActionHandler("nexttrack", function () { next(); });
      navigator.mediaSession.setActionHandler("previoustrack", prev);
    } catch (e) {}
  }

  function playTrack(t) {
    if (!t || !t.v) return;
    if (cur) history.push(cur);
    cur = { v: t.v, title: t.title, author: t.author, dur: t.dur };
    setMsg("");
    startTrack(cur);
    remember(cur);
    setMedia(cur);
    paint();
    markPlaying();
  }
  function playLink(p) {
    if (p.v && !p.list) return playTrack({ v: p.v, title: "Loading…", author: "YouTube" });
    if (cur) history.push(cur);
    cur = { v: p.v, list: p.list, title: "Playlist", author: "YouTube" };
    startTrack(cur);
    remember(cur);
    paint();
  }
  /* the real title once YouTube knows it (links, playlists) */
  function refreshTitle() {
    if (!player || !player.getVideoData || !cur) return;
    var d = player.getVideoData() || {};
    if (!d.title) return;
    var changed = d.video_id && d.video_id !== cur.v;
    if (cur.list || changed || cur.title === "Loading…") {
      cur.v = d.video_id || cur.v; cur.title = d.title; cur.author = d.author || cur.author;
      if (!cur.list) remember(cur);
      setMedia(cur);
      paint(); markPlaying();
    }
  }
  function next(auto) {
    if (mode === "yt" && cur && cur.list && player && player.getPlaylist && player.getPlaylist()) {
      var pl = player.getPlaylist(), at = player.getPlaylistIndex();
      if (at < pl.length - 1) { player.nextVideo(); return; }
    }
    if (queue.length) { var t = queue.shift(); saveQueue(); playTrack(t); return; }
    if (!auto && cur) setMsg("That was the last song. Pick a mix or search for more.");
  }
  function curTime() { return mode === "audio" ? audio.currentTime || 0 : (ready && player && player.getCurrentTime ? player.getCurrentTime() || 0 : 0); }
  function curDur() { return mode === "audio" ? (isFinite(audio.duration) ? audio.duration : (cur && cur.dur) || 0) : (ready && player && player.getDuration ? player.getDuration() || 0 : 0); }
  function seekTo(s) { if (mode === "audio") { try { audio.currentTime = s; } catch (e) {} } else if (ready && player) player.seekTo(s, true); }
  function prev() {
    if (!cur) return;
    if (curTime() > 4) { seekTo(0); return; }
    if (mode === "yt" && cur.list && player && player.getPlaylistIndex && player.getPlaylistIndex() > 0) { player.previousVideo(); return; }
    var t = history.pop();
    if (t) { queue.unshift(cur); saveQueue(); cur = null; playTrack(t); }
    else seekTo(0);
  }
  function toggle() {
    if (!cur) {
      if (queue.length) { next(); return; }
      if (window.BunniActiveApp === "music") { pickMix(mixOn); playAll(false); return; }
      if (window.BunniShell) window.BunniShell.openApp("music");
      return;
    }
    if (mode === "audio") {
      if (audio.paused) { if (!audio.getAttribute("src")) audioLoad(cur); else audio.play().catch(function () {}); }
      else audio.pause();
      return;
    }
    if (!ready || !player) return;
    if (playing) player.pauseVideo(); else player.playVideo();
  }

  /* ---------- controls: app + taskbar + floating pill ---------- */
  function markPlaying() {
    [resultsEl, mdList].forEach(function (el) {
      Array.prototype.forEach.call(el.children, function (li) { li.classList.toggle("playing", !!(cur && cur.v && li.getAttribute("data-v") === cur.v)); });
    });
  }
  var minis = [];
  function makeMini(host, cls) {
    var el = document.createElement("div");
    el.className = "mp-mini " + cls;
    el.hidden = true;
    el.innerHTML = '<button type="button" class="mp-mini-info" title="Open Music"><img alt=""><span><b></b><small></small></span></button>' +
      '<button type="button" class="mp-mini-btn mp-mini-play" aria-label="Play or pause"><svg class="i-play" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15L20 12z"/></svg><svg class="i-pause" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4.5h4.5v15H6zM13.5 4.5H18v15h-4.5z"/></svg></button>' +
      '<button type="button" class="mp-mini-btn" aria-label="Next song"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg></button>';
    el.querySelector(".mp-mini-info").addEventListener("click", function () { if (window.BunniShell) window.BunniShell.openApp("music"); });
    el.querySelector(".mp-mini-play").addEventListener("click", toggle);
    el.querySelector(".mp-mini-btn:last-child").addEventListener("click", function () { next(); });
    host.appendChild(el);
    minis.push(el);
  }
  function mountMinis() {
    var tb = $("taskbar");
    if (tb && !tb.querySelector(".mp-mini")) {
      var mini = document.createElement("div");
      mini.className = "tb-music-host";
      var wx = tb.querySelector(".tb-wx");
      tb.insertBefore(mini, wx || null);
      makeMini(mini, "mp-in-tb");
    }
    if (!document.querySelector(".mp-float")) makeMini(document.body, "mp-float");
  }

  function paint() {
    var t = cur;
    $("mp-title").textContent = t ? t.title || "Playing" : "Nothing playing";
    $("mp-artist").textContent = t ? t.author || "" : "Pick a song or a mix";
    document.documentElement.classList.toggle("music-playing", !!playing);
    document.body.classList.toggle("music-on", !!t);
    $("music-player").classList.toggle("is-playing", !!playing);
    $("music-player").classList.toggle("is-audio", mode === "audio");
    minis.forEach(function (m) {
      m.hidden = !t;
      m.classList.toggle("is-playing", !!playing);
      if (!t) return;
      var img = m.querySelector("img");
      if (t.v) { img.src = thumbOf(t.v); img.hidden = false; } else img.hidden = true;
      m.querySelector("b").textContent = t.title || "Playing";
      m.querySelector("small").textContent = t.author || "";
    });
    if ("mediaSession" in navigator) try { navigator.mediaSession.playbackState = t ? (playing ? "playing" : "paused") : "none"; } catch (e) {}
    document.title = t && playing ? "♪ " + (t.title || "") + " · Bunni" : "Bunni";
  }

  /* progress bar: only ticks while the Music app is open */
  var seek = $("mp-seek"), dragging = false;
  seek.addEventListener("input", function () { dragging = true; $("mp-cur").textContent = fmt(seek.value); });
  seek.addEventListener("change", function () { dragging = false; seekTo(+seek.value); });
  setInterval(function () {
    if (!cur || window.BunniActiveApp !== "music" || document.hidden) return;
    var d = curDur(), c = curTime();
    seek.max = Math.max(1, Math.floor(d));
    if (!dragging) seek.value = Math.floor(c);
    seek.style.setProperty("--p", (d ? Math.min(100, c / d * 100) : 0) + "%");
    $("mp-cur").textContent = fmt(dragging ? seek.value : c);
    $("mp-dur").textContent = fmt(d);
  }, 1000);
  var vol = $("mp-vol");
  vol.value = VOLUME;
  vol.addEventListener("input", function () {
    VOLUME = +vol.value; lsSet(VOL_KEY, VOLUME);
    audio.volume = VOLUME / 100;
    if (ready && player) try { player.setVolume(VOLUME); } catch (e) {}
  });
  $("mp-play").addEventListener("click", toggle);
  $("mp-next").addEventListener("click", function () { next(); });
  $("mp-prev").addEventListener("click", prev);

  /* ---------- search box + filters ---------- */
  $("music-search").addEventListener("submit", function (e) { e.preventDefault(); runSearch($("music-q").value); });
  Array.prototype.forEach.call(document.querySelectorAll("#music-filters [data-filter]"), function (b) {
    b.addEventListener("click", function () {
      filter = b.getAttribute("data-filter");
      Array.prototype.forEach.call(b.parentNode.children, function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", x === b ? "true" : "false"); });
      if (lastQuery) runSearch(lastQuery);
    });
  });
  document.addEventListener("keydown", function (e) {
    if (window.BunniActiveApp !== "music" || e.key !== " " || /input|textarea|select|button/i.test((e.target && e.target.tagName) || "")) return;
    e.preventDefault(); toggle();
  });
  /* replay the list's entrance each time the app opens, like the rest of Bunni */
  document.addEventListener("bunni-app-open", function (e) {
    if (e.detail !== "music") return;
    var v = foundEl.hidden ? discoverEl : foundEl;
    v.classList.remove("view-in"); void v.offsetWidth; v.classList.add("view-in");
  });

  mountMinis();
  renderMixes();
  pickMix(mixOn);
  renderQueue();
  renderRecent();
  paint();
  if (NO_ORIGIN) setMsg("Heads up: Bunni is open as a file, so YouTube's video player can't run here (that's YouTube's “Error 153”). Music still plays, as sound only. Put Bunni on a website to get videos too.");
  window.BunniMusic = { parse: parse, play: playLink, playTrack: playTrack, search: runSearch, toggle: toggle, next: next, enqueue: enqueue,
    state: function () { return { mode: mode, playing: playing, cur: cur, ytBroken: ytBroken, host: ytHost, time: curTime() }; } };
})();
