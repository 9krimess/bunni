/* ===== Bunni notifications =====
 * One place for everything: Bunni update notes (BUNNI_CONFIG.UPDATES) and chat messages
 * (DMs, group chats, the channel you're in, calls).
 * Where it shows:
 *  - the Bunni menu (taskbar start button): latest notifications at the top, plus a badge
 *  - a bell on the taskbar, which opens the full list
 *  - a bell on the home screen's top bar (handy when the taskbar is off)
 * Settings → Notifications turns each part on or off.
 */
(function () {
  "use strict";

  var P = window.BunniPrefs, CFG = window.BUNNI_CONFIG || {}, TB = window.BunniTaskbar;
  var $ = function (id) { return document.getElementById(id); };
  var SEEN_KEY = "bunni-seen-update", CHAT_KEY = "bunni-notices-v2";
  /* what "already read" is compared with: the version, plus NOTES_REV when the notes for the
     same version get new items (so they show as unread again without changing the version) */
  var VERSION = String(CFG.VERSION || "1.2") + (CFG.NOTES_REV ? "-r" + CFG.NOTES_REV : "");
  var UPDATES = CFG.UPDATES || [];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/></svg>';
  var SPARK = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z"/><path d="M19 15.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" opacity=".7"/></svg>';
  var CHAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>';
  var PHONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg>';

  /* ---------- data ---------- */
  function chatNotices() {
    if (window.BunniChatNotices) return window.BunniChatNotices.list();
    try { return JSON.parse(lsGet(CHAT_KEY, "[]")) || []; } catch (e) { return []; }
  }
  function updateUnread() { return P.get("notifUpdates") && UPDATES.length && lsGet(SEEN_KEY, "") !== VERSION; }
  function items() {
    var out = [];
    if (P.get("notifUpdates")) UPDATES.forEach(function (u, i) {
      out.push({ kind: "update", idx: i, title: u.title || ("Bunni v" + u.version), body: (u.items || [])[0] || "", at: Date.parse(u.date || "") || 0, read: i > 0 || !updateUnread(), version: u.version });
    });
    chatNotices().forEach(function (n, i) {
      out.push({ kind: /call/i.test(n.title) ? "call" : "message", idx: i, title: n.title, body: n.body, at: n.at, read: !!n.read });
    });
    /* unread first, then newest */
    return out.sort(function (a, b) { return (a.read - b.read) || (b.at - a.at); });
  }
  function unread() { return items().filter(function (x) { return !x.read; }).length; }

  function markAllRead() {
    lsSet(SEEN_KEY, VERSION);
    markChatRead();
    refresh();
  }
  function markChatRead() {
    if (window.BunniChatNotices) return window.BunniChatNotices.markRead();
    var list = chatNotices(); list.forEach(function (n) { n.read = true; }); lsSet(CHAT_KEY, JSON.stringify(list));
  }
  function clearAll() {
    lsSet(SEEN_KEY, VERSION);
    if (window.BunniChatNotices) window.BunniChatNotices.clear(); else lsSet(CHAT_KEY, "[]");
    refresh();
  }
  function ago(t) {
    if (!t) return "";
    var s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 60) return "now";
    if (s < 3600) return Math.floor(s / 60) + " min";
    if (s < 86400) return Math.floor(s / 3600) + " h";
    if (s < 86400 * 7) return Math.floor(s / 86400) + " d";
    return new Date(t).toLocaleDateString([], { day: "numeric", month: "short" });
  }

  function rowHTML(x, i) {
    var ico = x.kind === "update" ? SPARK : x.kind === "call" ? PHONE : CHAT;
    return '<button type="button" class="nf-row nf-' + x.kind + (x.read ? "" : " unread") + '" data-kind="' + x.kind + '" data-idx="' + x.idx + '" style="--n:' + i + '">' +
      '<span class="nf-ico">' + ico + "</span>" +
      '<span class="nf-txt"><span class="nf-top"><b>' + esc(x.title) + "</b><time>" + esc(x.kind === "update" ? "v" + x.version : ago(x.at)) + "</time></span>" +
      "<small>" + esc(x.body) + "</small></span>" + (x.read ? "" : '<i class="nf-dot" aria-label="Unread"></i>') + "</button>";
  }
  function emptyHTML(filter) {
    return '<div class="nf-empty"><span class="nf-empty-shape">' + BELL + "</span><b>All caught up</b><small>" +
      (filter === "message" ? "New chat messages show up here." : "Updates and chat messages show up here.") + "</small></div>";
  }

  /* ---------- the full panel (from the bells) ---------- */
  var panel = document.createElement("div");
  panel.className = "tb-pop nf-panel"; panel.id = "nf-panel"; panel.hidden = true;
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Notifications");
  document.body.appendChild(panel);
  if (TB) TB.addPop(panel);
  var filter = "all";
  function renderPanel() {
    var list = items().filter(function (x) { return filter === "all" || (filter === "update" ? x.kind === "update" : x.kind !== "update"); });
    panel.innerHTML =
      '<div class="nf-head"><h3>Notifications</h3><button type="button" class="pill-btn ghost" data-nf="read">Mark all read</button><button type="button" class="icon-btn sm" data-nf="settings" aria-label="Notification settings">' + (window.BunniShell ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/></svg>' : "") + "</button></div>" +
      '<div class="nf-filters" role="tablist">' + [["all", "All"], ["update", "Updates"], ["message", "Messages"]].map(function (f) {
        return '<button type="button" class="chip-pick' + (filter === f[0] ? " on" : "") + '" data-filter="' + f[0] + '">' + f[1] + "</button>";
      }).join("") + "</div>" +
      '<div class="nf-list">' + (list.length ? list.map(rowHTML).join("") : emptyHTML(filter)) + "</div>" +
      (list.length ? '<div class="nf-foot"><button type="button" class="pill-btn ghost" data-nf="clear">Clear all</button></div>' : "") +
      (!window.BunniCurrentUser ? '<p class="hint nf-hint">Sign in to get notified about chat messages.</p>' : "");
  }
  function openPanel(anchor) {
    if (!panel.hidden) { panel.hidden = true; return; }
    if (TB) TB.close();
    renderPanel();
    var r = anchor.getBoundingClientRect();
    panel.style.left = panel.style.right = panel.style.top = panel.style.bottom = "";
    if (r.top < innerHeight / 3) { /* bell at the top of the screen */
      panel.style.top = (r.bottom + 10) + "px";
      panel.style.right = Math.max(8, innerWidth - r.right) + "px";
      panel.style.setProperty("--ox", (r.left + r.width / 2) + "px"); panel.style.setProperty("--oy", r.top + "px");
      panel.classList.add("from-top");
    } else if (TB) { panel.classList.remove("from-top"); TB.place(panel, anchor); }
    panel.hidden = false;
    anchor.classList.add("open");
    if (TB) TB.bar.classList.add("peek");
  }
  panel.addEventListener("click", function (e) {
    var f = e.target.closest("[data-filter]"), a = e.target.closest("[data-nf]"), row = e.target.closest(".nf-row");
    if (f) { filter = f.getAttribute("data-filter"); renderPanel(); return; }
    if (a) {
      var act = a.getAttribute("data-nf");
      if (act === "read") markAllRead();
      if (act === "clear") clearAll();
      if (act === "settings") { panel.hidden = true; window.BunniSettings.open("notifications"); }
      return;
    }
    if (row) openItem(row);
  });

  function openItem(row) {
    var kind = row.getAttribute("data-kind");
    panel.hidden = true; if (TB) TB.close();
    if (kind === "update") whatsNew(+row.getAttribute("data-idx"));
    else { markChatRead(); window.BunniShell.openApp("chat"); refresh(); }
  }

  /* ---------- "What's new" dialog ---------- */
  function whatsNew(i) {
    var u = UPDATES[i || 0];
    if (!u) return;
    lsSet(SEEN_KEY, VERSION);
    var back = document.createElement("div");
    back.className = "modal-scrim nf-wn-scrim";
    back.innerHTML = '<div class="modal nf-wn" role="dialog" aria-label="What\'s new">' +
      '<div class="nf-wn-art" aria-hidden="true"><span class="w1"></span><span class="w2"></span><span class="w3"></span><b>v' + esc(u.version) + "</b></div>" +
      "<h2>" + esc(u.title || "What's new") + "</h2>" +
      '<p class="hint">' + esc(u.date ? new Date(u.date + "T12:00:00").toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" }) : "") + "</p>" +
      '<ul class="nf-wn-list">' + (u.items || []).map(function (t, k) { return '<li style="--n:' + k + '">' + esc(t) + "</li>"; }).join("") + "</ul>" +
      '<div class="modal-actions"><button type="button" class="btn" data-close>Nice</button></div></div>';
    document.body.appendChild(back);
    function close() { back.remove(); document.removeEventListener("keydown", esc2); }
    function esc2(e) { if (e.key === "Escape") close(); }
    back.addEventListener("click", function (e) { if (e.target === back || e.target.closest("[data-close]")) close(); });
    document.addEventListener("keydown", esc2);
    setTimeout(function () { var b = back.querySelector("[data-close]"); if (b) b.focus({ preventScroll: true }); }, 40);
    refresh();
  }

  /* ---------- bells + badges ---------- */
  var tbBell = null;
  if (TB) {
    tbBell = document.createElement("button");
    tbBell.type = "button"; tbBell.className = "tb-bell"; tbBell.id = "tb-bell"; tbBell.setAttribute("aria-label", "Notifications");
    tbBell.setAttribute("data-pop-anchor", "");
    tbBell.innerHTML = BELL + '<span class="nf-badge" hidden></span>';
    var wx = $("tb-wx");
    TB.bar.insertBefore(tbBell, wx);
    tbBell.addEventListener("click", function () { openPanel(tbBell); });
  }
  var homeBell = document.createElement("button");
  homeBell.type = "button"; homeBell.className = "icon-btn nf-home-bell"; homeBell.id = "nf-home"; homeBell.setAttribute("aria-label", "Notifications");
  homeBell.setAttribute("data-pop-anchor", "");
  homeBell.innerHTML = BELL + '<span class="nf-badge" hidden></span>';
  var tr = document.querySelector(".topbar-right");
  if (tr) tr.insertBefore(homeBell, $("settings-open"));
  homeBell.addEventListener("click", function () { openPanel(homeBell); });

  /* the Bunni menu: newest notifications at the top */
  var menuBox = null;
  if (TB && TB.launcher) {
    menuBox = document.createElement("div");
    menuBox.className = "tl-notifs"; menuBox.id = "tl-notifs";
    var form = TB.launcher.querySelector(".tl-search");
    TB.launcher.insertBefore(menuBox, form.nextSibling);
    menuBox.addEventListener("click", function (e) {
      var row = e.target.closest(".nf-row"), all = e.target.closest("[data-nf-all]");
      if (row) openItem(row);
      if (all) { TB.close(); openPanel(tbBell || homeBell); }
    });
  }
  function renderMenu() {
    if (!menuBox) return;
    var list = items(), n = unread();
    var show = list.filter(function (x) { return !x.read; }).slice(0, 2);
    if (!show.length) show = list.slice(0, 1);
    menuBox.innerHTML = '<div class="tl-nf-head"><p class="drawer-label">Notifications' + (n ? ' <span class="nf-count">' + n + "</span>" : "") + '</p><button type="button" class="pill-btn ghost" data-nf-all>See all</button></div>' +
      (show.length ? show.map(rowHTML).join("") : '<p class="hint tl-nf-none">All caught up.</p>');
  }

  function refresh() {
    var n = unread(), badge = P.get("notifBadge");
    [tbBell, homeBell].forEach(function (b) {
      if (!b) return;
      var el = b.querySelector(".nf-badge");
      el.hidden = !n || !badge; el.textContent = n > 9 ? "9+" : String(n);
      b.classList.toggle("has-new", !!n);
    });
    var st = $("tb-start");
    if (st) st.classList.toggle("has-new", !!n && badge);
    homeBell.hidden = !P.get("notifHomeBell");
    renderMenu();
    if (!panel.hidden) renderPanel();
  }

  document.addEventListener("bunni-notices", refresh);
  window.addEventListener("storage", function (e) { if (e.key === CHAT_KEY || e.key === SEEN_KEY) { if (window.BunniChatNotices) window.BunniChatNotices.reload(); refresh(); } });
  P.on(function (k) { if (/^notif|^\*$/.test(k)) refresh(); });
  if (window.BunniAuth) window.BunniAuth.onChange(refresh);
  document.addEventListener("pointerdown", function (e) {
    if (panel.hidden || e.target.closest("#nf-panel, [data-pop-anchor]")) return;
    panel.hidden = true; [tbBell, homeBell].forEach(function (b) { if (b) b.classList.remove("open"); });
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") panel.hidden = true; });
  setInterval(function () { if (!panel.hidden) renderPanel(); }, 60000);

  window.BunniNotify = { refresh: refresh, open: function () { openPanel(tbBell && tbBell.offsetParent ? tbBell : homeBell); }, whatsNew: whatsNew, markAllRead: markAllRead, clear: clearAll, unread: unread, items: items };
  refresh();
})();
