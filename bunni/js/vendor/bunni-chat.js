/* ===== Bunni chat: servers, channels, DMs, calls, notifications, avatars ===== */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var host = $("dm");
  if (!host) return;

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    var early = $("auth-status");
    if (early) early.textContent = "Chat could not start — the Supabase script did not load. Reload the page.";
    return;
  }

  /* ---------- 0. Server connection ---------- */
  var customURL = "", customKey = "";
  try {
    customURL = (localStorage.getItem("bunni-sb-url") || "").trim();
    customKey = (localStorage.getItem("bunni-sb-key") || "").trim();
  } catch (e) {}

  var SUPABASE_URL = customURL || "https://efifjrdhzytsykwqqjer.supabase.co";
  var SUPABASE_ANON_KEY = customKey || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVmaWZqcmRoenl0c3lrd3FxamVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUwNTQyNTksImV4cCI6MjExMDYzMDI1OX0.UNeakQd1ErhSky7qDdJI9Gq0VZTN167LTOGjjgNYXz8";
  /* inside Bunni the page already has a client (js/auth.js); share it so there is one session */
  var sb = window.BunniSupabase || window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  window.BunniSupabase = sb;
  window.BunniAuthListeners = [];
  window.BunniCurrentUser = null;
  window.BunniSetAuthUser = function (user) {
    window.BunniCurrentUser = user || null;
    window.BunniAuthListeners.forEach(function (fn) {
      try { fn(window.BunniCurrentUser); } catch (e) {}
    });
  };

  /* ---------- 1. Helpers ---------- */
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsJson(k, d) {
    try {
      var v = JSON.parse(localStorage.getItem(k) || "null");
      return v == null ? d : v;
    } catch (e) { return d; }
  }
  function cleanUsername(val) { return (val || "").trim().replace(/^@+/, "").toLowerCase(); }
  function syntheticEmail(uname) { return uname + "@bunni.app"; }
  function nowIso() { return new Date().toISOString(); }
  function initialOf(name) { return String(name || "?").trim().charAt(0).toUpperCase() || "?"; }
  function asText(v) { return v == null ? "" : String(v); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function noop() {}

  /* ---------- 2. Elements ---------- */
  var authPanel = $("auth-panel"), app = $("dc-app"), authStatus = $("auth-status");
  var tabLogin = $("tab-login"), tabSignup = $("tab-signup"), authForm = $("auth-form");
  var usernameInp = $("auth-username"), displayInp = $("auth-display"), emailInp = $("auth-email");
  var passInp = $("auth-password"), authSubmit = $("auth-submit");
  var userWrap = $("field-username-wrap"), dispWrap = $("field-display-wrap"), emailWrap = $("field-email-wrap");

  var railList = $("dc-server-list"), addServerBtn = $("dc-add-server");
  var serverNameBtn = $("dc-server-name"), serverMenuBtn = $("dc-server-menu"), sideToggle = $("dc-side-toggle");
  var channelListEl = $("dc-channel-list"), addChannelBtn = $("dc-add-channel");
  var catChannels = $("dc-cat-channels");
  var userSearch = $("user-search"), userListEl = $("dm-user-list");
  var blockedCountEl = $("blocked-count"), blockedListEl = $("blocked-list");

  var meAvBtn = $("me-avatar-btn"), meDisplayEl = $("me-display"), meUsernameEl = $("me-username");
  var avatarFile = $("avatar-file"), profileBtn = $("dc-profile-btn"), logoutBtn = $("logout-btn");

  var headIcon = $("dc-channel-icon"), peerDisplay = $("peer-display"), peerHandle = $("peer-handle");
  var callBtn = $("dm-call"), vcallBtn = $("dm-vcall"), blockBtn = $("toggle-block-btn");

  var msgsEl = $("dm-messages"), formEl = $("dm-form"), inputEl = $("dm-input"), sendBtn = $("dm-send");
  var imgBtn = $("dm-image"), fileBtn = $("dm-file"), emojiBtn = $("dm-emoji"), emojiPop = $("dm-emoji-pop");
  var imgFile = $("dm-img-file"), anyFile = $("dm-file-input"), jumpBtn = $("dm-jump");

  var callBox = $("call-box"), callVideo = $("call-video"), callStatusEl = $("call-status"), callHang = $("call-hang");
  var inviteBox = $("dc-call-invite"), inviteText = $("dc-call-invite-text");
  var inviteAccept = $("dc-call-accept"), inviteDecline = $("dc-call-decline");

  var notifToggle = $("notif-toggle"), notifList = $("notif-list"), notifCount = $("notif-count"), toastsEl = $("notif-toasts");
  var ctxMenu = $("ctx-menu");

  /* ---------- 3. State ---------- */
  var me = null;
  var profiles = [], profileMap = {};
  var iBlockedSet = {}, blockedMeSet = {};
  var avatarMap = {}, localAvatars = lsJson("bunni-avatars", {});
  var caps = { servers: false, serverChannels: false, channelIds: false };
  var servers = [], myServerRoles = {};
  var channelsByServer = {};
  var view = { kind: "dm", serverId: null, channelId: null, peerId: null };
  var lastDay = "";
  var mutedIds = {};
  (lsJson("bunni-muted", []) || []).forEach(function (id) { mutedIds[id] = true; });
  var notices = lsJson("bunni-notices-v2", []) || [];
  var dndOn = lsGet("bunni-dnd", "0") === "1";
  var rtChannel = null, rtUserId = null;

  /* ---------- 4. Toasts + notifications ---------- */
  /* Nothing technical reaches the screen: the detail goes to the console and the
     bubble says something a person can read. */
  function sanitize(text) {
    var t = asText(text);
    t = t.replace(/\s*[—–-]\s*[^.]*supabase-schema\.sql[^.]*\.?/gi, "");
    t = t.replace(/\s*[—–-]\s*run\s+PARTS?[^.]*\.?/gi, "");
    t = t.replace(/\s*run\s+supabase-schema\.sql[^.]*\.?/gi, "");
    t = t.replace(/\s*run\s+PARTS?\s*\d+[^.]*\.?/gi, "");
    t = t.replace(/\s*\(needs[^)]*\)/gi, "");
    t = t.replace(/\s*—\s*/g, " — ");
    t = t.replace(/\s{2,}/g, " ").trim();
    if (t.charAt(t.length - 1) !== "." && t.charAt(t.length - 1) !== "!" && t.charAt(t.length - 1) !== "?") t += ".";
    return t;
  }

  function toast(text, kind) {
    if (kind === "error") console.warn("[Bunni]", text);
    var clean = sanitize(text);
    if (!clean) return;
    if (!toastsEl) return;
    var el = document.createElement("div");
    el.className = "notif-toast" + (kind === "error" ? " error" : "");
    var b = document.createElement("b");
    b.textContent = kind === "error" ? "Didn't work" : "Bunni";
    var s = document.createElement("span");
    s.textContent = clean;
    el.appendChild(b);
    el.appendChild(s);
    toastsEl.appendChild(el);
    setTimeout(function () { el.remove(); }, 5000);
  }

  function saveNotices() {
    notices = notices.slice(0, 60);
    lsSet("bunni-notices-v2", JSON.stringify(notices));
    /* Bunni's notification centre (js/notify.js) lists these too */
    try { document.dispatchEvent(new CustomEvent("bunni-notices")); } catch (e) {}
  }
  function bunniPref(k) { var P = window.BunniPrefs; return P ? P.get(k) : true; }
  function unreadCount() {
    var n = 0;
    notices.forEach(function (item) { if (!item.read) n++; });
    return n;
  }
  function renderNotices() {
    if (notifCount) {
      var n = unreadCount();
      notifCount.textContent = String(n);
      notifCount.hidden = n === 0;
    }
    if (!notifList) return;
    notifList.textContent = "";
    if (!notices.length) {
      var empty = document.createElement("div");
      empty.className = "notif-empty";
      empty.textContent = "Nothing yet.";
      notifList.appendChild(empty);
      return;
    }
    notices.forEach(function (item) {
      var row = document.createElement("div");
      row.className = "notif-row" + (item.read ? "" : " unread");
      var head = document.createElement("div");
      head.className = "notif-row-head";
      var b = document.createElement("b");
      b.textContent = item.title;
      var t = document.createElement("time");
      try { t.textContent = new Date(item.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch (e) {}
      head.appendChild(b);
      head.appendChild(t);
      var body = document.createElement("span");
      body.textContent = item.body;
      row.appendChild(head);
      row.appendChild(body);
      notifList.appendChild(row);
    });
  }
  function pushNotice(title, body, opts) {
    opts = opts || {};
    if (!opts.force && !bunniPref("notifMessages")) return;
    notices.unshift({ title: title, body: asText(body), at: Date.now(), read: false, kind: "message" });
    saveNotices();
    renderNotices();
    if (dndOn && !opts.force) return;
    if (!opts.force && !bunniPref("notifPopups")) return;
    if (toastsEl) {
      var el = document.createElement("div");
      el.className = "notif-toast";
      var b = document.createElement("b");
      b.textContent = title;
      var s = document.createElement("span");
      s.textContent = asText(body);
      el.appendChild(b);
      el.appendChild(s);
      toastsEl.appendChild(el);
      setTimeout(function () { el.remove(); }, 6000);
    }
    if (opts.sound !== false && bunniPref("notifSound")) ping();
  }
  function markNoticesRead() {
    notices.forEach(function (n) { n.read = true; });
    saveNotices();
    renderNotices();
  }
  /* the notification centre reads + clears through these, so the chat's copy stays in step */
  window.BunniChatNotices = {
    list: function () { return notices.slice(); },
    markRead: markNoticesRead,
    clear: function () { notices = []; saveNotices(); renderNotices(); },
    reload: function () { notices = lsJson("bunni-notices-v2", []) || []; renderNotices(); }
  };

  var audioCtx = null;
  function ping(freq) {
    try {
      if (lsGet("bunni-chat-sound", "1") === "0") return;
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq || 680;
      gain.gain.value = 0.05;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.09);
    } catch (e) {}
  }

  if (notifToggle && notifList) {
    notifToggle.addEventListener("click", function (ev) {
      ev.stopPropagation();
      var wasHidden = notifList.hidden;
      notifList.hidden = !wasHidden;
      if (wasHidden) markNoticesRead();
    });
    document.addEventListener("click", function (ev) {
      if (!notifList.hidden && !notifList.contains(ev.target) && !notifToggle.contains(ev.target)) {
        notifList.hidden = true;
      }
    });
  }
  renderNotices();

  var titleTimer = 0, baseTitle = document.title;
  function flashTitle(text) {
    if (!document.hidden) return;
    var flip = false;
    clearInterval(titleTimer);
    titleTimer = setInterval(function () {
      document.title = flip ? baseTitle : "● " + text;
      flip = !flip;
    }, 1200);
  }
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) {
      clearInterval(titleTimer);
      document.title = baseTitle;
    }
  });

  /* ---------- 5. Avatars ---------- */
  function avatarSrc(userId) {
    var p = profileMap[userId];
    return (p && p.avatar) || avatarMap[userId] || localAvatars[userId] || "";
  }
  function avatarNode(userId, name, cls) {
    var node = avatarNodeInner(userId, name, cls);
    if (userId) {
      node.setAttribute("data-uid", userId);
      if (onlineSet[userId]) node.setAttribute("data-online", "1");
    }
    return node;
  }
  function avatarNodeInner(userId, name, cls) {
    var el = document.createElement("span");
    el.className = "dc-av" + (cls ? " " + cls : "");
    var src = avatarSrc(userId);
    if (src) {
      var img = document.createElement("img");
      img.src = src;
      img.alt = "";
      img.loading = "lazy";
      el.appendChild(img);
    } else {
      el.textContent = initialOf(name);
    }
    return el;
  }
  function fillAvatarButton(btn, userId, name) {
    if (!btn) return;
    btn.textContent = "";
    var src = avatarSrc(userId);
    if (src) {
      var img = document.createElement("img");
      img.src = src;
      img.alt = "";
      btn.appendChild(img);
    } else {
      var span = document.createElement("span");
      span.textContent = initialOf(name);
      btn.appendChild(span);
    }
    btn.title = "Change your profile picture";
  }
  function renderMe() {
    if (!me) return;
    if (meDisplayEl) meDisplayEl.textContent = me.display_name || me.username;
    if (meUsernameEl) meUsernameEl.textContent = "@" + me.username;
    fillAvatarButton(meAvBtn, me.id, me.display_name || me.username);
    if ($("pf-display")) {
      $("pf-display").value = me.display_name || "";
      if ($("pf-bio")) $("pf-bio").value = me.bio || "";
      if ($("pf-accent")) $("pf-accent").value = me.accent || "#e11d48";
      if ($("pf-banner")) $("pf-banner").value = me.banner || "#1e1229";
    }
  }

  function shrinkImage(file, max, quality, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, max / Math.max(img.width, img.height));
        var cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(img.width * scale));
        cv.height = Math.max(1, Math.round(img.height * scale));
        try {
          cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
          cb(cv.toDataURL("image/jpeg", quality || 0.85));
        } catch (e) { cb(""); }
      };
      img.onerror = function () { cb(""); };
      img.src = reader.result;
    };
    reader.onerror = function () { cb(""); };
    reader.readAsDataURL(file);
  }

  function dataUrlToBlob(dataUrl) {
    try {
      var parts = String(dataUrl).split(",");
      var mime = (parts[0].match(/:(.*?);/) || [])[1] || "image/jpeg";
      var bin = atob(parts[1]);
      var arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new Blob([arr], { type: mime });
    } catch (e) { return null; }
  }

  function uploadTo(bucketName, path, blob, contentType) {
    return Promise.resolve(sb.storage.from(bucketName).upload(path, blob, {
      upsert: true,
      contentType: contentType || "application/octet-stream"
    })).then(function (res) {
      if (res && res.error) return "";
      var pub = sb.storage.from(bucketName).getPublicUrl(path);
      return (pub && pub.data && pub.data.publicUrl) || "";
    }).catch(function () { return ""; });
  }

  function saveAvatar(file) {
    if (!file || !me) return;
    if (!/^image\//.test(file.type)) { toast("That file is not a picture.", "error"); return; }
    shrinkImage(file, 256, 0.85, function (dataUrl) {
      if (!dataUrl) { toast("That picture could not be read.", "error"); return; }
      var done = function (url, serverOk) {
        if (!url) { toast("Could not save that picture. Try a smaller one.", "error"); return; }
        if (me) me.avatar = url;
        avatarMap[me.id] = url;
        localAvatars[me.id] = url;
        lsSet("bunni-avatars", JSON.stringify(localAvatars));
        renderMe();
        renderPeople();
        refreshRowAvatars();
        if (serverOk) toast("Profile picture updated.");
        else toast("Picture saved on this device. Add the avatars storage bucket to sync it everywhere.");
      };
      var blob = dataUrlToBlob(dataUrl);
      if (!blob) { done(dataUrl, false); return; }
      uploadTo("avatars", me.id + "/avatar.jpg", blob, "image/jpeg").then(function (url) {
        var finalUrl = url || dataUrl;
        sb.from("profiles").update({ avatar: finalUrl }).eq("id", me.id).then(function (res) {
          done(finalUrl, !(res && res.error));
        }).catch(function () { done(finalUrl, false); });
      });
    });
  }

  if (meAvBtn && avatarFile) meAvBtn.addEventListener("click", function () { avatarFile.click(); });
  if ($("pf-avatar") && avatarFile) $("pf-avatar").addEventListener("click", function () { avatarFile.click(); });
  if (avatarFile) {
    avatarFile.addEventListener("change", function () {
      var file = avatarFile.files && avatarFile.files[0];
      avatarFile.value = "";
      saveAvatar(file);
    });
  }

  /* ---------- 6. Auth ---------- */
  var authMode = "login";
  function setAuthMode(next) {
    authMode = next;
    var signup = authMode === "signup";
    if (tabLogin) {
      tabLogin.classList.toggle("primary", !signup);
      tabLogin.setAttribute("aria-selected", String(!signup));
    }
    if (tabSignup) {
      tabSignup.classList.toggle("primary", signup);
      tabSignup.setAttribute("aria-selected", String(signup));
    }
    if (userWrap) userWrap.hidden = false;
    if (emailWrap) emailWrap.hidden = false;
    if (dispWrap) dispWrap.hidden = !signup;
    if (usernameInp) usernameInp.required = signup;
    if (displayInp) displayInp.required = signup;
    if (emailInp) emailInp.required = false;
    if (authSubmit) authSubmit.textContent = signup ? "Create account" : "Log in";
    if (authStatus) authStatus.textContent = "";
  }
  if (tabLogin) tabLogin.addEventListener("click", function () { setAuthMode("login"); });
  if (tabSignup) tabSignup.addEventListener("click", function () { setAuthMode("signup"); });
  setAuthMode("login");

  if (authForm) {
    authForm.addEventListener("submit", function (e) {
      e.preventDefault();
      if (authStatus) authStatus.textContent = "";
      var rawEmail = (emailInp && emailInp.value || "").trim();
      var uname = cleanUsername(usernameInp && usernameInp.value);
      var password = (passInp && passInp.value) || "";

      if (authMode === "login") {
        if (!rawEmail && !uname) {
          if (authStatus) authStatus.textContent = "Enter your @username or your email.";
          return;
        }
        if (authSubmit) authSubmit.disabled = true;
        sb.auth.signInWithPassword({ email: rawEmail || syntheticEmail(uname), password: password }).then(function (res) {
          if (authSubmit) authSubmit.disabled = false;
          if (res && res.error && authStatus) authStatus.textContent = res.error.message;
        }).catch(function (err) {
          if (authSubmit) authSubmit.disabled = false;
          if (authStatus) authStatus.textContent = (err && err.message) || "Could not log in.";
        });
        return;
      }

      var dname = (displayInp && displayInp.value || "").trim();
      if (!/^[a-z0-9_]{3,20}$/.test(uname)) {
        if (authStatus) authStatus.textContent = "Username must be 3–20 letters, numbers or underscores.";
        return;
      }
      if (!dname) {
        if (authStatus) authStatus.textContent = "Please enter a display name.";
        return;
      }
      if (authSubmit) authSubmit.disabled = true;
      sb.from("profiles").select("id").ilike("username", uname).maybeSingle().then(function (check) {
        if (check && check.data) throw new Error("@" + uname + " is already taken.");
        return sb.auth.signUp({
          email: rawEmail || syntheticEmail(uname),
          password: password,
          options: { data: { username: uname, display_name: dname, has_custom_email: !!rawEmail } }
        });
      }).then(function (up) {
        if (up && up.error) {
          if (authSubmit) authSubmit.disabled = false;
          if (authStatus) authStatus.textContent = up.error.message;
          return;
        }
        var user = up && up.data && up.data.user;
        if (!user) {
          if (authSubmit) authSubmit.disabled = false;
          if (authStatus) authStatus.textContent = "Account created — now log in.";
          return;
        }
        return sb.from("profiles").upsert({
          id: user.id,
          username: uname,
          display_name: dname,
          email: rawEmail || null
        }, { onConflict: "id" }).then(function () {
          if (authSubmit) authSubmit.disabled = false;
        });
      }).catch(function (err) {
        if (authSubmit) authSubmit.disabled = false;
        if (authStatus) authStatus.textContent = (err && err.message) || "Could not create the account.";
      });
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", function () {
      endCall(true);
      if (sigChannel) { try { sb.removeChannel(sigChannel); } catch (e) {} sigChannel = null; sigPeer = null; }
      if (ringChannel) { try { sb.removeChannel(ringChannel); } catch (e) {} ringChannel = null; }
      sb.auth.signOut();
    });
  }

  /* ---------- 7. Directory, roles, blocks, people ---------- */
  function isEitherBlocked(otherId) { return !!(iBlockedSet[otherId] || blockedMeSet[otherId]); }
  var ROLE_RANK = { owner: 3, admin: 2, mod: 1, member: 0 };
  function roleOf(id) {
    var p = profileMap[id];
    if (!p) return "member";
    var r = String(p.role || "").toLowerCase();
    if (ROLE_RANK[r]) return r;
    /* before the v1.2 SQL is run the owner is still known by username */
    if (String(p.username || "").toLowerCase() === "almondjosh") return "owner";
    return "member";
  }
  function rankOf(id) { return ROLE_RANK[roleOf(id)] || 0; }
  function iAmOwner() { return !!me && roleOf(me.id) === "owner"; }
  function iAmSiteStaff() { return !!me && rankOf(me.id) >= 2; }   /* owner + admin: the admin panel */
  var ROLE_LABEL = { owner: "Owner", admin: "Admin", mod: "Mod" };
  /* the coloured tag shown next to names: site role first, then the role in this server */
  function roleTag(id, serverId) {
    var r = roleOf(id), server = false;
    if (!ROLE_LABEL[r] && serverId && serverId !== "legacy") {
      var sr = (typeof memberRoles === "object" && memberRoles && membersLoadedFor === serverId ? memberRoles[id] : null) ||
        (me && id === me.id ? myServerRoles[serverId] : null);
      var srv = serverById(serverId);
      if (srv && srv.owner_id && srv.owner_id === id) sr = "owner";
      sr = String(sr || "").toLowerCase();
      if (ROLE_LABEL[sr]) { r = sr; server = true; }
    }
    if (!ROLE_LABEL[r]) return null;
    var t = document.createElement("span");
    t.className = "dc-role dc-role-" + r + (server ? " dc-role-server" : "");
    t.textContent = (server ? "Server " + ROLE_LABEL[r].toLowerCase() : ROLE_LABEL[r]);
    t.title = server ? "Staff in this server" : (r === "owner" ? "Bunni's owner" : r === "admin" ? "Bunni admin" : "Bunni moderator");
    return t;
  }
  function iAmStaff() {
    var r = roleOf(me && me.id);
    return r === "owner" || r === "admin" || r === "mod";
  }
  function setRole(id, role) {
    Promise.resolve(sb.rpc("bunni_set_role", { target: id, new_role: role })).then(function (res) {
      if (res && res.error && /function|schema cache/i.test(res.error.message || "")) {
        return sb.from("profiles").update({ role: role }).eq("id", id);   /* before the v1.2 SQL */
      }
      return res;
    }).then(function (res) {
      if (res && res.error) {
        toast("Role change failed: " + res.error.message, "error");
        return;
      }
      if (profileMap[id]) profileMap[id].role = role;
      renderPeople();
      toast("@" + (profileMap[id] ? profileMap[id].username : "user") + " is now " + role + ".");
    });
  }

  function loadDirectory() {
    if (!me) return Promise.resolve();
    return Promise.resolve(sb.from("profiles").select("*"))
      .then(function (res) {
        if (res && res.error) {
          return Promise.resolve(sb.from("profiles").select("id, username, display_name")).then(function (basic) {
            profiles = (basic && basic.data) || [];
          });
        }
        profiles = (res && res.data) || [];
      })
      .then(function () {
        profileMap = {};
        avatarMap = {};
        profiles.forEach(function (p) {
          profileMap[p.id] = p;
          if (p.avatar) avatarMap[p.id] = p.avatar;
        });
        if (me && profileMap[me.id]) me = profileMap[me.id];
        return Promise.resolve(sb.from("blocks").select("blocker_id, blocked_id").or("blocker_id.eq." + me.id + ",blocked_id.eq." + me.id));
      })
      .then(function (bRes) {
        iBlockedSet = {};
        blockedMeSet = {};
        ((bRes && bRes.data) || []).forEach(function (b) {
          if (b.blocker_id === me.id) iBlockedSet[b.blocked_id] = true;
          if (b.blocked_id === me.id) blockedMeSet[b.blocker_id] = true;
        });
        renderBlocked();
        renderPeople();
        renderMe();
        updateHead();
      })
      .catch(function () {});
  }

  function ensureProfile(userId, then) {
    if (!userId || profileMap[userId]) { if (then) then(); return; }
    sb.from("profiles").select("*").eq("id", userId).maybeSingle().then(function (res) {
      if (res && res.data) {
        profileMap[res.data.id] = res.data;
        profiles.push(res.data);
        if (res.data.avatar) avatarMap[res.data.id] = res.data.avatar;
        renderPeople();
      }
      if (then) then();
    }).catch(function () { if (then) then(); });
  }

  function renderBlocked() {
    if (!blockedCountEl || !blockedListEl) return;
    var ids = Object.keys(iBlockedSet);
    blockedCountEl.textContent = String(ids.length);
    blockedListEl.textContent = "";
    ids.forEach(function (id) {
      var p = profileMap[id];
      var b = document.createElement("button");
      b.type = "button";
      b.className = "dc-chip";
      b.textContent = "Unblock @" + (p ? p.username : id.slice(0, 6));
      b.addEventListener("click", function () { unblockUser(id); });
      blockedListEl.appendChild(b);
    });
  }

  function renderPeople() {
    if (!userListEl) return;
    var q = ((userSearch && userSearch.value) || "").trim().toLowerCase().replace(/^@+/, "");
    userListEl.textContent = "";
    var shown = 0;
    profiles.forEach(function (p) {
      if (!me || p.id === me.id) return;
      if (blockedMeSet[p.id]) return;
      if (q && (p.username || "").toLowerCase().indexOf(q) === -1 && (p.display_name || "").toLowerCase().indexOf(q) === -1) return;
      shown++;
      var li = document.createElement("li");
      li.className = "dc-person" + (view.kind === "dm" && view.peerId === p.id ? " active" : "");
      var avNode = avatarNode(p.id, p.display_name);
      avNode.addEventListener("click", function (ev) {
        ev.stopPropagation();
        openProfileCard(p.id);
      });
      li.appendChild(avNode);
      var meta = document.createElement("span");
      meta.className = "dc-person-meta";
      var nm = document.createElement("b");
      nm.textContent = p.display_name || p.username;
      if (p.accent) nm.style.color = p.accent;
      var hd = document.createElement("i");
      var statusLine = statusOf(p);
      hd.textContent = (statusLine || "@" + p.username) + (iBlockedSet[p.id] ? " · blocked" : "");
      var nameRow = document.createElement("span");
      nameRow.className = "dc-name-row";
      nameRow.appendChild(nm);
      var ptag = roleTag(p.id, null);
      if (ptag) nameRow.appendChild(ptag);
      meta.appendChild(nameRow);
      meta.appendChild(hd);
      li.appendChild(meta);
      li.setAttribute("data-unread-key", "dm:" + p.id);
      li.addEventListener("click", function () { openDm(p.id); });
      li.addEventListener("contextmenu", function (ev) {
        ev.preventDefault();
        openUserMenu(ev.clientX, ev.clientY, p.id);
      });
      userListEl.appendChild(li);
    });
    if (!shown) {
      var empty = document.createElement("li");
      empty.className = "dm-empty";
      empty.textContent = q ? "Nobody matches that." : "Nobody else has joined yet.";
      userListEl.appendChild(empty);
    }
  }

  function blockUser(targetId) {
    if (!me || !targetId || targetId === me.id) return;
    sb.from("blocks").insert({ blocker_id: me.id, blocked_id: targetId }).then(function (res) {
      if (res && res.error) { toast("Could not block: " + res.error.message, "error"); return; }
      iBlockedSet[targetId] = true;
      renderBlocked();
      renderPeople();
      updateHead();
      loadFeed();
      toast("Blocked.");
    });
  }
  function unblockUser(targetId) {
    if (!me || !targetId) return;
    sb.from("blocks").delete().eq("blocker_id", me.id).eq("blocked_id", targetId).then(function (res) {
      if (res && res.error) { toast("Could not unblock: " + res.error.message, "error"); return; }
      delete iBlockedSet[targetId];
      renderBlocked();
      renderPeople();
      updateHead();
      loadFeed();
      toast("Unblocked.");
    });
  }

  /* ---------- 8. Servers and channels ---------- */
  function probe(table, cols) {
    return Promise.resolve(sb.from(table).select(cols).limit(1)).then(function (res) {
      return !!(res && !res.error);
    }).catch(function () { return false; });
  }
  function detectCaps() {
    return Promise.all([
      probe("servers", "id"),
      probe("server_channels", "id"),
      probe("global_messages", "server_id")
    ]).then(function (r) {
      caps.servers = r[0];
      caps.serverChannels = r[1];
      caps.channelIds = r[2];
    }).catch(function () {});
  }

  function serverById(id) {
    for (var i = 0; i < servers.length; i++) if (servers[i].id === id) return servers[i];
    return null;
  }
  function currentServer() {
    if (view.kind !== "server") return null;
    return serverById(view.serverId) || { id: "legacy", name: "Bunni", legacy: true };
  }
  function channelsOf(serverId) { return channelsByServer[serverId] || []; }
  function currentChannel() {
    var list = channelsOf(view.serverId);
    for (var i = 0; i < list.length; i++) if (list[i].id === view.channelId) return list[i];
    return list[0] || null;
  }
  function isServerStaff(serverId) {
    if (!serverId) return false;
    if (iAmOwner()) return true;                       // owner username
    var myRole = roleOf(me && me.id);
    if (myRole === "owner" || myRole === "admin") return true;   // owner/admin role
    var srv = serverById(serverId);
    if (srv && srv.owner_id && me && srv.owner_id === me.id) return true;  // server's owner_id
    var r = myServerRoles[serverId];
    return r === "owner" || r === "admin";             // membership row
  }
  function canSeeChannel(ch) {
    if (!ch) return false;
    if (ch.legacy) return true;
    if (!ch.is_private) return true;
    return isServerStaff(ch.server_id) || ch.created_by === (me && me.id);
  }

  function loadServers() {
    return Promise.resolve(sb.from("servers").select("*").order("created_at", { ascending: true })).then(function (res) {
      if (res && res.error) {
        caps.servers = false;
        servers = [{ id: "legacy", name: "Bunni", legacy: true }];
        myServerRoles = { legacy: "owner" };
        setStatus("Servers are off: " + res.error.message + " — run PART 2 of supabase-schema.sql, then reload.", "error");
        renderRail();
        return servers;
      }
      caps.servers = true;
      servers = Array.isArray(res.data) ? res.data : [];
      return Promise.resolve(sb.from("server_members").select("server_id, role").eq("user_id", me.id)).then(function (mRes) {
        myServerRoles = {};
        ((mRes && !mRes.error && mRes.data) || []).forEach(function (r) {
          if (r) myServerRoles[r.server_id] = r.role || "member";
        });
        if (mRes && mRes.error) setStatus("Members list: " + mRes.error.message, "error");

        if (!servers.length) {
          return createServer("Bunni", true).then(function () {
            renderRail();
            return servers;
          });
        }

        var joined = null;
        for (var i = 0; i < servers.length; i++) {
          if (myServerRoles[servers[i].id]) { joined = servers[i]; break; }
        }
        if (joined) {
          setStatus("");
          renderRail();
          return servers;
        }

        // Signed in but not in a server yet: join the first one so the rail fills.
        var target = servers[0];
        return Promise.resolve(sb.from("server_members").insert({ server_id: target.id, user_id: me.id, role: "member" }))
          .then(function (ins) {
            if (ins && ins.error) {
              setStatus("Could not join “" + target.name + "”: " + ins.error.message, "error");
            } else {
              myServerRoles[target.id] = "member";
              setStatus("");
            }
            renderRail();
            return servers;
          });
      });
    }).catch(function (err) {
      setStatus("Servers: " + ((err && err.message) || "network error"), "error");
      servers = [{ id: "legacy", name: "Bunni", legacy: true }];
      myServerRoles = { legacy: "owner" };
      renderRail();
      return servers;
    });
  }

  function createServer(name, firstOne) {
    if (!me) return Promise.resolve(null);
    return Promise.resolve(sb.from("servers").insert({ name: name, owner_id: me.id }).select().single()).then(function (res) {
      if (res && res.error) {
        caps.servers = false;
        setStatus("Could not create a server: " + res.error.message + " — run PART 2 of supabase-schema.sql.", "error");
        return null;
      }
      var srv = res.data;
      return Promise.resolve(sb.from("server_members").insert({ server_id: srv.id, user_id: me.id, role: "owner" })).then(function () {
        return Promise.resolve(sb.from("server_channels").insert([
          { server_id: srv.id, name: "general", is_private: false, created_by: me.id },
          { server_id: srv.id, name: "off-topic", is_private: false, created_by: me.id }
        ]));
      }).then(function () {
        myServerRoles[srv.id] = "owner";
        setStatus("");
        if (!firstOne) toast("Server “" + srv.name + "” created.");
        return loadServers().then(function () { return srv; });
      });
    }).catch(function (err) {
      setStatus("Could not create a server: " + ((err && err.message) || "network"), "error");
      return null;
    });
  }

  function initialsOf(name) {
    var parts = String(name || "?").trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
  }

  function renderRail() {
    if (!railList) return;
    railList.textContent = "";

    var home = document.createElement("button");
    home.type = "button";
    home.className = "dc-rail-btn dc-rail-home" + (view.kind === "dm" ? " active" : "");
    home.title = "Direct messages";
    home.setAttribute("aria-label", "Direct messages");
    home.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V17A2.5 2.5 0 0 1 4 14.5z"/></svg>';
    home.setAttribute("data-unread-key", "home");
    home.addEventListener("click", function () { openDmHome(); });
    railList.appendChild(home);

    var divider = document.createElement("span");
    divider.className = "dc-rail-divider";
    railList.appendChild(divider);

    servers.forEach(function (srv) {
      if (!srv.legacy && !myServerRoles[srv.id]) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "dc-rail-btn" + (view.kind === "server" && view.serverId === srv.id ? " active" : "");
      b.title = srv.name;
      b.setAttribute("aria-label", srv.name);
      b.textContent = initialsOf(srv.name);
      b.setAttribute("data-unread-key", "s:" + srv.id);
      b.addEventListener("click", function () { openServer(srv.id); });
      b.addEventListener("contextmenu", function (ev) {
        ev.preventDefault();
        openServerMenu(ev.clientX, ev.clientY, srv);
      });
      railList.appendChild(b);
    });

    var join = document.createElement("button");
    join.type = "button";
    join.className = "dc-rail-btn dc-rail-browse";
    join.title = "Find a server";
    join.setAttribute("aria-label", "Find a server");
    join.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>';
    join.addEventListener("click", openBrowseServers);
    railList.appendChild(join);
    if (iAmSiteStaff()) {
      var adm = document.createElement("button");
      adm.type = "button";
      adm.className = "dc-rail-btn dc-rail-admin";
      adm.title = "Admin panel";
      adm.setAttribute("aria-label", "Admin panel");
      adm.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"><path d="M12 3l7 3v5.5c0 4.4-3 8-7 9.5-4-1.5-7-5.1-7-9.5V6z"/><path d="M9 12l2 2 4-4"/></svg>';
      adm.addEventListener("click", function () { if (window.BunniAdmin) window.BunniAdmin.open(); });
      railList.appendChild(adm);
    }
  }

  function loadChannels(serverId) {
    if (serverId === "legacy") return loadLegacyChannels();
    return Promise.resolve(sb.from("server_channels").select("*").eq("server_id", serverId).order("created_at", { ascending: true }))
      .then(function (res) {
        if (res && res.error) {
          caps.serverChannels = false;
          setStatus("Channels: " + res.error.message + " — using the built-in channel list.", "error");
          return loadLegacyChannels().then(function (list) {
            channelsByServer[serverId] = list;
            return list;
          });
        }
        caps.serverChannels = true;
        channelsByServer[serverId] = Array.isArray(res.data) ? res.data : [];
        return channelsByServer[serverId];
      })
      .catch(function () { return loadLegacyChannels(); });
  }
  function loadLegacyChannels() {
    return Promise.resolve(sb.from("channels").select("name").order("created_at", { ascending: true })).then(function (res) {
      var names = (res && !res.error && Array.isArray(res.data)) ? res.data.map(function (r) { return r.name; }).filter(Boolean) : [];
      if (!names.length) names = lsJson("bunni-channels", ["general", "off-topic"]);
      lsSet("bunni-channels", JSON.stringify(names));
      channelsByServer.legacy = names.map(function (n) {
        return { id: "n:" + n, server_id: "legacy", name: n, is_private: false, legacy: true };
      });
      return channelsByServer.legacy;
    }).catch(function () {
      channelsByServer.legacy = ["general", "off-topic"].map(function (n) {
        return { id: "n:" + n, server_id: "legacy", name: n, is_private: false, legacy: true };
      });
      return channelsByServer.legacy;
    });
  }

  function renderChannels() {
    if (!channelListEl) return;
    channelListEl.textContent = "";
    if (view.kind === "dm" || view.kind === "group") {
      renderGroupsInto(channelListEl);
      if (addChannelBtn) addChannelBtn.hidden = true;
      return;
    }
    if (view.kind !== "server") return;
    var list = channelsOf(view.serverId).filter(canSeeChannel);
    if (!list.length) {
      var empty = document.createElement("p");
      empty.className = "dc-side-empty";
      empty.textContent = "No channels yet.";
      channelListEl.appendChild(empty);
      if (addChannelBtn) addChannelBtn.hidden = !canManageChannels();
      return;
    }
    list.forEach(function (ch) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "dc-chan" + (ch.id === view.channelId ? " active" : "");
      var icon = document.createElement("span");
      icon.className = "dc-chan-icon";
      var mode = ch.post_mode || "everyone";
      if (ch.is_private) icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';
      else if (mode !== "everyone") icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M4 10v4h3l6 4V6L7 10z"/><path d="M16.5 9a4 4 0 0 1 0 6"/></svg>';
      else icon.textContent = "#";
      b.setAttribute("data-unread-key", "c:" + ch.id);
      var label = document.createElement("span");
      label.className = "dc-chan-name";
      label.textContent = ch.name;
      b.appendChild(icon);
      b.appendChild(label);
      b.addEventListener("click", function () { openChannel(view.serverId, ch.id); });
      b.addEventListener("contextmenu", function (ev) {
        ev.preventDefault();
        openChannelMenu(ev.clientX, ev.clientY, ch);
      });
      channelListEl.appendChild(b);
    });
    if (addChannelBtn) addChannelBtn.hidden = !canManageChannels();
  }

  function openServer(serverId) {
    view.kind = "server";
    view.serverId = serverId;
    view.peerId = null;
    var srv = currentServer();
    if (srv && !srv.legacy && srv.owner_id && me && srv.owner_id === me.id) {
      myServerRoles[srv.id] = "owner";
    }
    if (serverNameBtn) serverNameBtn.textContent = srv ? srv.name : "Bunni";
    if (catChannels) catChannels.textContent = "Channels";
    if (app) app.classList.remove("side-open");
    renderRail();
    return loadChannels(serverId).then(function (list) {
      var visible = list.filter(canSeeChannel);
      var wanted = null;
      for (var i = 0; i < visible.length; i++) if (visible[i].id === view.channelId) wanted = visible[i];
      view.channelId = wanted ? wanted.id : (visible[0] ? visible[0].id : null);
      renderChannels();
      renderPeople();
      updateHead();
      loadFeed();
      return null;
    });
  }

  function openChannel(serverId, channelId) {
    view.kind = "server";
    view.serverId = serverId;
    view.channelId = channelId;
    view.peerId = null;
    lsSet("bunni-last-channel", serverId + "|" + channelId);
    if (app) app.classList.remove("side-open");
    renderRail();
    renderChannels();
    updateHead();
    renderPeople();
    loadFeed();
  }

  function openDmHome() {
    view.kind = "dm";
    view.serverId = null;
    view.channelId = null;
    view.peerId = null;
    if (serverNameBtn) serverNameBtn.textContent = "Direct messages";
    if (catChannels) catChannels.textContent = "Direct messages";
    if (app) app.classList.remove("side-open");
    renderRail();
    renderChannels();
    renderPeople();
    updateHead();
    loadFeed();
  }

  function openDm(peerId) {
    ensureProfile(peerId, function () {
      view.kind = "dm";
      view.serverId = null;
      view.channelId = null;
      view.peerId = peerId;
      if (serverNameBtn) serverNameBtn.textContent = "Direct messages";
      if (catChannels) catChannels.textContent = "Direct messages";
      if (app) app.classList.remove("side-open");
      renderRail();
      renderChannels();
      renderPeople();
      updateHead();
      loadFeed();
      ensureSignal(peerId);
      if (inputEl) inputEl.focus();
    });
  }

  function updateHead() {
    if (typeof refreshChatExtras === "function") refreshChatExtras();
    var isDm = view.kind === "dm";
    var peer = isDm && view.peerId ? profileMap[view.peerId] : null;
    var ch = isDm ? null : currentChannel();

    if (isDm) {
      if (headIcon) headIcon.textContent = "@";
      if (peerDisplay) {
        peerDisplay.textContent = peer ? (peer.display_name || peer.username) : "Direct messages";
        peerDisplay.style.color = peer && peer.accent ? peer.accent : "";
      }
      if (peerHandle) peerHandle.textContent = peer ? "@" + peer.username + (peer.bio ? " · " + peer.bio : "") : "Pick someone on the left";
      if (callBtn) callBtn.hidden = !peer;
      if (vcallBtn) vcallBtn.hidden = !peer;
      if (blockBtn) {
        blockBtn.hidden = !peer;
        blockBtn.textContent = peer && iBlockedSet[peer.id] ? "Unblock" : "Block";
      }
      var blocked = peer && isEitherBlocked(peer.id);
      if (inputEl) {
        inputEl.disabled = !peer || !!blocked;
        inputEl.placeholder = !peer ? "Choose someone to message" : blocked ? "You can't message this person" : "Message @" + (peer ? peer.username : "");
      }
      if (sendBtn) sendBtn.disabled = !peer || !!blocked;
      if (emojiBtn) emojiBtn.disabled = !peer;
      if (imgBtn) imgBtn.disabled = !peer;
      if (fileBtn) fileBtn.disabled = !peer;
      return;
    }

    if (view.kind === "group") {
      var grp = groupById(view.groupId);
      var gcount = (groupMembers[view.groupId] || []).length;
      if (headIcon) headIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="9" cy="9" r="3.2"/><path d="M3.5 19c.9-3 3-4.5 5.5-4.5s4.6 1.5 5.5 4.5"/><circle cx="17" cy="9.5" r="2.4"/><path d="M16.5 14.6c2 .1 3.4 1.4 4 3.9"/></svg>';
      if (peerDisplay) {
        peerDisplay.textContent = grp ? grp.name : "Group chat";
        peerDisplay.style.color = "";
      }
      if (peerHandle) peerHandle.textContent = gcount ? gcount + (gcount === 1 ? " member" : " members") : "Group chat";
      if (callBtn) callBtn.hidden = true;
      if (vcallBtn) vcallBtn.hidden = true;
      if (blockBtn) blockBtn.hidden = true;
      var canTalk = isGroupMember(view.groupId);
      if (inputEl) {
        inputEl.disabled = !canTalk;
        inputEl.placeholder = canTalk ? "Message the group" : "You are not in this group";
      }
      if (sendBtn) sendBtn.disabled = !canTalk;
      if (emojiBtn) emojiBtn.disabled = !canTalk;
      if (imgBtn) imgBtn.disabled = !canTalk;
      if (fileBtn) fileBtn.disabled = !canTalk;
      return;
    }

    if (headIcon) {
      if (ch && ch.is_private) headIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';
      else headIcon.textContent = "#";
    }
    if (peerDisplay) {
      peerDisplay.textContent = ch ? ch.name : "No channel";
      peerDisplay.style.color = "";
    }
    if (peerHandle) {
      peerHandle.textContent = ch ? (ch.topic || (ch.is_private ? "Private channel" : "Everyone in this channel")) : "";
    }
    if (callBtn) callBtn.hidden = true;
    if (vcallBtn) vcallBtn.hidden = true;
    if (blockBtn) blockBtn.hidden = true;
    var readOnly = ch ? !canPostIn(ch) : true;
    if (inputEl) {
      inputEl.disabled = !ch || readOnly;
      inputEl.placeholder = !ch
        ? "No channel selected"
        : readOnly
          ? "#" + ch.name + " is read-only for you"
          : "Message #" + ch.name;
    }
    if (sendBtn) sendBtn.disabled = !ch || readOnly;
    if (emojiBtn) emojiBtn.disabled = !ch || readOnly;
    if (imgBtn) imgBtn.disabled = !ch || readOnly;
    if (fileBtn) fileBtn.disabled = !ch || readOnly;
  }

  /* ---------- 9. Feed ---------- */
  function setEmpty(text) {
    if (!msgsEl) return;
    msgsEl.textContent = "";
    var d = document.createElement("div");
    d.className = "dc-empty";
    d.textContent = text;
    msgsEl.appendChild(d);
  }

  function loadFeed() {
    if (!msgsEl || !me) return;
    lastDay = "";
    if (view.kind === "dm") { loadDmFeed(); return; }
    if (view.kind === "group") { loadGroupFeed(); return; }

    var ch = currentChannel();
    if (!ch) { setEmpty("This server has no channels yet. Make one with + Add channel."); return; }
    var q = sb.from("global_messages").select("*");
    if (caps.channelIds && !ch.legacy) q = q.eq("server_id", ch.server_id).eq("channel_id", ch.id);
    else q = q.eq("channel", ch.name);

    msgsEl.textContent = "";
    Promise.resolve(q.order("created_at", { ascending: true }).limit(150)).then(function (res) {
      if (res && res.error) { setEmpty("Could not load messages: " + res.error.message); return; }
      var rows = (res && res.data) || [];
      rows = rows.filter(function (r) { return !isEitherBlocked(r.sender_id); });
      msgsEl.textContent = "";
      if (!rows.length) { setEmpty("This is the start of #" + ch.name + ". Say something."); return; }
      rows.forEach(function (r) { appendMessage(r, true); });
      msgsEl.scrollTop = msgsEl.scrollHeight;
      afterFeed(rows, "global_messages");
    }).catch(function () {
      setEmpty("Could not load messages — check your connection.");
    });
  }

  function loadDmFeed() {
    if (!view.peerId) { setEmpty("Pick someone to start a direct message."); return; }
    if (isEitherBlocked(view.peerId)) { setEmpty("Messaging is blocked between you and this person."); return; }
    msgsEl.textContent = "";
    var myId = me.id, peer = view.peerId;
    sb.from("direct_messages").select("*")
      .or("and(sender_id.eq." + myId + ",recipient_id.eq." + peer + "),and(sender_id.eq." + peer + ",recipient_id.eq." + myId + ")")
      .order("created_at", { ascending: true })
      .then(function (res) {
        if (res && res.error) { setEmpty("Could not load this conversation: " + res.error.message); return; }
        var rows = (res && res.data) || [];
        msgsEl.textContent = "";
        if (!rows.length) { setEmpty("No messages yet — say hi."); return; }
        rows.forEach(function (r) { appendMessage(r, false); });
        msgsEl.scrollTop = msgsEl.scrollHeight;
        afterFeed(rows, "direct_messages");
      }).catch(function () { setEmpty("Could not load this conversation."); });
  }

  function refreshRowAvatars() {
    if (!msgsEl) return;
    var rows = msgsEl.querySelectorAll(".dc-msg[data-sender]");
    Array.prototype.forEach.call(rows, function (row) {
      var id = row.getAttribute("data-sender");
      var slot = row.querySelector(".dc-msg-av");
      if (!slot || !id) return;
      var src = avatarSrc(id);
      var img = slot.querySelector("img");
      if (src && !img) {
        slot.textContent = "";
        var i = document.createElement("img");
        i.src = src;
        i.alt = "";
        slot.appendChild(i);
      } else if (src && img) {
        img.src = src;
      }
    });
  }

  function dayStamp(date) {
    try {
      var d = new Date(date);
      return d.toDateString() === new Date().toDateString() ? "Today" : d.toLocaleDateString();
    } catch (e) { return ""; }
  }
  function clockOf(date) {
    try { return new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; }
  }

  function inlineFormat(target, text) {
    var re = /(\*\*[^*\n]+\*\*|~~[^~\n]+~~|`[^`\n]+`|https?:\/\/[^\s<>()]+|@[A-Za-z0-9_]+|\*[^*\n]+\*)/g;
    var last = 0, m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) target.appendChild(document.createTextNode(text.slice(last, m.index)));
      var tok = m[0];
      if (tok.charAt(0) === "@") {
        var ment = document.createElement("span");
        var mlow = tok.slice(1).toLowerCase();
        ment.className = "mention" + (mlow === "everyone" ? " everyone" : "") + (me && String(me.username || "").toLowerCase() === mlow ? " me" : "");
        ment.textContent = tok;
        var mUser = findByUsername(mlow);
        if (mUser) {
          ment.classList.add("link");
          ment.setAttribute("data-user", mUser.id);
        }
        target.appendChild(ment);
      } else if (tok.slice(0, 2) === "**" && tok.slice(-2) === "**") {
        var b = document.createElement("strong");
        b.textContent = tok.slice(2, -2);
        target.appendChild(b);
      } else if (tok.slice(0, 2) === "~~" && tok.slice(-2) === "~~") {
        var s = document.createElement("s");
        s.textContent = tok.slice(2, -2);
        target.appendChild(s);
      } else if (tok.charAt(0) === "`" && tok.slice(-1) === "`") {
        var c = document.createElement("code");
        c.textContent = tok.slice(1, -1);
        target.appendChild(c);
      } else if (tok.slice(0, 4) === "http") {
        var a = document.createElement("a");
        a.href = tok;
        a.textContent = tok.length > 48 ? tok.slice(0, 46) + "…" : tok;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        target.appendChild(a);
      } else {
        var em = document.createElement("em");
        em.textContent = tok.slice(1, -1);
        target.appendChild(em);
      }
      last = m.index + tok.length;
    }
    if (last < text.length) target.appendChild(document.createTextNode(text.slice(last)));
  }

  function renderText(target, body) {
    var lines = String(body || "").split("\n");
    var para = null, quote = null;
    lines.forEach(function (line) {
      if (line.charAt(0) === ">" && (line.charAt(1) === " " || line.length === 1)) {
        if (para) { target.appendChild(para); para = null; }
        if (!quote) {
          quote = document.createElement("blockquote");
          quote.className = "dc-quote";
        }
        if (quote.childNodes.length) quote.appendChild(document.createElement("br"));
        inlineFormat(quote, line.slice(1).trim());
        return;
      }
      if (quote) { target.appendChild(quote); quote = null; }
      if (!para) {
        para = document.createElement("div");
        para.className = "dc-line";
      } else {
        para.appendChild(document.createElement("br"));
      }
      inlineFormat(para, line);
    });
    if (para) target.appendChild(para);
    if (quote) target.appendChild(quote);
  }

  function appendMessage(row, isGlobal) {
    if (!row || !msgsEl) return;
    var idAttr = row.id ? String(row.id) : "";
    if (idAttr && msgsEl.querySelector('[data-msg-id="' + idAttr.replace(/"/g, "") + '"]')) return;
    var empty = msgsEl.querySelector(".dc-empty");
    if (empty) empty.remove();

    var isBot = asText(row.body).indexOf("[[bot]]") === 0;
    var mine = me && row.sender_id === me.id && !isBot;
    if (isGlobal && mutedIds[row.sender_id] && !mine && !isBot) return;
    var prof = profileMap[row.sender_id];
    var name = isBot ? "Bunni Bot" : mine ? (me.display_name || me.username) : (prof ? (prof.display_name || prof.username) : "User");

    var stick = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 200;

    var stamp = row.created_at || nowIso();
    var label = dayStamp(stamp);
    if (label && label !== lastDay) {
      lastDay = label;
      var sep = document.createElement("div");
      sep.className = "dc-day";
      sep.textContent = label;
      msgsEl.appendChild(sep);
    }

    var wrap = document.createElement("div");
    wrap.className = "dc-msg" + (mine ? " mine" : "");
    var tableName = tableOf(row);
    wrap.setAttribute("data-table", tableName);
    /* follow-on messages from the same person within 5 minutes sit under the first one */
    var prevMsg = msgsEl.lastElementChild;
    var rawBody = asText(row.body);
    if (prevMsg && prevMsg.classList.contains("dc-msg") && prevMsg.getAttribute("data-sender") === String(row.sender_id || "") &&
        rawBody.indexOf("[[bot]]") !== 0 && prevMsg.getAttribute("data-bot") !== "1") {
      var prevAt = Date.parse(prevMsg.getAttribute("data-at") || "");
      if (prevAt && Math.abs(Date.parse(stamp) - prevAt) < 5 * 60 * 1000) wrap.classList.add("dc-cont");
    }
    wrap.setAttribute("data-at", stamp);
    if (rawBody.indexOf("[[bot]]") === 0) wrap.setAttribute("data-bot", "1");
    if (row.pinned) wrap.classList.add("dc-pinned");
    if (!mine && me && mentionsMe(rawBody)) wrap.classList.add("dc-mentioned");
    if (idAttr) wrap.setAttribute("data-msg-id", idAttr);
    wrap.setAttribute("data-sender", row.sender_id || "");
    wrap.setAttribute("data-body", asText(row.body));

    var av = isBot ? document.createElement("span") : avatarNode(row.sender_id, name, "dc-msg-av");
    if (isBot) {
      av.className = "dc-av dc-msg-av dc-bot-av";
      av.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4.5" y="8" width="15" height="11" rx="4"/><path d="M12 8V5M9.5 13h.01M14.5 13h.01M2.5 13v2M21.5 13v2"/><circle cx="12" cy="4" r="1.2"/></svg>';
      wrap.classList.add("dc-botmsg");
      if (prof && !String(row.id || "").match(/^local-/)) wrap.title = "Sent with Bunni Bot by " + (prof.display_name || prof.username);
    }
    if (row.sender_id && !isBot) {
      av.addEventListener("click", function (ev) {
        ev.stopPropagation();
        openProfileCard(row.sender_id);
      });
    }
    wrap.appendChild(av);

    var main = document.createElement("div");
    main.className = "dc-msg-main";

    var head = document.createElement("div");
    head.className = "dc-msg-head";
    var nm = document.createElement("b");
    nm.className = "dc-msg-name";
    nm.textContent = name;
    if (prof && prof.accent) nm.style.color = prof.accent;
    nm.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (row.sender_id && !isBot) openProfileCard(row.sender_id);
    });
    var tm = document.createElement("time");
    tm.className = "dc-msg-time";
    tm.textContent = clockOf(stamp);
    head.appendChild(nm);
    var tag = rawBody.indexOf("[[bot]]") === 0 ? null : roleTag(row.sender_id, view.kind === "server" ? view.serverId : null);
    if (rawBody.indexOf("[[bot]]") === 0) {
      tag = document.createElement("span");
      tag.className = "dc-role dc-role-bot";
      tag.textContent = "Bot";
    }
    if (tag) head.appendChild(tag);
    head.appendChild(tm);
    if (row.pinned) {
      var pinMark = document.createElement("span");
      pinMark.className = "dc-msg-flag";
      pinMark.title = "Pinned";
      pinMark.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15 3l6 6-3 1-3.5 3.5L14 18l-4-4-5 5-1-1 5-5-4-4 4.5-.5L13 6z"/></svg>';
      head.appendChild(pinMark);
    }
    main.appendChild(head);

    var body = document.createElement("div");
    body.className = "dc-msg-body";
    var raw = asText(row.body);

    if (raw.indexOf("[[bot]]") === 0) {
      body.classList.add("dc-msg-bot");
      renderText(body, raw.slice(7).trim());
    } else if (raw.indexOf("[[img]]") === 0) {
      var img = document.createElement("img");
      img.className = "dc-img";
      img.src = raw.slice(7);
      img.alt = "picture";
      img.loading = "lazy";
      img.addEventListener("click", function () { window.open(img.src, "_blank", "noopener"); });
      body.appendChild(img);
    } else if (raw.indexOf("[[poll]]") === 0) {
      body.appendChild(pollCard(raw));
    } else if (raw.indexOf("[[file]]") === 0) {
      var parts = raw.slice(8).split("|");
      var flink = document.createElement("a");
      flink.className = "dc-file";
      flink.href = parts[1] || "#";
      flink.target = "_blank";
      flink.rel = "noopener noreferrer";
      flink.textContent = "📎 " + (parts[0] || "file") + (parts[2] ? " · " + parts[2] : "");
      body.appendChild(flink);
    } else {
      renderText(body, raw);
      if (isJumboEmoji(raw)) body.classList.add("dc-jumbo");
    }
    if (row.edited_at) {
      var ed = document.createElement("span");
      ed.className = "dc-edited";
      ed.textContent = "(edited)";
      ed.title = "Edited " + new Date(row.edited_at).toLocaleString();
      body.appendChild(ed);
    }
    main.appendChild(body);
    var reacts = document.createElement("div");
    reacts.className = "dc-reacts";
    main.appendChild(reacts);
    wrap.appendChild(main);

    var tools = document.createElement("div");
    tools.className = "dc-msg-tools";
    var replyBtn = document.createElement("button");
    replyBtn.type = "button";
    replyBtn.className = "dc-tool";
    replyBtn.title = "Reply";
    replyBtn.textContent = "↩";
    replyBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (!inputEl) return;
      var snippet = pollPreview(raw).replace(/\[\[(img|file)\]\][^\s]*/g, "attachment").slice(0, 90);
      inputEl.value = "> " + name + ": " + snippet + "\n" + inputEl.value;
      inputEl.focus();
    });
    var moreBtn = document.createElement("button");
    moreBtn.type = "button";
    moreBtn.className = "dc-tool";
    moreBtn.title = "More";
    moreBtn.textContent = "⋯";
    moreBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      var r = moreBtn.getBoundingClientRect();
      openMessageMenu(r.left, r.bottom + 4, row, isGlobal);
    });
    var reactBtn = document.createElement("button");
    reactBtn.type = "button";
    reactBtn.className = "dc-tool";
    reactBtn.title = "React";
    reactBtn.setAttribute("aria-label", "React");
    reactBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="12" r="8"/><path d="M7.8 14.2a4 4 0 0 0 6.4 0"/><circle cx="8.5" cy="10" r=".8" fill="currentColor"/><circle cx="13.5" cy="10" r=".8" fill="currentColor"/><path d="M20 3v5M17.5 5.5h5"/></svg>';
    reactBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      openReactionPicker(reactBtn, wrap);
    });
    replyBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6v1"/></svg>';
    moreBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
    tools.appendChild(reactBtn);
    tools.appendChild(replyBtn);
    tools.appendChild(moreBtn);
    wrap.appendChild(tools);

    wrap.addEventListener("contextmenu", function (ev) {
      ev.preventDefault();
      openMessageMenu(ev.clientX, ev.clientY, row, isGlobal);
    });

    msgsEl.appendChild(wrap);
    paintReactions(wrap);
    if (stick) msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  /* ---------- 10. Sending ---------- */
  function currentSendTarget() {
    if (view.kind === "dm") return view.peerId ? { kind: "dm", peer: view.peerId } : null;
    if (view.kind === "group") return view.groupId ? { kind: "group", group: view.groupId } : null;
    var ch = currentChannel();
    return ch ? { kind: "channel", channel: ch } : null;
  }

  function insertMessage(body) {
    var target = currentSendTarget();
    if (!target) return Promise.resolve({ error: { message: "Nothing selected" } });
    if (target.kind === "channel" && !canPostIn(target.channel)) {
      return Promise.resolve({ error: { message: "This channel is read-only for you." } });
    }

    if (target.kind === "group") {
      return Promise.resolve(sb.from("direct_messages")
        .insert({ sender_id: me.id, group_id: target.group, body: body })
        .select().single());
    }

    if (target.kind === "dm") {
      if (isEitherBlocked(target.peer)) return Promise.resolve({ error: { message: "Blocked" } });
      return Promise.resolve(sb.from("direct_messages")
        .insert({ sender_id: me.id, recipient_id: target.peer, body: body })
        .select().single());
    }

    var ch = target.channel;
    var rowObj = { sender_id: me.id, body: body, channel: ch.name };
    if (caps.channelIds && !ch.legacy) {
      rowObj.server_id = ch.server_id;
      rowObj.channel_id = ch.id;
    }
    return Promise.resolve(sb.from("global_messages").insert(rowObj).select().single()).then(function (res) {
      if (res && res.error && /column|schema/i.test(res.error.message || "") && rowObj.server_id) {
        caps.channelIds = false;
        return sb.from("global_messages").insert({ sender_id: me.id, body: body, channel: ch.name }).select().single();
      }
      return res;
    });
  }

  function sendBody(body) {
    if (!me || !body) return;
    if (sendBtn) sendBtn.disabled = true;
    insertMessage(body).then(function (res) {
      if (sendBtn) sendBtn.disabled = false;
      if (res && res.error) {
        toast("Message not sent: " + res.error.message, "error");
        return;
      }
      if (inputEl) inputEl.value = "";
      if (res && res.data) appendMessage(res.data, view.kind !== "dm");
      if (msgsEl) msgsEl.scrollTop = msgsEl.scrollHeight;
    }).catch(function (err) {
      if (sendBtn) sendBtn.disabled = false;
      toast("Message not sent: " + ((err && err.message) || "network"), "error");
    });
  }

  if (formEl) {
    formEl.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!me) return;
      var text = (inputEl && inputEl.value || "").trim();
      if (!text) return;
      if (mentionPickOpen()) return;
      if (myChatBan() && !(text.charAt(0) === "!" && rankOf(me.id) >= 1)) {
        toast(banText(myChatBan()), "error");
        return;
      }
      if (text.charAt(0) === "!") {
        if (inputEl) inputEl.value = "";
        runBot(text);
        return;
      }
      if (/@everyone\b/i.test(text) && !iAmStaff()) {
        toast("Only mods, admins and the owner can ping @everyone.", "error");
        return;
      }
      sendBody(text);
    });
  }
  if (inputEl) {
    inputEl.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (formEl) formEl.requestSubmit();
      }
    });
  }

  /* ---------- 11. Emoji, pictures, files ---------- */
  var EMOJIS = ("😀 😂 🤣 🙂 😍 😎 😭 😡 🤔 👍 👎 🔥 💀 🥶 🎉 ❤️ 💔 👀 🤝 🙏 💯 ✅ ❌ " +
    "⚡ 🌙 ☀️ 🍕 🎮 🐰 🐱 👻 💤 🥲 😴 🤯 😤 🤡 🫡 🥳 🌸 🍀 🎵 📷").split(" ");

  if (false) {
    EMOJIS.forEach(function (sym) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "emoji-cell";
      b.textContent = sym;
      b.addEventListener("click", function () {
        if (inputEl) {
          inputEl.value += sym;
          inputEl.focus();
        }
      });
      emojiPop.appendChild(b);
    });
    emojiBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      emojiPop.hidden = !emojiPop.hidden;
    });
    document.addEventListener("click", function (ev) {
      if (emojiPop.hidden) return;
      if (!emojiPop.contains(ev.target) && !emojiBtn.contains(ev.target)) emojiPop.hidden = true;
    });
  }

  function humanSize(bytes) {
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + " MB";
    if (bytes >= 1024) return Math.round(bytes / 1024) + " KB";
    return bytes + " B";
  }

  function sendImageFile(file) {
    if (!file || !me) return;
    if (!/^image\//.test(file.type)) { toast("That is not a picture.", "error"); return; }
    shrinkImage(file, 1200, 0.82, function (dataUrl) {
      if (!dataUrl) { toast("That picture could not be read.", "error"); return; }
      var after = function (url) {
        if (!url) { toast("The picture could not be uploaded. Try a smaller one or paste a link.", "error"); return; }
        sendBody("[[img]]" + url);
      };
      var blob = dataUrlToBlob(dataUrl);
      if (!blob) { after(dataUrl.length < 200000 ? dataUrl : ""); return; }
      var path = me.id + "/img-" + Date.now() + ".jpg";
      uploadTo("chat-files", path, blob, "image/jpeg").then(function (url) {
        if (url) { after(url); return; }
        after(dataUrl.length < 200000 ? dataUrl : "");
      });
    });
  }

  if (imgBtn) {
    imgBtn.addEventListener("click", function () {
      var link = window.prompt("Paste a picture or GIF link — or leave it empty to pick a file:", "");
      if (link === null) return;
      link = link.trim();
      if (link) { sendBody("[[img]]" + link); return; }
      if (imgFile) imgFile.click();
    });
  }
  if (imgFile) {
    imgFile.addEventListener("change", function () {
      var file = imgFile.files && imgFile.files[0];
      imgFile.value = "";
      sendImageFile(file);
    });
  }

  if (fileBtn && anyFile) {
    fileBtn.addEventListener("click", function () { anyFile.click(); });
    anyFile.addEventListener("change", function () {
      var file = anyFile.files && anyFile.files[0];
      anyFile.value = "";
      if (!file || !me) return;
      if (file.size > 8 * 1048576) { toast("That file is over 8 MB.", "error"); return; }
      var safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60) || "file";
      var path = me.id + "/" + Date.now() + "-" + safe;
      toast("Uploading " + safe + "…");
      uploadTo("chat-files", path, file, file.type || "application/octet-stream").then(function (url) {
        if (!url) {
          toast("Upload failed — the chat-files bucket is missing or not public. Run supabase-schema.sql.", "error");
          return;
        }
        sendBody("[[file]]" + (file.name.replace(/[|\n]/g, "_").slice(0, 60) || "file") + "|" + url + "|" + humanSize(file.size));
      });
    });
  }

  function runBot(raw) {
    var parts = String(raw).trim().slice(1).split(/\s+/);
    var cmd = (parts.shift() || "").toLowerCase();
    var arg = parts.join(" ");
    var out = "";
    if (runModCommand(cmd, parts.slice())) return;
    if (cmd === "help") { showBotHelp(); return; }
    else if (cmd === "ping") out = "pong — Bunni Bot is awake.";
    else if (cmd === "roll") {
      var max = parseInt(arg, 10);
      if (!max || max < 2) max = 6;
      if (max > 1000) max = 1000;
      out = "🎲 " + (1 + Math.floor(Math.random() * max)) + " (1–" + max + ")";
    } else if (cmd === "coinflip") out = "🪙 " + (Math.random() < 0.5 ? "heads" : "tails");
    else if (cmd === "8ball") {
      var answers = ["Yes.", "No.", "Maybe.", "Definitely.", "Absolutely not.", "Ask again later.", "Signs point to yes.", "I wouldn't count on it."];
      out = arg ? "🎱 " + answers[Math.floor(Math.random() * answers.length)] : "Ask a question: !8ball will I pass?";
    } else if (cmd === "joke") {
      var jokes = [
        "Why don't programmers like nature? Too many bugs.",
        "I told my Wi-Fi we needed space. Now it won't connect.",
        "Two hard things in computing: cache invalidation, naming things, and off-by-one errors."
      ];
      out = jokes[Math.floor(Math.random() * jokes.length)];
    } else if (cmd === "say") out = arg || "";
    else out = "Unknown command — try !help.";
    if (out) sendBody("[[bot]]" + out);
  }

  /* ---------- 12. Realtime ---------- */
  function subscribeRealtime() {
    if (!me) return;
    if (rtChannel && rtUserId === me.id) return;
    if (rtChannel) { try { sb.removeChannel(rtChannel); } catch (e) {} rtChannel = null; }
    rtUserId = me.id;
    rtChannel = sb.channel("bunni-chat-" + me.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "global_messages" }, function (payload) {
        var row = payload && payload.new;
        if (!row || !me) return;
        if (row.sender_id !== me.id && isEitherBlocked(row.sender_id)) return;
        var ch = currentChannel();
        var matches = false;
        if (row.server_id && row.channel_id && ch && !ch.legacy) matches = row.server_id === ch.server_id && row.channel_id === ch.id;
        else matches = !!(ch && row.channel === ch.name);
        if (!matches || row.sender_id === me.id) return;
        ensureProfile(row.sender_id, function () {
          appendMessage(row, true);
          var prof = profileMap[row.sender_id];
          var who = prof ? (prof.display_name || prof.username) : "someone";
          pushNotice("#" + (ch ? ch.name : "chat") + " · " + who, pollPreview(row.body).slice(0, 110));
          if (document.hidden) flashTitle("New message in #" + (ch ? ch.name : "chat"));
        });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "direct_messages" }, function (payload) {
        var row = payload && payload.new;
        if (!row || !me) return;
        if (row.sender_id !== me.id && isEitherBlocked(row.sender_id)) return;
        if (row.group_id) {
          var inGroup = isGroupMember(row.group_id);
          if (!inGroup) return;
          var viewing = view.kind === "group" && view.groupId === row.group_id;
          if (viewing) {
            ensureProfile(row.sender_id, function () { appendMessage(row, true); });
            return;
          }
          if (row.sender_id === me.id) return;
          ensureProfile(row.sender_id, function () {
            var gp = profileMap[row.sender_id];
            var gwho = gp ? (gp.display_name || gp.username) : "someone";
            var grp = groupById(row.group_id);
            pushNotice((grp ? grp.name : "Group chat"), gwho + ": " + pollPreview(row.body).slice(0, 110));
          });
          return;
        }
        var active = view.kind === "dm" && view.peerId &&
          ((row.sender_id === view.peerId && row.recipient_id === me.id) ||
           (row.sender_id === me.id && row.recipient_id === view.peerId));
        if (active) {
          ensureProfile(row.sender_id, function () { appendMessage(row, false); });
          return;
        }
        if (row.sender_id === me.id) return;
        ensureProfile(row.sender_id, function () {
          var prof = profileMap[row.sender_id];
          var who = prof ? (prof.display_name || prof.username) : "someone";
          pushNotice("DM from " + who, pollPreview(row.body).slice(0, 110));
          if (document.hidden) flashTitle("DM from " + who);
        });
      });
    try { rtChannel.subscribe(); } catch (e) {}
  }

  /* ---------- 13. Calls ---------- */
  var pc = null, localStream = null, sigChannel = null, sigPeer = null, ringChannel = null;
  var callState = "idle";
  var pendingOffer = null, pendingIce = [], answering = false;
  var inviteTimer = null, inviteTimeout = null;

  function callRoom(peerId) {
    if (!me || !peerId) return null;
    return "call-" + [me.id, peerId].sort().join("-");
  }

  var sigReady = false, sigQueue = [], offerRetry = null;

  var callPeer = null, sigPoll = null, sigSeen = {}, sigBusy = false, sigErrorShown = false, sigHasTime = true;
  /* v4 and earlier never declared this; in strict mode the first incoming call threw before the
     Accept box could show, and the error was swallowed — the main reason calls "didn't work". */
  var pendingCaller = null;
  var sigStartedAt = Date.now(), callStartedAt = 0, callTimer = null, localVideo = null, muteBtn = null, camBtn = null;

  function ensureSignal(peerId) {
    if (peerId) callPeer = callPeer || peerId;
    startSignalPoll();
    return null;
  }

  /* Signals travel as rows in public.call_signals and are polled — no realtime
     subscription to lose, which is what broke calls before. */
  function startSignalPoll() {
    if (!me || sigPoll) return;
    sigPoll = setInterval(pollSignals, 900);
    pollSignals();
  }

  function pollSignals() {
    if (!me || sigBusy) return;
    sigBusy = true;
    var since = new Date(Date.now() - 90 * 1000).toISOString();
    var q = sb.from("call_signals").select("*").eq("recipient_id", me.id);
    if (sigHasTime) q = q.gt("created_at", since);
    Promise.resolve(q.order("id", { ascending: false }).limit(60))
      .then(function (res) {
        sigBusy = false;
        if (res && res.error && sigHasTime && /created_at/i.test(res.error.message || "")) { sigHasTime = false; return; }
        if (res && res.data) res.data = res.data.slice().reverse();
        if (!res) return;
        if (res.error) {
          if (!sigErrorShown) {
            sigErrorShown = true;
            setCallStatus("Calls unavailable");
            toast("Calls need the call_signals table: " + res.error.message + " — run PART 5 of supabase-schema.sql.", "error");
          }
          return;
        }
        if (!res.data || !res.data.length) return;
        var ids = [];
        res.data.forEach(function (row) {
          ids.push(row.id);
          var key = String(row.id);
          if (sigSeen[key]) return;
          sigSeen[key] = true;
          var payload = row.payload;
          if (typeof payload === "string") {
            try { payload = JSON.parse(payload); } catch (e) { payload = null; }
          }
          payload = payload || {};
          if (row.created_at && Date.parse(row.created_at) < sigStartedAt - 20000 && (row.kind === "ring" || row.kind === "offer")) return;
          if (!payload.kind) payload.kind = row.kind;
          if (!payload.from) payload.from = row.sender_id;
          try { onSignal(payload); } catch (e) {}
        });
        Promise.resolve(sb.from("call_signals").delete().in("id", ids)).then(noop, noop);
      })
      .catch(function () { sigBusy = false; });
  }

  function sendSignal(data) {
    if (!me || !data || !data.kind) return;
    var to = callPeer || view.peerId;
    if (!to || to === me.id) return;
    Promise.resolve(sb.from("call_signals").insert({
      room: callRoom(to) || "call",
      sender_id: me.id,
      recipient_id: to,
      kind: data.kind,
      payload: data
    })).then(function (res) {
      if (res && res.error && !sigErrorShown) {
        sigErrorShown = true;
        setCallStatus("Call error");
        toast("Could not signal the other side: " + res.error.message + " — run PART 5 of supabase-schema.sql.", "error");
      }
    }, function () {
      setCallStatus("Call error — check the connection");
    });
  }

  function startOfferRetry() {
    stopOfferRetry();
    var tries = 0;
    offerRetry = setInterval(function () {
      tries++;
      if (tries > 10 || callState !== "calling" || !pc || !pc.localDescription) {
        stopOfferRetry();
        return;
      }
      sendSignal({ kind: "offer", sdp: pc.localDescription, from: me && me.id, video: !!(pc.localDescription.sdp || "").match(/m=video/) });
    }, 2000);
  }

  function stopOfferRetry() {
    if (offerRetry) {
      clearInterval(offerRetry);
      offerRetry = null;
    }
  }

  /* A private "ring" channel per user, so an incoming call reaches you even
     when you don't have that DM open. */
  function startRingChannel() {
    startSignalPoll();
  }

  function sendRing() {
    /* The ring is a call_signals row now — startCall() sends it with sendSignal(). */
  }

  function setCallStatus(text) {
    if (callStatusEl) callStatusEl.textContent = text;
    if (typeof callLog === "function") callLog(text);
  }
  function showCallBox() { if (callBox) callBox.hidden = false; }
  function hideCallBox() {
    if (callBox) callBox.hidden = true;
    if (callVideo) callVideo.srcObject = null;
  }

  function newPeer() {
    if (pc) { try { pc.close(); } catch (e) {} pc = null; }
    var cfgIce = (window.BUNNI_CONFIG && window.BUNNI_CONFIG.ICE_SERVERS) || null;
    pc = new RTCPeerConnection({
      iceServers: (cfgIce && cfgIce.length) ? cfgIce : [
        { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
        { urls: "stun:stun.cloudflare.com:3478" }
      ]
    });
    pc.onicecandidate = function (e) {
      if (e.candidate) sendSignal({ kind: "ice", candidate: e.candidate, from: me && me.id });
    };
    pc.ontrack = function (e) {
      if (callVideo && e.streams && e.streams[0]) {
        callVideo.srcObject = e.streams[0];
        callVideo.muted = false;
        var p = callVideo.play();
        if (p && p.catch) p.catch(function () { setCallStatus("Tap the call window to hear them"); });
        if (callBox) callBox.classList.toggle("has-video", e.streams[0].getVideoTracks().length > 0);
      }
      callState = "connected";
      setCallStatus("Connected");
      startCallClock();
    };
    pc.onconnectionstatechange = function () {
      if (!pc) return;
      if (pc.connectionState === "failed") {
        setCallStatus("Connection failed");
        stopOfferRetry();
        toast("The call could not connect — one of the two networks is blocking peer-to-peer. Try again on mobile data.", "error");
      }
      if (pc.connectionState === "connected") {
        callState = "connected";
        stopOfferRetry();
        setCallStatus("Connected");
      }
    };
    return pc;
  }

  function getLocalStream(wantVideo) {
    if (localStream) return Promise.resolve(localStream);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return Promise.reject(new Error("this browser has no microphone access"));
    }
    return navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: wantVideo ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } : false
      })
      .catch(function (err) {
        if (!wantVideo) throw err;
        toast("Camera unavailable, joining with voice only.", "error");
        return navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      })
      .then(function (stream) { localStream = stream; showLocalPreview(stream); return stream; });
  }

  function flushIce() {
    if (!pc || !pc.remoteDescription || !pc.remoteDescription.type) return;
    var queue = pendingIce.slice();
    pendingIce = [];
    queue.forEach(function (c) {
      try { pc.addIceCandidate(c); } catch (e) {}
    });
  }

  function startCallWith(peerId, wantVideo) {
    if (!me) return;
    if (!peerId) { toast("Pick someone to call first.", "error"); return; }
    if (callState === "connected") { toast("You're already in a call — end it first.", "error"); return; }
    if (callState !== "idle" || pc) endCall(true);      // clear a stuck attempt
    callPeer = peerId;
    callState = "calling";
    showCallBox();
    setCallStatus(wantVideo ? "Starting video call…" : "Calling…");
    ensureSignal(peerId);
    sendSignal({ kind: "ring", from: me.id, video: !!wantVideo });

    getLocalStream(wantVideo).then(function (stream) {
      newPeer();
      stream.getTracks().forEach(function (t) { pc.addTrack(t, stream); });
      /* always ask for audio and video so either side can turn a camera on */
      return pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true }).then(function (offer) { return pc.setLocalDescription(offer); });
    }).then(function () {
      if (pc) sendSignal({ kind: "offer", sdp: pc.localDescription, from: me.id, video: !!wantVideo });
      setCallStatus("Ringing…");
      startOfferRetry();
    }).catch(function (err) {
      callState = "idle";
      setCallStatus("Call failed: " + ((err && err.message) || "no microphone permission"));
      toast("Call failed: " + ((err && err.message) || "no microphone permission"), "error");
      setTimeout(hideCallBox, 2500);
    });
  }

  function showInvite(fromId, wantVideo) {
    if (!inviteBox) return;
    pendingCaller = fromId;
    callPeer = fromId;
    var prof = profileMap[fromId];
    var who = prof ? (prof.display_name || prof.username) : "Someone";
    if (inviteText) inviteText.textContent = who + (wantVideo ? " is video calling you" : " is calling you");
    inviteBox.hidden = false;
    callState = "ringing";
    var rings = 0;
    clearInterval(inviteTimer);
    clearTimeout(inviteTimeout);
    inviteTimeout = setTimeout(function () {
      if (callState === "ringing") {
        hideInvite();
        callState = "idle";
        pendingOffer = null;
        setCallStatus("Missed call");
      }
    }, 45000);
    ping(880);
    inviteTimer = setInterval(function () {
      rings++;
      if (rings > 6) { clearInterval(inviteTimer); return; }
      ping(880);
    }, 2500);
    pushNotice(wantVideo ? "Incoming video call" : "Incoming call", who + " is calling you.", { force: true });
    if (document.hidden) flashTitle("Incoming call");
  }

  function hideInvite() {
    if (inviteBox) inviteBox.hidden = true;
    clearInterval(inviteTimer);
    inviteTimer = null;
    clearTimeout(inviteTimeout);
    inviteTimeout = null;
  }

  function answerWithOffer(offer) {
    if (!offer || answering) return;
    answering = true;
    callState = "answering";
    showCallBox();
    setCallStatus("Connecting…");
    var wantVideo = !!offer.video;
    getLocalStream(wantVideo).then(function (stream) {
      newPeer();
      stream.getTracks().forEach(function (t) { pc.addTrack(t, stream); });
      if (pc.signalingState !== "stable") throw new Error("the connection was already busy");
      return pc.setRemoteDescription(offer.sdp);
    }).then(function () {
      flushIce();
      return pc.createAnswer();
    }).then(function (answer) {
      return pc.setLocalDescription(answer);
    }).then(function () {
      sendSignal({ kind: "answer", sdp: pc.localDescription, from: me.id });
      setCallStatus("Connected");
      callState = "connected";
      answering = false;
    }).catch(function (err) {
      callState = "idle";
      answering = false;
      toast("Call failed: " + ((err && err.message) || "unknown"), "error");
      endCall(true);
    });
  }

  function acceptCall() {
    var caller = pendingCaller || (pendingOffer && pendingOffer.from) || null;
    hideInvite();
    showCallBox();
    setCallStatus("Connecting…");
    callState = "answering";
    var go = function () {
      if (caller) ensureSignal(caller);
      if (pendingOffer) answerWithOffer(pendingOffer);
    };
    if (caller && view.peerId !== caller) {
      pendingCaller = caller;
      ensureProfile(caller, function () {
        view.kind = "dm";
        view.serverId = null;
        view.channelId = null;
        view.peerId = caller;
        if (serverNameBtn) serverNameBtn.textContent = "Direct messages";
        if (catChannels) catChannels.textContent = "Direct messages";
        renderRail();
        renderChannels();
        renderPeople();
        updateHead();
        loadFeed();
        go();
      });
    } else {
      go();
    }
  }

  function declineCall() {
    sendSignal({ kind: "decline", from: me && me.id });
    hideInvite();
    pendingOffer = null;
    callState = "idle";
    clearInterval(inviteTimer);
  }

  function onSignal(data) {
    if (!data || !data.kind || !me) return;
    if (data.from && data.from === me.id) return;

    if (data.kind === "ring") {
      if (data.from && callPeer === data.from && callState !== "idle") return;
      if (callState === "idle") showInvite(data.from, !!data.video);
      else if (callState === "calling" || callState === "connected") sendSignal({ kind: "busy", from: me.id });
      return;
    }
    if (data.kind === "busy") {
      if (callState === "calling") {
        setCallStatus("They are on another call");
        callState = "idle";
        setTimeout(hideCallBox, 2000);
      }
      return;
    }
    if (data.kind === "offer") {
      if (data.from && callPeer === data.from && (answering || callState === "connected")) return;
      pendingOffer = data;
      if (callState === "idle") {
        showInvite(data.from, !!data.video);
      } else if (callState === "answering" && !answering) {
        answerWithOffer(data);
      } else if (callState === "calling" || callState === "connected") {
        sendSignal({ kind: "busy", from: me.id });
      }
      return;
    }
    if (data.kind === "answer") {
      if (pc && pc.signalingState === "have-local-offer") {
        pc.setRemoteDescription(data.sdp).then(function () {
          flushIce();
          callState = "connected";
          stopOfferRetry();
          setCallStatus("Connected");
        }).catch(function (err) {
          setCallStatus("Call error: " + ((err && err.message) || "unknown"));
        });
      }
      return;
    }
    if (data.kind === "ice") {
      if (pc && pc.remoteDescription && pc.remoteDescription.type) {
        try { pc.addIceCandidate(data.candidate); } catch (e) {}
      } else {
        pendingIce.push(data.candidate);
      }
      return;
    }
    if (data.kind === "decline") {
      if (callState === "calling") {
        setCallStatus("Call declined");
        callState = "idle";
        setTimeout(hideCallBox, 2000);
      }
      return;
    }
    if (data.kind === "bye") {
      if (callState === "ringing") { hideInvite(); callState = "idle"; pendingOffer = null; callPeer = null; setCallStatus("Missed call"); return; }
      if (callState !== "idle") {
        setCallStatus("Call ended");
        setTimeout(function () { endCall(true); }, 1200);
      }
    }
  }

  function endCall(silent) {
    if (!silent) {
      try { sendSignal({ kind: "bye", from: me && me.id }); } catch (e) {}
    }
    if (pc) { try { pc.close(); } catch (e) {} pc = null; }
    if (localStream) {
      localStream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      localStream = null;
    }
    pendingOffer = null;
    pendingIce = [];
    answering = false;
    stopOfferRetry();
    callState = "idle";
    callPeer = null;
    pendingCaller = null;
    stopCallClock();
    showLocalPreview(null);
    if (callBox) callBox.classList.remove("has-video");
    hideInvite();
    hideCallBox();
    setCallStatus("Connecting…");
  }

  if (callBtn) callBtn.addEventListener("click", function () { startCall(false); });
  if (vcallBtn) vcallBtn.addEventListener("click", function () { startCall(true); });
  if (callHang) callHang.addEventListener("click", function () { endCall(false); });
  if (inviteAccept) inviteAccept.addEventListener("click", acceptCall);
  if (inviteDecline) inviteDecline.addEventListener("click", declineCall);
  if (blockBtn) {
    blockBtn.addEventListener("click", function () {
      if (!view.peerId) return;
      if (iBlockedSet[view.peerId]) unblockUser(view.peerId);
      else blockUser(view.peerId);
    });
  }

  /* ---------- 14. Context menus ---------- */
  function hideCtx() { if (ctxMenu) ctxMenu.hidden = true; }

  function openCtx(x, y, items) {
    if (!ctxMenu) return;
    ctxMenu.textContent = "";
    items.forEach(function (item) {
      if (!item) return;
      if (item.sep) {
        var hr = document.createElement("div");
        hr.className = "ctx-sep";
        ctxMenu.appendChild(hr);
        return;
      }
      if (item.heading) {
        var hh = document.createElement("div");
        hh.className = "ctx-heading";
        hh.textContent = item.heading;
        ctxMenu.appendChild(hh);
        return;
      }
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ctx-item" + (item.danger ? " danger" : "");
      b.textContent = item.label;
      b.addEventListener("click", function (ev) {
        ev.stopPropagation();
        hideCtx();
        try { item.run(); } catch (e) {}
      });
      ctxMenu.appendChild(b);
    });
    ctxMenu.hidden = false;
    var rect = ctxMenu.getBoundingClientRect();
    var left = clamp(x || 8, 8, Math.max(8, window.innerWidth - rect.width - 8));
    var top = clamp(y || 8, 8, Math.max(8, window.innerHeight - rect.height - 8));
    ctxMenu.style.left = left + "px";
    ctxMenu.style.top = top + "px";
  }

  document.addEventListener("click", hideCtx);
  window.addEventListener("blur", hideCtx);
  window.addEventListener("resize", hideCtx);
  document.addEventListener("scroll", hideCtx, true);

  function openMessageMenu(x, y, row, isGlobal) {
    var mine = me && row.sender_id === me.id;
    var wrapEl = row.id != null && msgsEl ? msgsEl.querySelector('[data-msg-id="' + String(row.id).replace(/"/g, "") + '"]') : null;
    var items = [
      {
        label: "Add reaction",
        run: function () { if (wrapEl) openReactionPicker(wrapEl.querySelector(".dc-tool") || wrapEl, wrapEl); }
      },
      {
        label: "Reply",
        run: function () {
          if (!inputEl) return;
          inputEl.value = "> " + asText(row.body).slice(0, 90) + "\n" + inputEl.value;
          inputEl.focus();
        }
      },
      {
        label: "Copy text",
        run: function () {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(asText(row.body)).catch(noop);
          }
        }
      }
    ];
    if (row.sender_id && row.sender_id !== me.id) {
      items.push({ sep: true });
      items.push({ label: "Message this person", run: function () { openDm(row.sender_id); } });
      items.push({
        label: mutedIds[row.sender_id] ? "Unmute" : "Mute",
        run: function () {
          if (mutedIds[row.sender_id]) delete mutedIds[row.sender_id];
          else mutedIds[row.sender_id] = true;
          lsSet("bunni-muted", JSON.stringify(Object.keys(mutedIds)));
          loadFeed();
        }
      });
      items.push({
        label: iBlockedSet[row.sender_id] ? "Unblock" : "Block",
        danger: !iBlockedSet[row.sender_id],
        run: function () {
          if (iBlockedSet[row.sender_id]) unblockUser(row.sender_id);
          else blockUser(row.sender_id);
        }
      });
      items.push({ label: "Report message", danger: true, run: function () { reportMessage(row); } });
      if (canModerate(row.sender_id)) {
        items.push({ sep: true });
        items.push({ label: "Moderate @" + ((profileMap[row.sender_id] || {}).username || "user") + "…", run: function () { openUserMenu(x, y, row.sender_id, true); } });
      }
    }
    if (row.id != null) {
      items.push({ label: row.pinned ? "Unpin message" : "Pin message", run: function () { pinMessage(row, !row.pinned); } });
    }
    if (mine && asText(row.body).indexOf("[[poll]]") !== 0) {
      items.push({ sep: true });
      items.push({ label: "Edit message", run: function () { editMessage(row, isGlobal); } });
    }
    var canDelete = mine || (tableOf(row) === "global_messages" ? (iAmStaff() || (view.kind === "server" && isServerStaff(view.serverId))) : iAmSiteStaff());
    if (canDelete) {
      items.push({ sep: true });
      items.push({
        label: "Delete message",
        danger: true,
        run: function () {
          var table = tableOf(row);
          sb.from(table).delete().eq("id", row.id).then(function (res) {
            if (res && res.error) { toast("Could not delete: " + res.error.message, "error"); return; }
            var el = msgsEl.querySelector('[data-msg-id="' + row.id + '"]');
            if (el) el.remove();
          });
        }
      });
    }
    openCtx(x, y, items);
  }

  function openUserMenu(x, y, userId, modOnly) {
    if (!userId || !me || userId === me.id) return;
    if (modOnly) { openCtx(x, y, modItemsFor(userId)); return; }
    var prof = profileMap[userId];
    var uname = (prof && prof.username) || "user";
    var items = [
      { label: "View profile", run: function () { openProfileCard(userId); } },
      { label: "DM @" + uname, run: function () { openDm(userId); } },
      {
        label: "Copy username",
        run: function () {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText("@" + uname).catch(noop);
        }
      },
      { sep: true },
      {
        label: iBlockedSet[userId] ? "Unblock" : "Block",
        danger: !iBlockedSet[userId],
        run: function () {
          if (iBlockedSet[userId]) unblockUser(userId);
          else blockUser(userId);
        }
      }
    ];
    var mods = modItemsFor(userId);
    if (mods.length) {
      items.push({ sep: true });
      items = items.concat(mods);
    }
    openCtx(x, y, items);
  }

  function openChannelMenu(x, y, ch) {
    var owner = view.serverId === "legacy" ? iAmOwner() : isServerStaff(view.serverId);
    var items = [
      {
        label: "Copy #" + ch.name,
        run: function () {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText("#" + ch.name).catch(noop);
        }
      }
    ];
    if (owner) {
      items.push({ sep: true });
      items.push({ label: "Channel settings", run: function () { openChannelSettings(ch); } });
      if (!ch.legacy) {
        items.push({
          label: ch.is_private ? "Make public" : "Make private (staff only)",
          run: function () { setChannelPrivacy(ch, !ch.is_private); }
        });
      }
      items.push({ label: "Delete channel", danger: true, run: function () { deleteChannel(ch); } });
    }
    openCtx(x, y, items);
  }

  function openServerMenu(x, y, srv) {
    srv = srv || { id: "legacy", name: "Bunni", legacy: true };
    var owner = srv.legacy ? iAmOwner() : (myServerRoles[srv.id] === "owner" || iAmOwner());
    var items = [{ label: "Invite people", run: function () { openInviteModal(srv); } }];
    if (srv.legacy ? iAmOwner() : (myServerRoles[srv.id] === "owner" || myServerRoles[srv.id] === "admin" || iAmOwner())) {
      items.push({ label: "Create a channel", run: function () { createChannelDialog(); } });
    }
    if (owner) {
      items.push({ sep: true });
      items.push({ label: "Rename server", run: function () { renameServer(srv); } });
      if (!srv.legacy) items.push({ label: "Delete server", danger: true, run: function () { deleteServer(srv); } });
    }
    items.push({ sep: true });
    items.push({ label: "Find a server", run: openBrowseServers });
    openCtx(x, y, items);
  }

  /* ---------- 15. Modals ---------- */
  function modalShell(title) {
    var back = document.createElement("div");
    back.className = "dc-modal-back";
    var box = document.createElement("div");
    box.className = "dc-modal";
    var h = document.createElement("h4");
    h.textContent = title;
    box.appendChild(h);
    back.appendChild(box);
    document.body.appendChild(back);
    var close = function () { if (back.parentNode) back.remove(); };
    back.addEventListener("click", function (e) { if (e.target === back) close(); });
    return { back: back, box: box, close: close };
  }

  function modalButtons(box, okLabel, okClass) {
    var row = document.createElement("div");
    row.className = "dc-modal-row";
    var cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "dc-btn";
    cancel.textContent = "Cancel";
    var ok = document.createElement("button");
    ok.type = "button";
    ok.className = "dc-btn " + (okClass || "dc-btn-primary");
    ok.textContent = okLabel;
    row.appendChild(cancel);
    row.appendChild(ok);
    box.appendChild(row);
    return { cancel: cancel, ok: ok };
  }

  function askText(title, label, value, placeholder) {
    return new Promise(function (resolve) {
      var m = modalShell(title);
      var field = document.createElement("label");
      field.className = "dc-field";
      var cap = document.createElement("span");
      cap.textContent = label;
      var inp = document.createElement("input");
      inp.type = "text";
      inp.value = value || "";
      inp.placeholder = placeholder || "";
      field.appendChild(cap);
      field.appendChild(inp);
      m.box.appendChild(field);
      var btns = modalButtons(m.box, "Save");
      btns.cancel.addEventListener("click", function () { m.close(); resolve(null); });
      btns.ok.addEventListener("click", function () { var v = inp.value.trim(); m.close(); resolve(v || null); });
      inp.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); btns.ok.click(); }
      });
      setTimeout(function () { inp.focus(); }, 40);
    });
  }

  function askChoice(title, label, options, value) {
    return new Promise(function (resolve) {
      var m = modalShell(title);
      var field = document.createElement("label");
      field.className = "dc-field";
      var cap = document.createElement("span");
      cap.textContent = label;
      var sel = document.createElement("select");
      options.forEach(function (o) {
        var opt = document.createElement("option");
        opt.value = o.value;
        opt.textContent = o.label;
        sel.appendChild(opt);
      });
      sel.value = value;
      field.appendChild(cap);
      field.appendChild(sel);
      m.box.appendChild(field);
      var btns = modalButtons(m.box, "Done");
      btns.cancel.addEventListener("click", function () { m.close(); resolve(null); });
      btns.ok.addEventListener("click", function () { var v = sel.value; m.close(); resolve(v); });
    });
  }

  function confirmAsk(title, text, okLabel) {
    return new Promise(function (resolve) {
      var m = modalShell(title);
      var p = document.createElement("p");
      p.className = "dc-modal-text";
      p.textContent = text;
      m.box.appendChild(p);
      var btns = modalButtons(m.box, okLabel || "Do it", "dc-btn-danger");
      btns.cancel.addEventListener("click", function () { m.close(); resolve(false); });
      btns.ok.addEventListener("click", function () { m.close(); resolve(true); });
    });
  }

  /* ---------- 16. Server and channel actions ---------- */
  function createServerDialog() {
    askText("New server", "Server name", "", "e.g. Period 3").then(function (name) {
      if (!name) return;
      createServer(name, false).then(function (srv) {
        if (srv && srv.id) openServer(srv.id);
      });
    });
  }

  function renameServer(srv) {
    askText("Rename server", "Server name", srv.name, "").then(function (name) {
      if (!name) return;
      if (srv.legacy) { toast("The built-in server can't be renamed — run supabase-schema.sql for real servers.", "error"); return; }
      sb.from("servers").update({ name: name }).eq("id", srv.id).then(function (res) {
        if (res && res.error) { toast("Rename failed: " + res.error.message, "error"); return; }
        srv.name = name;
        if (serverNameBtn) serverNameBtn.textContent = name;
        renderRail();
        toast("Server renamed.");
      });
    });
  }

  function deleteServer(srv) {
    if (srv.legacy) { toast("The built-in server can't be deleted.", "error"); return; }
    confirmAsk("Delete server", "Delete “" + srv.name + "” and its channels? This cannot be undone.", "Delete").then(function (ok) {
      if (!ok) return;
      Promise.resolve(sb.from("servers").delete().eq("id", srv.id).select()).then(function (res) {
        if (res && !res.error && res.data && res.data.length) return { ok: true };
        return Promise.resolve(sb.rpc("delete_server", { sid: srv.id })).then(function (r) {
          if (r && !r.error) return { ok: true };
          return {
            ok: false,
            msg: (res && res.error && res.error.message) || (r && r.error && r.error.message) || "the database refused it"
          };
        }, function () {
          return { ok: false, msg: (res && res.error && res.error.message) || "the database refused it" };
        });
      }).then(function (out) {
        if (!out || !out.ok) {
          toast("Could not delete the server: " + ((out && out.msg) || "refused") + " — run PART 6 of supabase-schema.sql.", "error");
          return;
        }
        toast("Server deleted.");
        loadServers().then(function () { openDmHome(); });
      });
    });
  }

  function openBrowseServers() {
    if (!caps.servers) {
      toast("Servers aren't available yet — run PART 2 of supabase-schema.sql in Supabase, then reload the page.", "error");
      return;
    }
    var m = modalShell("Servers");
    var list = document.createElement("div");
    list.className = "dc-pick-list";
    servers.forEach(function (srv) {
      var row = document.createElement("div");
      row.className = "dc-pick-row";
      var name = document.createElement("span");
      name.textContent = srv.name;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dc-btn dc-btn-primary";
      var joined = !!myServerRoles[srv.id];
      btn.textContent = joined ? "Open" : "Join";
      btn.addEventListener("click", function () {
        m.close();
        if (joined) { openServer(srv.id); return; }
        sb.from("server_members").insert({ server_id: srv.id, user_id: me.id, role: "member" }).then(function (res) {
          if (res && res.error) { toast("Could not join: " + res.error.message, "error"); return; }
          myServerRoles[srv.id] = "member";
          renderRail();
          openServer(srv.id);
        });
      });
      row.appendChild(name);
      row.appendChild(btn);
      list.appendChild(row);
    });
    if (!servers.length) {
      var p = document.createElement("p");
      p.className = "dc-modal-text";
      p.textContent = "No servers yet — make one with the + at the bottom of the rail.";
      list.appendChild(p);
    }
    m.box.appendChild(list);
    var closeRow = document.createElement("div");
    closeRow.className = "dc-modal-row";
    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "dc-btn";
    closeBtn.textContent = "Close";
    closeBtn.addEventListener("click", m.close);
    closeRow.appendChild(closeBtn);
    m.box.appendChild(closeRow);
  }

  function createChannelDialog() {
    if (view.kind !== "server") { toast("Open a server first.", "error"); return; }
    if (!canManageChannels()) {
      toast("Only the server owner and admins can add channels.", "error");
      return;
    }
    askText("New channel", "Channel name", "", "e.g. homework").then(function (raw) {
      if (!raw) return;
      var name = raw.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 24);
      if (!name) { toast("Use letters, numbers or dashes.", "error"); return; }
      var serverId = view.serverId;
      if (serverId === "legacy") {
        if (!iAmOwner()) { toast("Only the owner can add channels on the built-in server.", "error"); return; }
        var names = (channelsByServer.legacy || []).map(function (c) { return c.name; });
        if (names.indexOf(name) > -1) { toast("That channel already exists.", "error"); return; }
        names.push(name);
        lsSet("bunni-channels", JSON.stringify(names));
        sb.from("channels").insert({ name: name, created_by: me.id }).then(function (res) {
          if (res && res.error && !/duplicate|unique|exists/i.test(res.error.message || "")) {
            toast("Channel saved here, but not for everyone: " + res.error.message, "error");
          }
          loadChannels("legacy").then(function () { openChannel("legacy", "n:" + name); });
        });
        return;
      }
      Promise.resolve(sb.rpc("create_channel", { sid: serverId, cname: name })).then(function (r) {
        if (r && !r.error) return { id: r.data };
        return Promise.resolve(sb.from("server_channels")
          .insert({ server_id: serverId, name: name, is_private: false, created_by: me.id })
          .select().single())
          .then(function (res) {
            if (res && res.error) return { error: res.error.message };
            return { id: res.data && res.data.id };
          }, function (err) {
            return { error: (err && err.message) || "network" };
          });
      }).then(function (out) {
        if (!out || out.error) {
          console.warn("[Bunni] create channel:", out && out.error);
          toast("Couldn't create that channel.", "error");
          return;
        }
        loadChannels(serverId).then(function () {
          if (out.id) openChannel(serverId, out.id);
          toast("Channel #" + name + " created.");
        });
      });
    });
  }

  function renameChannel(ch) {
    askText("Rename channel", "Channel name", ch.name, "").then(function (raw) {
      if (!raw) return;
      var name = raw.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 24);
      if (!name || name === ch.name) return;
      if (ch.legacy) {
        sb.from("channels").insert({ name: name, created_by: me && me.id }).then(function (res) {
          if (res && res.error && !/duplicate|unique|exists/i.test(res.error.message || "")) {
            toast("Could not rename: " + res.error.message, "error");
            return;
          }
          var names = (channelsByServer.legacy || []).map(function (c) { return c.name; });
          if (names.indexOf(name) === -1) names.push(name);
          lsSet("bunni-channels", JSON.stringify(names));
          loadChannels("legacy").then(function () {
            openChannel("legacy", "n:" + name);
            toast("On the built-in server a channel can't be renamed, so #" + name + " was made instead.");
          });
        });
        return;
      }
      sb.from("server_channels").update({ name: name }).eq("id", ch.id).then(function (res) {
        if (res && res.error) { toast("Rename failed: " + res.error.message, "error"); return; }
        ch.name = name;
        loadChannels(view.serverId).then(function () {
          renderChannels();
          updateHead();
          toast("Channel renamed.");
        });
      });
    });
  }

  function setChannelPrivacy(ch, makePrivate) {
    if (ch.legacy) { toast("Private channels need the new tables — run supabase-schema.sql.", "error"); return; }
    sb.from("server_channels").update({ is_private: !!makePrivate }).eq("id", ch.id).then(function (res) {
      if (res && res.error) { toast("Could not change it: " + res.error.message, "error"); return; }
      ch.is_private = !!makePrivate;
      loadChannels(view.serverId).then(function () {
        renderChannels();
        updateHead();
        toast(makePrivate ? "#" + ch.name + " is now private (staff only)." : "#" + ch.name + " is public again.");
      });
    });
  }

  function afterChannelGone() {
    var sid = view.serverId || "legacy";
    loadChannels(sid).then(function (list) {
      var next = list.filter(canSeeChannel)[0];
      if (next) {
        openChannel(sid, next.id);
      } else {
        view.channelId = null;
        renderChannels();
        updateHead();
        loadFeed();
      }
    });
  }

  function deleteChannel(ch) {
    if (!ch) return;
    confirmAsk("Delete channel", "Delete #" + ch.name + " for everyone? Its messages stay in the database, but the channel goes away.", "Delete")
      .then(function (ok) {
        if (!ok) return;

        if (ch.legacy) {
          Promise.resolve(sb.from("channels").delete().eq("name", ch.name).select()).then(function (res) {
            if (res && res.error) { toast("Could not delete #" + ch.name + ": " + res.error.message, "error"); return; }
            if (!(res && res.data && res.data.length)) {
              toast("Only the site owner can remove a channel from the built-in server.", "error");
              return;
            }
            var left = (channelsByServer.legacy || []).map(function (c) { return c.name; }).filter(function (n) { return n !== ch.name; });
            lsSet("bunni-channels", JSON.stringify(left));
            channelsByServer.legacy = (channelsByServer.legacy || []).filter(function (c) { return c.name !== ch.name; });
            toast("Channel removed.");
            afterChannelGone();
          }, function (err) {
            toast("Could not delete: " + ((err && err.message) || "network"), "error");
          });
          return;
        }

        deleteChannelRow(ch).then(function (outcome) {
          if (!outcome || !outcome.ok) {
            console.warn("[Bunni] channel delete:", outcome && outcome.msg);
            toast("Couldn't delete #" + ch.name + " — only the server owner or an admin can remove a channel.", "error");
            return;
          }
          toast("Channel deleted.");
          afterChannelGone();
        });
      });
  }

  if (addServerBtn) addServerBtn.addEventListener("click", createServerDialog);
  if (addChannelBtn) addChannelBtn.addEventListener("click", createChannelDialog);
  if (serverMenuBtn) {
    serverMenuBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      var r = serverMenuBtn.getBoundingClientRect();
      openServerMenu(r.left, r.bottom + 4, currentServer());
    });
  }
  if (serverNameBtn) {
    serverNameBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      var r = serverNameBtn.getBoundingClientRect();
      openServerMenu(r.left, r.bottom + 4, currentServer());
    });
  }
  if (sideToggle) {
    sideToggle.addEventListener("click", function () {
      if (app) app.classList.toggle("side-open");
    });
  }
  if (userSearch) userSearch.addEventListener("input", renderPeople);

  /* ---------- 17. Profile + account deletion ---------- */
  function saveProfile(patch) {
    if (!me) return Promise.resolve(false);
    return Promise.resolve(sb.from("profiles").update(patch).eq("id", me.id)).then(function (res) {
      if (res && res.error) {
        toast("Profile save failed: " + res.error.message + " — run supabase-schema.sql to add the columns.", "error");
        return false;
      }
      Object.keys(patch).forEach(function (k) { me[k] = patch[k]; });
      profileMap[me.id] = me;
      renderMe();
      renderPeople();
      refreshRowAvatars();
      updateHead();
      return true;
    }).catch(function () { return false; });
  }

  /* Bunni Settings → Account saved the profile: show it here straight away */
  document.addEventListener("bunni-profile-saved", function (e) {
    if (!me || !e.detail) return;
    Object.keys(e.detail).forEach(function (k) { me[k] = e.detail[k]; });
    profileMap[me.id] = me;
    if (me.avatar) { avatarMap[me.id] = me.avatar; localAvatars[me.id] = me.avatar; }
    renderMe(); renderPeople(); refreshRowAvatars(); updateHead();
  });

  if ($("pf-save")) {
    $("pf-save").addEventListener("click", function () {
      var patch = {
        display_name: ($("pf-display") && $("pf-display").value.trim()) || (me && me.display_name) || "user",
        bio: ($("pf-bio") && $("pf-bio").value.trim()) || null,
        accent: ($("pf-accent") && $("pf-accent").value) || null,
        banner: ($("pf-banner") && $("pf-banner").value) || null
      };
      saveProfile(patch).then(function (ok) { if (ok) toast("Profile saved."); });
    });
  }

  function openProfileModal() {
    if (!me) return;
    var m = modalShell("Your profile");

    var top = document.createElement("div");
    top.className = "dc-profile-top";
    var avWrap = document.createElement("button");
    avWrap.type = "button";
    avWrap.className = "dc-av dc-av-xl";
    if (avatarSrc(me.id)) {
      var ai = document.createElement("img");
      ai.src = avatarSrc(me.id);
      ai.alt = "";
      avWrap.appendChild(ai);
    } else {
      avWrap.textContent = initialOf(me.display_name || me.username);
    }
    avWrap.title = "Change your picture";
    var who = document.createElement("div");
    who.className = "dc-profile-who";
    var b1 = document.createElement("b");
    b1.textContent = me.display_name || me.username;
    var i1 = document.createElement("i");
    i1.textContent = "@" + me.username;
    who.appendChild(b1);
    who.appendChild(i1);
    top.appendChild(avWrap);
    top.appendChild(who);
    m.box.appendChild(top);

    var change = document.createElement("button");
    change.type = "button";
    change.className = "dc-btn";
    change.textContent = "Change picture";
    change.addEventListener("click", function () {
      m.close();
      if (avatarFile) avatarFile.click();
    });
    avWrap.addEventListener("click", function () {
      m.close();
      if (avatarFile) avatarFile.click();
    });
    m.box.appendChild(change);

    var bannerBtn = document.createElement("button");
    bannerBtn.type = "button";
    bannerBtn.className = "dc-btn";
    bannerBtn.textContent = "Change banner picture";
    bannerBtn.addEventListener("click", function () {
      m.close();
      openBannerPicker();
    });
    m.box.appendChild(bannerBtn);

    function field(labelText, value, type) {
      var l = document.createElement("label");
      l.className = "dc-field";
      var s = document.createElement("span");
      s.textContent = labelText;
      var inp = document.createElement("input");
      inp.type = type || "text";
      inp.value = value || "";
      l.appendChild(s);
      l.appendChild(inp);
      m.box.appendChild(l);
      return inp;
    }

    var nameI = field("Display name", me.display_name || "", "text");
    var bioI = field("Bio", me.bio || "", "text");
    var accentI = field("Name colour", me.accent || "#e11d48", "color");
    var bannerI = field("Banner colour", me.banner || "#1e1229", "color");

    var row = document.createElement("div");
    row.className = "dc-modal-row";
    var del = document.createElement("button");
    del.type = "button";
    del.className = "dc-btn dc-btn-danger";
    del.textContent = "Delete account";
    var close = document.createElement("button");
    close.type = "button";
    close.className = "dc-btn";
    close.textContent = "Close";
    var save = document.createElement("button");
    save.type = "button";
    save.className = "dc-btn dc-btn-primary";
    save.textContent = "Save";
    if (iHaveOwnerRole()) row.appendChild(del);
    row.appendChild(close);
    row.appendChild(save);
    m.box.appendChild(row);

    close.addEventListener("click", m.close);
    save.addEventListener("click", function () {
      saveProfile({
        display_name: nameI.value.trim() || me.display_name,
        bio: bioI.value.trim() || null,
        accent: accentI.value || null,
        banner: bannerI.value || null
      }).then(function (ok) {
        if (ok) { m.close(); toast("Profile saved."); }
      });
    });
    del.addEventListener("click", function () {
      m.close();
      deleteAccount();
    });
  }
  if (profileBtn) profileBtn.addEventListener("click", openProfileModal);

  function deleteAccount() {
    if (!iHaveOwnerRole()) {
      toast("Only the owner can delete accounts.", "error");
      return;
    }
    confirmAsk("Delete account", "This removes your profile, messages, blocks and picture, then logs you out. It cannot be undone.", "Delete everything")
      .then(function (ok) {
        if (!ok || !me) return;
        var id = me.id;
        Promise.resolve(sb.rpc("delete_my_account")).then(function (res) {
          if (res && res.error) {
            return Promise.all([
              Promise.resolve(sb.from("global_messages").delete().eq("sender_id", id)),
              Promise.resolve(sb.from("direct_messages").delete().eq("sender_id", id)),
              Promise.resolve(sb.from("blocks").delete().eq("blocker_id", id)),
              Promise.resolve(sb.from("profiles").delete().eq("id", id))
            ]);
          }
          return null;
        }).then(function () {
          try {
            localStorage.removeItem("bunni-avatars");
            localStorage.removeItem("bunni-notices-v2");
          } catch (e) {}
          toast("Account deleted. Logging you out.");
          setTimeout(function () { sb.auth.signOut(); }, 900);
        }).catch(function () {
          toast("Could not delete the account — try again in a minute.", "error");
        });
      });
  }

  /* ---------- 18. Session / boot ---------- */
  function onSession(user) {
    window.BunniSetAuthUser(user || null);
    if (!user) {
      me = null;
      if (rtChannel) { try { sb.removeChannel(rtChannel); } catch (e) {} rtChannel = null; rtUserId = null; }
      if (app) app.hidden = true;
      if (authPanel) authPanel.hidden = false;
      return;
    }
    if (me && me.id === user.id) return;

    Promise.resolve(sb.from("profiles").select("*").eq("id", user.id).maybeSingle()).then(function (res) {
      if (res && res.data) return res.data;
      var meta = user.user_metadata || {};
      var uname = cleanUsername(meta.username || String(user.email || "user").split("@")[0].replace(/[^a-zA-Z0-9_]/g, "_"));
      if (!uname) uname = "u_" + user.id.slice(0, 6);
      var dname = (meta.display_name || uname).trim().slice(0, 40);
      return Promise.resolve(sb.from("profiles").insert({
        id: user.id,
        username: uname,
        display_name: dname,
        email: meta.has_custom_email && user.email ? user.email : null
      }).select().single()).then(function (ins) {
        if (ins && ins.data) return ins.data;
        return { id: user.id, username: uname, display_name: dname };
      });
    }).then(function (prof) {
      if (!prof) return;
      me = prof;
      profileMap[me.id] = me;
      if (me.avatar) avatarMap[me.id] = me.avatar;
      if (authPanel) authPanel.hidden = true;
      if (app) app.hidden = false;
      renderMe();
      updateHead();
      return detectCaps()
        .then(function () { return loadDirectory(); })
        .then(function () { return loadServers(); })
        .then(function () {
          var last = lsGet("bunni-last-channel", "");
          var parts = last ? last.split("|") : [];
          if (parts.length === 2 && serverById(parts[0])) {
            return openServer(parts[0]).then(function () {
              var list = channelsOf(parts[0]);
              for (var i = 0; i < list.length; i++) {
                if (list[i].id === parts[1]) { openChannel(parts[0], parts[1]); break; }
              }
            });
          }
          var firstJoined = null;
          for (var i = 0; i < servers.length; i++) {
            if (myServerRoles[servers[i].id]) { firstJoined = servers[i]; break; }
          }
          if (firstJoined) return openServer(firstJoined.id);
          if (servers.length) return openServer(servers[0].id);
          return openDmHome();
        })
        .then(function () { subscribeRealtime(); startRingChannel(); })
        .then(function () { return handleInviteLink(); });
    }).catch(function (err) {
      if (authStatus) authStatus.textContent = (err && err.message) || "Could not load your profile.";
    });
  }

  sb.auth.getSession().then(function (res) {
    onSession(res && res.data && res.data.session ? res.data.session.user : null);
  }).catch(function () { onSession(null); });

  sb.auth.onAuthStateChange(function (_event, session) {
    onSession(session ? session.user : null);
  });

  var dndToggle = $("dnd-toggle");
  if (dndToggle) {
    dndToggle.checked = dndOn;
    dndToggle.addEventListener("change", function () {
      dndOn = dndToggle.checked;
      lsSet("bunni-dnd", dndOn ? "1" : "0");
    });
  }

  if (jumpBtn && msgsEl) {
    jumpBtn.addEventListener("click", function () {
      msgsEl.scrollTop = msgsEl.scrollHeight;
      jumpBtn.hidden = true;
    });
    msgsEl.addEventListener("scroll", function () {
      var far = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight > 260;
      jumpBtn.hidden = !far;
    });
  }

  /* ==================================================================
     19. Server status, member list, profile cards, channel settings,
         message editing and the typing indicator.
     ================================================================== */

  var sideScroll = document.querySelector(".dc-side-scroll");
  var serverStatusEl = null;

  /* Kept for the calls in the code below, but it never puts text on screen —
     the sidebar is for people, not for database errors. */
  function setStatus(text) {
    if (text) console.warn("[Bunni]", text);
  }

  var headActions = document.querySelector(".dc-head-actions");
  var membersBtn = document.createElement("button");
  membersBtn.type = "button";
  membersBtn.className = "dc-icon-btn";
  membersBtn.title = "Members";
  membersBtn.setAttribute("aria-label", "Members");
  membersBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c1-3.4 3.4-5 6.5-5s5.5 1.6 6.5 5"/><circle cx="17" cy="9" r="2.6"/><path d="M17 14.5c2.3 0 3.9 1.2 4.6 3.6"/></svg>';
  if (headActions) headActions.insertBefore(membersBtn, headActions.firstChild);
  membersBtn.addEventListener("click", function () {
    if (app) app.classList.toggle("members-open");
  });

  var membersPanel = document.createElement("aside");
  membersPanel.className = "dc-members";
  var membersTitle = document.createElement("p");
  membersTitle.className = "dc-cat";
  membersTitle.textContent = "Members";
  var membersList = document.createElement("div");
  membersList.className = "dc-member-list";
  membersPanel.appendChild(membersTitle);
  membersPanel.appendChild(membersList);
  if (app) app.appendChild(membersPanel);

  var memberRoles = {};
  var membersPending = {};
  var membersLoadedFor = null;

  function loadMembersForView() {
    if (view.kind === "group") {
      memberRoles = {};
      (groupMembers[view.groupId] || []).forEach(function (id) { memberRoles[id] = "member"; });
      membersLoadedFor = "g:" + view.groupId;
      if (membersTitle) membersTitle.textContent = "In this group";
      return ensureProfiles(Object.keys(memberRoles));
    }
    if (view.kind === "dm") {
      memberRoles = {};
      membersLoadedFor = "dm";
      if (membersTitle) membersTitle.textContent = "People here";
      return Promise.resolve();
    }
    var sid = view.serverId;
    if (!sid || sid === "legacy" || !caps.servers) {
      memberRoles = {};
      return Promise.resolve();
    }
    if (membersLoadedFor === sid) return Promise.resolve();
    return Promise.resolve(sb.from("server_members").select("user_id, role").eq("server_id", sid))
      .then(function (res) {
        memberRoles = {};
        ((res && !res.error && res.data) || []).forEach(function (r) {
          if (r) memberRoles[r.user_id] = r.role || "member";
        });
        membersLoadedFor = sid;
        if (membersTitle) membersTitle.textContent = "Members";
      })
      .catch(function () {});
  }

  function renderMembers() {
    if (!membersList) return;
    membersList.textContent = "";
    var ids = [];
    if (view.kind === "group") {
      ids = (groupMembers[view.groupId] || []).slice();
    } else if (view.kind === "dm" && view.peerId && me) {
      ids = [me.id, view.peerId];
    } else if (view.kind === "server" && view.serverId !== "legacy" && Object.keys(memberRoles).length) {
      ids = Object.keys(memberRoles);
    } else {
      ids = profiles.map(function (p) { return p.id; });
    }
    if (!ids.length) {
      var none = document.createElement("p");
      none.className = "dc-status";
      none.textContent = "Nobody else yet.";
      membersList.appendChild(none);
      return;
    }
    var srvRank = function (id) {
      var r = String(memberRoles[id] || "").toLowerCase();
      return Math.max(rankOf(id) * 10, r === "owner" ? 9 : r === "admin" ? 8 : r === "mod" ? 7 : 0);
    };
    ids = ids.slice().sort(function (a, b) {
      var pa = profileMap[a] || {}, pb = profileMap[b] || {};
      var on = (onlineSet[b] ? 1 : 0) - (onlineSet[a] ? 1 : 0);
      if (srvRank(b) !== srvRank(a)) return srvRank(b) - srvRank(a);
      if (on) return on;
      return String(pa.display_name || pa.username || "").localeCompare(String(pb.display_name || pb.username || ""));
    });
    var onlineCount = ids.filter(function (id) { return onlineSet[id]; }).length;
    var countEl = document.createElement("p");
    countEl.className = "dc-online-count";
    countEl.innerHTML = '<span class="dc-dot-on"></span>' + onlineCount + " online · " + ids.length + (ids.length === 1 ? " member" : " members");
    membersList.appendChild(countEl);
    ids.forEach(function (id) {
      var p = profileMap[id];
      if (!p) {
        if (!membersPending[id]) {
          membersPending[id] = true;
          ensureProfile(id, function () {
            delete membersPending[id];
            renderMembers();
          });
        }
        return;
      }
      var row = document.createElement("button");
      row.type = "button";
      row.className = "dc-member";
      row.appendChild(avatarNode(id, p.display_name || p.username));
      var meta = document.createElement("span");
      meta.className = "dc-member-meta";
      var nm = document.createElement("b");
      nm.textContent = p.display_name || p.username;
      if (p.accent) nm.style.color = p.accent;
      var sub = document.createElement("i");
      sub.textContent = statusOf(p) || "@" + p.username;
      var nmRow = document.createElement("span");
      nmRow.className = "dc-name-row";
      nmRow.appendChild(nm);
      var mtag = roleTag(id, view.kind === "server" ? view.serverId : null);
      if (mtag) nmRow.appendChild(mtag);
      meta.appendChild(nmRow);
      meta.appendChild(sub);
      row.appendChild(meta);
      if (me && id === me.id) sub.textContent = "You · " + sub.textContent;
      row.addEventListener("click", function () { openProfileCard(id); });
      row.addEventListener("contextmenu", function (ev) { ev.preventDefault(); openUserMenu(ev.clientX, ev.clientY, id); });
      membersList.appendChild(row);
    });
  }

  function refreshChatExtras() {
    ensureTypingChannel();
    loadMembersForView().then(renderMembers);
  }

  /* ---------- profile card ---------- */
  function openProfileCard(userId) {
    if (!userId || !me) return;
    var m = modalShell("Profile");
    m.box.classList.add("dc-profile-card");
    var titleEl = m.box.querySelector("h4");
    if (titleEl) titleEl.remove();
    var holder = document.createElement("p");
    holder.className = "dc-modal-text";
    holder.textContent = "Loading…";
    m.box.appendChild(holder);

    Promise.resolve(sb.from("profiles").select("*").eq("id", userId).maybeSingle()).then(function (res) {
      if (holder.parentNode) holder.remove();
      var p = (res && !res.error && res.data) || profileMap[userId] || { id: userId, username: "user", display_name: "User" };
      profileMap[p.id] = p;
      var isMe = p.id === me.id;

      var banner = document.createElement("div");
      banner.className = "dc-card-banner";
      if (p.banner_url) {
        banner.style.backgroundImage = "url(" + p.banner_url + ")";
        banner.style.backgroundSize = "cover";
        banner.style.backgroundPosition = "center";
      } else {
        banner.style.background = p.banner || "var(--accent)";
      }
      m.box.insertBefore(banner, m.box.firstChild);

      var top = document.createElement("div");
      top.className = "dc-card-top";
      top.appendChild(avatarNode(p.id, p.display_name || p.username, "dc-av-xl"));
      var who = document.createElement("div");
      who.className = "dc-card-who";
      var nm = document.createElement("b");
      nm.textContent = p.display_name || p.username;
      if (p.accent) nm.style.color = p.accent;
      var hd = document.createElement("i");
      hd.textContent = "@" + p.username;
      who.appendChild(nm);
      who.appendChild(hd);
      if (p.pronouns) {
        var pr = document.createElement("i");
        pr.className = "dc-card-pronouns";
        pr.textContent = p.pronouns;
        who.appendChild(pr);
      }
      var cardTag = roleTag(p.id, view.kind === "server" ? view.serverId : null);
      if (cardTag) who.appendChild(cardTag);
      top.appendChild(who);
      m.box.appendChild(top);

      var st = statusOf(p);
      if (st || onlineSet[p.id]) {
        var stEl = document.createElement("p");
        stEl.className = "dc-card-status";
        stEl.innerHTML = '<span class="dc-dot-on' + (onlineSet[p.id] ? "" : " off") + '"></span>';
        stEl.appendChild(document.createTextNode((onlineSet[p.id] ? "Online" : "Offline") + (st ? " · " + st : "")));
        m.box.appendChild(stEl);
      }
      if (p.bio) {
        var bio = document.createElement("p");
        bio.className = "dc-modal-text";
        bio.textContent = p.bio;
        m.box.appendChild(bio);
      }

      var facts = document.createElement("p");
      facts.className = "dc-card-facts";
      var bits = [];
      if (p.created_at) {
        try { bits.push("Joined " + new Date(p.created_at).toLocaleDateString()); } catch (e) {}
      }
      if (iBlockedSet[p.id]) bits.push("blocked by you");
      if (blockedMeSet[p.id]) bits.push("has blocked you");
      facts.textContent = bits.join(" · ");
      m.box.appendChild(facts);

      var row = document.createElement("div");
      row.className = "dc-modal-row";
      if (!isMe) {
        var dmBtn = document.createElement("button");
        dmBtn.type = "button";
        dmBtn.className = "dc-btn dc-btn-primary";
        dmBtn.textContent = "Message";
        dmBtn.addEventListener("click", function () { m.close(); openDm(p.id); });
        var callB = document.createElement("button");
        callB.type = "button";
        callB.className = "dc-btn";
        callB.textContent = "Call";
        callB.addEventListener("click", function () {
          m.close();
          startCallWith(p.id, false);
        });
        var blkB = document.createElement("button");
        blkB.type = "button";
        blkB.className = "dc-btn dc-btn-danger";
        blkB.textContent = iBlockedSet[p.id] ? "Unblock" : "Block";
        blkB.addEventListener("click", function () {
          m.close();
          if (iBlockedSet[p.id]) unblockUser(p.id);
          else blockUser(p.id);
        });
        row.appendChild(dmBtn);
        row.appendChild(callB);
        row.appendChild(blkB);
        if (canModerate(p.id)) {
          var modB = document.createElement("button");
          modB.type = "button";
          modB.className = "dc-btn";
          modB.textContent = "Moderate";
          modB.addEventListener("click", function (ev) {
            ev.stopPropagation();
            var r = modB.getBoundingClientRect();
            openUserMenu(r.left, r.bottom + 4, p.id, true);
          });
          row.appendChild(modB);
        }
        if (iHaveOwnerRole() && roleOf(p.id) !== "owner") {
          var delB = document.createElement("button");
          delB.type = "button";
          delB.className = "dc-btn dc-btn-danger";
          delB.textContent = "Delete account";
          delB.addEventListener("click", function () {
            m.close();
            ownerDeleteAccount(p);
          });
          row.appendChild(delB);
        }
      } else {
        var editB = document.createElement("button");
        editB.type = "button";
        editB.className = "dc-btn dc-btn-primary";
        editB.textContent = "Edit my profile";
        editB.addEventListener("click", function () { m.close(); openProfileModal(); });
        row.appendChild(editB);
      }
      var closeB = document.createElement("button");
      closeB.type = "button";
      closeB.className = "dc-btn";
      closeB.textContent = "Close";
      closeB.addEventListener("click", m.close);
      row.appendChild(closeB);
      m.box.appendChild(row);
    }).catch(function () {
      holder.textContent = "Could not load that profile.";
    });
  }

  /* ---------- channel settings ---------- */
  function openChannelSettings(ch) {
    if (!ch) return;
    var owner = view.serverId === "legacy" ? iAmOwner() : isServerStaff(view.serverId);
    if (!owner) { toast("Only the server owner or staff can change a channel.", "error"); return; }
    var m = modalShell("Channel settings");

    var nameF = document.createElement("label");
    nameF.className = "dc-field";
    var nameCap = document.createElement("span");
    nameCap.textContent = "Channel name";
    var nameIn = document.createElement("input");
    nameIn.type = "text";
    nameIn.value = ch.name || "";
    nameIn.maxLength = 24;
    nameF.appendChild(nameCap);
    nameF.appendChild(nameIn);
    m.box.appendChild(nameF);

    var topicF = document.createElement("label");
    topicF.className = "dc-field";
    var topicCap = document.createElement("span");
    topicCap.textContent = "Topic — shows under the channel name";
    var topicIn = document.createElement("input");
    topicIn.type = "text";
    topicIn.value = ch.topic || "";
    topicIn.maxLength = 120;
    topicF.appendChild(topicCap);
    topicF.appendChild(topicIn);
    m.box.appendChild(topicF);

    var visF = document.createElement("label");
    visF.className = "dc-field";
    var visCap = document.createElement("span");
    visCap.textContent = "Who can see this channel";
    var visSel = document.createElement("select");
    [["public", "Public — every member can see it"],
     ["private", "Private — only staff can see it at all"]].forEach(function (o) {
      var opt = document.createElement("option");
      opt.value = o[0];
      opt.textContent = o[1];
      visSel.appendChild(opt);
    });
    visSel.value = ch.is_private ? "private" : "public";
    if (ch.legacy) visSel.disabled = true;
    visF.appendChild(visCap);
    visF.appendChild(visSel);
    m.box.appendChild(visF);

    var postF = document.createElement("label");
    postF.className = "dc-field";
    var postCap = document.createElement("span");
    postCap.textContent = "Who can talk here";
    var postSel = document.createElement("select");
    [["everyone", "Everyone can talk"],
     ["staff", "Only staff can talk — everyone else reads"],
     ["owner", "Only the server owner can talk"]].forEach(function (o) {
      var opt = document.createElement("option");
      opt.value = o[0];
      opt.textContent = o[1];
      postSel.appendChild(opt);
    });
    postSel.value = ch.post_mode || "everyone";
    if (ch.legacy) postSel.disabled = true;
    postF.appendChild(postCap);
    postF.appendChild(postSel);
    m.box.appendChild(postF);

    var row = document.createElement("div");
    row.className = "dc-modal-row";
    var del = document.createElement("button");
    del.type = "button";
    del.className = "dc-btn dc-btn-danger";
    del.textContent = "Delete";
    var cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "dc-btn";
    cancel.textContent = "Cancel";
    var save = document.createElement("button");
    save.type = "button";
    save.className = "dc-btn dc-btn-primary";
    save.textContent = "Save";
    row.appendChild(del);
    row.appendChild(cancel);
    row.appendChild(save);
    m.box.appendChild(row);

    cancel.addEventListener("click", m.close);
    del.addEventListener("click", function () { m.close(); deleteChannel(ch); });
    save.addEventListener("click", function () {
      var newName = nameIn.value.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 24);
      var newTopic = topicIn.value.trim().slice(0, 120) || null;
      if (!newName) { toast("Give the channel a name.", "error"); return; }
      m.close();
      if (ch.legacy) {
        if (newName !== ch.name) renameChannel(ch);
        else toast("Nothing to change — the built-in server has no channel settings.");
        return;
      }
      var wantsPrivate = visSel.value === "private";
      var mode = postSel.value;
      sb.from("server_channels").update({ name: newName, is_private: wantsPrivate, topic: newTopic, post_mode: mode }).eq("id", ch.id)
        .then(function (res) {
          if (res && res.error) {
            var fallback = { name: newName, is_private: wantsPrivate };
            if (!/post_mode/i.test(res.error.message || "")) fallback.topic = newTopic;
            return sb.from("server_channels").update(fallback).eq("id", ch.id).then(function (res2) {
              if (res2 && !res2.error) {
                toast("Saved the name and visibility. Run PART 4 of supabase-schema.sql to unlock posting rules and topics.", "error");
              }
              return res2;
            });
          }
          return res;
        })
        .then(function (res2) {
          if (res2 && res2.error) { toast("Could not save: " + res2.error.message, "error"); return; }
          ch.name = newName;
          ch.topic = newTopic;
          ch.is_private = wantsPrivate;
          ch.post_mode = mode;
          loadChannels(view.serverId).then(function () {
            renderChannels();
            updateHead();
            toast("Channel updated.");
          });
        });
    });
  }

  /* ---------- editing a message ---------- */
  function editMessage(row, isGlobal) {
    if (!row || !row.id) return;
    askText("Edit message", "New text", row.body || "", "").then(function (text) {
      if (text === null || !text || text === row.body) return;
      var table = tableOf(row);
      sb.from(table).update({ body: text }).eq("id", row.id).then(function (res) {
        if (res && res.error) {
          toast("Could not edit: " + res.error.message, "error");
          return;
        }
        row.body = text;
        var el = msgsEl ? msgsEl.querySelector('[data-msg-id="' + row.id + '"]') : null;
        if (el) {
          el.setAttribute("data-body", text);
          var bodyEl = el.querySelector(".dc-msg-body");
          if (bodyEl) {
            bodyEl.textContent = "";
            renderText(bodyEl, text);
            bodyEl.classList.toggle("dc-jumbo", isJumboEmoji(text));
            var edited = document.createElement("span");
            edited.className = "dc-edited";
            edited.textContent = "(edited)";
            bodyEl.appendChild(edited);
          }
        }
        toast("Message edited.");
      });
    });
  }

  /* ---------- typing indicator ---------- */
  var typingEl = document.createElement("div");
  typingEl.id = "dc-typing";
  typingEl.className = "dc-typing";
  typingEl.hidden = true;
  if (formEl && formEl.parentNode) formEl.parentNode.insertBefore(typingEl, formEl);

  var typingChannel = null, typingRoom = null, typingSentAt = 0, typingSenders = {};

  function typingRoomName() {
    if (!me) return null;
    if (view.kind === "dm") return view.peerId ? "typing-dm-" + [me.id, view.peerId].sort().join("-") : null;
    if (view.kind === "group") return view.groupId ? "typing-g-" + view.groupId : null;
    var ch = currentChannel();
    if (!ch) return null;
    return "typing-" + view.serverId + "-" + ch.id;
  }

  function ensureTypingChannel() {
    var room = typingRoomName();
    if (!room) return;
    if (typingChannel && typingRoom === room) return;
    if (typingChannel) { try { sb.removeChannel(typingChannel); } catch (e) {} typingChannel = null; }
    typingRoom = room;
    typingSenders = {};
    typingChannel = sb.channel(room, { config: { broadcast: { self: false } } });
    typingChannel.on("broadcast", { event: "typing" }, function (msg) {
      var d = msg && msg.payload ? msg.payload : null;
      if (!d || !d.userId || (me && d.userId === me.id)) return;
      typingSenders[d.userId] = Date.now();
      renderTyping();
    });
    try { typingChannel.subscribe(); } catch (e) {}
  }

  function renderTyping() {
    var now = Date.now();
    var names = [];
    Object.keys(typingSenders).forEach(function (id) {
      if (now - typingSenders[id] > 4000) { delete typingSenders[id]; return; }
      var p = profileMap[id];
      names.push(p ? (p.display_name || p.username) : "Someone");
    });
    if (!names.length) {
      typingEl.hidden = true;
      typingEl.textContent = "";
      return;
    }
    typingEl.hidden = false;
    typingEl.textContent = names.slice(0, 3).join(", ") + (names.length > 1 ? " are typing…" : " is typing…");
  }

  function noteTyping() {
    if (!me || !typingChannel) return;
    var now = Date.now();
    if (now - typingSentAt < 2500) return;
    typingSentAt = now;
    try { typingChannel.send({ type: "broadcast", event: "typing", payload: { userId: me.id } }); } catch (e) {}
  }

  if (inputEl) inputEl.addEventListener("input", noteTyping);
  setInterval(function () { if (!typingEl.hidden) renderTyping(); }, 1500);

  /* ==================================================================
     20. Channel posting rules, server invites, invite links
     ================================================================== */

  /* May I talk in this channel? Public/private is about *seeing* a channel;
     post_mode is about *talking* in it: everyone | staff | owner. */
  function canPostIn(ch) {
    if (!ch) return false;
    if (view.kind !== "server") return true;
    if (ch.legacy) return true;
    var mode = ch.post_mode || "everyone";
    if (mode === "everyone") return true;
    if (iAmOwner()) return true;
    var role = myServerRoles[view.serverId];
    if (mode === "staff") {
      return role === "owner" || role === "admin" || role === "mod" || iAmStaff();
    }
    if (mode === "owner") return role === "owner";
    return true;
  }

  function openInviteModal(srv) {
    srv = srv || currentServer();
    if (!srv || !srv.id || srv.legacy) {
      toast("Invites need a real server — run PARTS 2 and 4 of supabase-schema.sql first.", "error");
      return;
    }
    var m = modalShell("Invite people to " + srv.name);
    var out = document.createElement("p");
    out.className = "dc-modal-text";
    out.textContent = "Making an invite code…";
    m.box.appendChild(out);

    var row = document.createElement("div");
    row.className = "dc-modal-row";
    var close = document.createElement("button");
    close.type = "button";
    close.className = "dc-btn";
    close.textContent = "Close";
    close.addEventListener("click", m.close);
    row.appendChild(close);
    m.box.appendChild(row);

    Promise.resolve(sb.rpc("create_server_invite", { sid: srv.id })).then(function (res) {
      if (res && res.error) {
        console.warn("[Bunni] invite:", res.error.message);
        out.textContent = "Couldn't make an invite link. Try again in a moment.";
        return;
      }
      var code = res && res.data ? String(res.data) : "";
      if (!code) { out.textContent = "No invite code came back."; return; }
      var link = location.origin + location.pathname + "?invite=" + encodeURIComponent(code);
      out.textContent = "Code " + code + " · anyone with this link joins " + srv.name + ".";

      var field = document.createElement("label");
      field.className = "dc-field";
      var cap = document.createElement("span");
      cap.textContent = "Invite link";
      var inp = document.createElement("input");
      inp.type = "text";
      inp.value = link;
      inp.readOnly = true;
      field.appendChild(cap);
      field.appendChild(inp);
      m.box.insertBefore(field, row);

      var copy = document.createElement("button");
      copy.type = "button";
      copy.className = "dc-btn dc-btn-primary";
      copy.textContent = "Copy link";
      copy.addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(link).then(function () { toast("Invite link copied."); }).catch(function () { toast(link); });
        } else {
          toast(link);
        }
      });

      var share = document.createElement("button");
      share.type = "button";
      share.className = "dc-btn";
      share.textContent = "Share";
      share.addEventListener("click", function () {
        if (navigator.share) {
          navigator.share({ title: "Bunni", text: "Join " + srv.name + " on Bunni", url: link }).catch(function () {});
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(link).catch(function () {});
          toast("Invite link copied.");
        } else {
          toast(link);
        }
      });

      row.insertBefore(copy, close);
      row.insertBefore(share, close);
    }).catch(function () {
      out.textContent = "Couldn't make an invite link.";
    });
  }

  function inviteCodeFromUrl() {
    try {
      var m = String(location.search || "").match(/[?&]invite=([^&]+)/);
      if (m) return decodeURIComponent(m[1]);
      var h = String(location.hash || "").match(/invite=([^&]+)/);
      if (h) return decodeURIComponent(h[1]);
    } catch (e) {}
    return "";
  }

  function handleInviteLink() {
    var code = inviteCodeFromUrl();
    if (!code) return Promise.resolve();
    return Promise.resolve(sb.rpc("join_server_by_code", { invite_code: code })).then(function (res) {
      if (res && res.error) {
        toast("That invite didn't work: " + res.error.message, "error");
        return null;
      }
      var sid = res && res.data ? String(res.data) : "";
      try { history.replaceState(null, "", location.pathname); } catch (e) {}
      return loadServers().then(function () {
        if (sid) openServer(sid);
        toast("You joined the server.");
      });
    }).catch(function () { return null; });
  }

  /* ==================================================================
     21. Group chats, picture banners, owner-only account deletion
         and call diagnostics
     ================================================================== */

  var groups = [], groupMembers = {};

  function iHaveOwnerRole() {
    if (!me) return false;
    if (iAmOwner()) return true;
    return roleOf(me.id) === "owner";
  }

  function groupById(id) {
    for (var i = 0; i < groups.length; i++) if (groups[i].id === id) return groups[i];
    return null;
  }

  function isGroupMember(gid) {
    if (!gid || !me) return false;
    var list = groupMembers[gid];
    return !!list && list.indexOf(me.id) > -1;
  }

  function loadGroups() {
    return Promise.resolve(sb.from("group_chats").select("*").order("created_at", { ascending: true }))
      .then(function (res) {
        if (res && res.error) { groups = []; return groups; }
        groups = Array.isArray(res.data) ? res.data : [];
        if (!groups.length) { groupMembers = {}; return groups; }
        return Promise.resolve(sb.from("group_members").select("group_id, user_id")).then(function (mRes) {
          groupMembers = {};
          ((mRes && !mRes.error && mRes.data) || []).forEach(function (r) {
            if (!r) return;
            if (!groupMembers[r.group_id]) groupMembers[r.group_id] = [];
            groupMembers[r.group_id].push(r.user_id);
          });
          groups = groups.filter(function (g) { return isGroupMember(g.id) || (me && g.owner_id === me.id); });
          return groups;
        });
      })
      .catch(function () { groups = []; return groups; });
  }

  function renderGroupsInto(container) {
    if (!container) return;
    var add = document.createElement("button");
    add.type = "button";
    add.className = "dc-add-row";
    add.textContent = "+ New group chat";
    add.addEventListener("click", openNewGroupModal);
    container.appendChild(add);

    if (!groups.length) {
      var hint = document.createElement("p");
      hint.className = "dc-side-empty";
      hint.textContent = "No group chats yet.";
      container.appendChild(hint);
      return;
    }

    groups.forEach(function (g) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "dc-chan" + (view.kind === "group" && view.groupId === g.id ? " active" : "");
      var icon = document.createElement("span");
      icon.className = "dc-chan-icon dc-chan-group";
      icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="9" cy="9" r="3.2"/><path d="M3.5 19c.9-3 3-4.5 5.5-4.5s4.6 1.5 5.5 4.5"/><circle cx="17" cy="9.5" r="2.4"/><path d="M16.5 14.6c2 .1 3.4 1.4 4 3.9"/></svg>';
      b.setAttribute("data-unread-key", "g:" + g.id);
      var label = document.createElement("span");
      label.className = "dc-chan-name";
      label.textContent = g.name;
      b.appendChild(icon);
      b.appendChild(label);
      b.addEventListener("click", function () { openGroup(g.id); });
      b.addEventListener("contextmenu", function (ev) {
        ev.preventDefault();
        openCtx(ev.clientX, ev.clientY, [
          { label: "Open", run: function () { openGroup(g.id); } },
          { label: "Add people", run: function () { addToGroup(g); } },
          { sep: true },
          { label: "Leave group", danger: true, run: function () { leaveGroup(g); } }
        ]);
      });
      container.appendChild(b);
    });
  }

  function openGroup(gid) {
    view.kind = "group";
    view.groupId = gid;
    view.peerId = null;
    view.serverId = null;
    view.channelId = null;
    if (serverNameBtn) serverNameBtn.textContent = "Direct messages";
    if (catChannels) catChannels.textContent = "Group chats";
    if (app) app.classList.remove("side-open");
    renderRail();
    renderChannels();
    renderPeople();
    updateHead();
    loadFeed();
    if (inputEl) inputEl.focus();
  }

  function loadGroupFeed() {
    if (!view.groupId) { setEmpty("Pick a group chat on the left."); return; }
    msgsEl.textContent = "";
    sb.from("direct_messages").select("*").eq("group_id", view.groupId).order("created_at", { ascending: true })
      .then(function (res) {
        if (res && res.error) { setEmpty("Could not load this group: " + res.error.message); return; }
        var rows = res.data || [];
        var gid = view.groupId;
        /* fetch any unknown senders first, then draw in order (v4 drew them as profiles arrived, out of order) */
        return ensureProfiles(rows.map(function (r) { return r.sender_id; })).then(function () {
          if (view.kind !== "group" || view.groupId !== gid) return;
          msgsEl.textContent = "";
          lastDay = "";
          if (!rows.length) { setEmpty("No messages in this group yet. Say hi."); return; }
          rows.forEach(function (r) { appendMessage(r, true); });
          msgsEl.scrollTop = msgsEl.scrollHeight;
          afterFeed(rows, "direct_messages");
        });
      }).catch(function () { setEmpty("Could not load this group."); });
  }

  function openNewGroupModal() {
    if (!me) return;
    var picked = {};
    var m = modalShell("New group chat");

    var nameF = document.createElement("label");
    nameF.className = "dc-field";
    var cap = document.createElement("span");
    cap.textContent = "Group name";
    var nameIn = document.createElement("input");
    nameIn.type = "text";
    nameIn.placeholder = "The boys";
    nameIn.maxLength = 40;
    nameF.appendChild(cap);
    nameF.appendChild(nameIn);
    m.box.appendChild(nameF);

    var cap2 = document.createElement("p");
    cap2.className = "dc-cat";
    cap2.textContent = "Add people";
    m.box.appendChild(cap2);

    var listWrap = document.createElement("div");
    listWrap.className = "dc-pick-list";
    profiles.forEach(function (p) {
      if (!me || p.id === me.id) return;
      var row = document.createElement("label");
      row.className = "dc-pick-row dc-pick-check";
      var who = document.createElement("span");
      who.textContent = p.display_name || p.username;
      var box = document.createElement("input");
      box.type = "checkbox";
      box.addEventListener("change", function () {
        if (box.checked) picked[p.id] = true;
        else delete picked[p.id];
      });
      row.appendChild(who);
      row.appendChild(box);
      listWrap.appendChild(row);
    });
    m.box.appendChild(listWrap);

    var btns = modalButtons(m.box, "Create");
    btns.cancel.addEventListener("click", m.close);
    btns.ok.addEventListener("click", function () {
      var name = nameIn.value.trim().slice(0, 40) || "Group chat";
      var ids = Object.keys(picked);
      if (!ids.length) { toast("Pick at least one person.", "error"); return; }
      m.close();
      Promise.resolve(sb.from("group_chats").insert({ name: name, owner_id: me.id }).select().single()).then(function (res) {
        if (res && res.error) {
          toast("Could not create the group: " + res.error.message + " — run PART 6 of supabase-schema.sql.", "error");
          return null;
        }
        var g = res.data;
        var rowsToAdd = [{ group_id: g.id, user_id: me.id }].concat(ids.map(function (id) {
          return { group_id: g.id, user_id: id };
        }));
        return Promise.resolve(sb.from("group_members").insert(rowsToAdd)).then(function (ins) {
          if (ins && ins.error) {
            toast("Group made, but adding people failed: " + ins.error.message, "error");
          }
          return loadGroups().then(function () {
            openGroup(g.id);
            toast("Group “" + name + "” created.");
          });
        });
      }).catch(function () { toast("Could not create the group.", "error"); });
    });
  }

  function addToGroup(g) {
    if (!g || !me) return;
    var m = modalShell("Add people to " + g.name);
    var picked = {};
    var already = groupMembers[g.id] || [];
    var listWrap = document.createElement("div");
    listWrap.className = "dc-pick-list";
    profiles.forEach(function (p) {
      if (!me || p.id === me.id || already.indexOf(p.id) > -1) return;
      var row = document.createElement("label");
      row.className = "dc-pick-row dc-pick-check";
      var who = document.createElement("span");
      who.textContent = p.display_name || p.username;
      var box = document.createElement("input");
      box.type = "checkbox";
      box.addEventListener("change", function () {
        if (box.checked) picked[p.id] = true;
        else delete picked[p.id];
      });
      row.appendChild(who);
      row.appendChild(box);
      listWrap.appendChild(row);
    });
    m.box.appendChild(listWrap);
    var btns = modalButtons(m.box, "Add");
    btns.cancel.addEventListener("click", m.close);
    btns.ok.addEventListener("click", function () {
      var ids = Object.keys(picked);
      if (!ids.length) { m.close(); return; }
      m.close();
      Promise.resolve(sb.from("group_members").insert(ids.map(function (id) {
        return { group_id: g.id, user_id: id };
      }))).then(function (res) {
        if (res && res.error) { toast("Could not add: " + res.error.message, "error"); return; }
        loadGroups().then(function () {
          renderChannels();
          updateHead();
          toast("Added to the group.");
        });
      });
    });
  }

  function leaveGroup(g) {
    if (!g || !me) return;
    confirmAsk("Leave group", "Leave “" + g.name + "”?", "Leave").then(function (ok) {
      if (!ok) return;
      Promise.resolve(sb.from("group_members").delete().eq("group_id", g.id).eq("user_id", me.id)).then(function (res) {
        if (res && res.error) { toast("Could not leave: " + res.error.message, "error"); return; }
        if (view.kind === "group" && view.groupId === g.id) openDmHome();
        loadGroups().then(function () {
          renderChannels();
          toast("Left the group.");
        });
      });
    });
  }

  /* ---------- banner picture ---------- */
  function openBannerPicker() {
    if (!me) return;
    var input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.style.display = "none";
    document.body.appendChild(input);
    input.addEventListener("change", function () {
      var file = input.files && input.files[0];
      input.remove();
      if (!file) return;
      if (!/^image\//.test(file.type)) { toast("That is not a picture.", "error"); return; }
      shrinkImage(file, 1200, 0.8, function (dataUrl) {
        if (!dataUrl) { toast("That picture could not be read.", "error"); return; }
        var saveIt = function (url) {
          if (!url) { toast("Could not save the banner.", "error"); return; }
          saveProfile({ banner_url: url }).then(function (ok) {
            if (ok) {
              toast("Banner updated.");
              renderMe();
            } else {
              toast("Banner uploaded, but the banner_url column is missing — run PART 6 of supabase-schema.sql.", "error");
            }
          });
        };
        var blob = dataUrlToBlob(dataUrl);
        if (!blob) { saveIt(dataUrl); return; }
        uploadTo("avatars", me.id + "/banner.jpg", blob, "image/jpeg").then(function (url) {
          saveIt(url || dataUrl);
        });
      });
    });
    input.click();
  }

  /* ---------- owner-only account deletion ---------- */
  function ownerDeleteAccount(target) {
    if (!iHaveOwnerRole()) { toast("Only the owner can delete accounts.", "error"); return; }
    if (!target || !target.id) return;
    confirmAsk("Delete @" + target.username,
      "Delete @" + target.username + "'s account, profile and messages? This cannot be undone.", "Delete account")
      .then(function (ok) {
        if (!ok) return;
        Promise.resolve(sb.rpc("owner_delete_account", { target_id: target.id })).then(function (res) {
          if (res && res.error) { toast("Could not delete: " + res.error.message + " — run PART 6.", "error"); return; }
          toast("@" + target.username + " deleted.");
          loadDirectory();
        }, function () { toast("Could not delete that account.", "error"); });
      });
  }

  /* ---------- call log + mic test ---------- */
  var callLogEl = null;
  function callLog(text) {
    if (!callBox) return;
    if (!callLogEl) {
      callLogEl = document.createElement("div");
      callLogEl.className = "call-log";
      var bar = callBox.querySelector(".call-bar");
      if (bar && bar.parentNode) bar.parentNode.insertBefore(callLogEl, bar);
      else callBox.appendChild(callLogEl);
    }
    var line = document.createElement("div");
    var d = new Date();
    line.textContent = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) + " · " + text;
    callLogEl.appendChild(line);
    while (callLogEl.childNodes.length > 8) callLogEl.removeChild(callLogEl.firstChild);
  }

  function testMic() {
    setCallStatus("Asking for the microphone…");
    getLocalStream(false).then(function (stream) {
      var tracks = stream.getAudioTracks();
      setCallStatus(tracks.length ? "Microphone works" : "No microphone track");
      toast(tracks.length ? "Microphone is working." : "No microphone found.");
    }).catch(function (err) {
      setCallStatus("Microphone blocked");
      toast("Microphone failed: " + ((err && err.message) || "permission denied") +
        " — allow it in the browser and try Safari rather than the in-app browser.", "error");
    });
  }

  if (callBox) {
    var micBtn = document.createElement("button");
    micBtn.type = "button";
    micBtn.className = "mini-btn";
    micBtn.textContent = "Test mic";
    micBtn.addEventListener("click", testMic);
    var bar2 = callBox.querySelector(".call-bar");
    if (bar2) bar2.insertBefore(micBtn, bar2.lastChild ? bar2.lastChild.nextSibling : null);
  }

  window.BunniAuthListeners.push(function (user) {
    if (!user) {
      groups = [];
      groupMembers = {};
      return;
    }
    loadGroups().then(function () {
      renderChannels();
      updateHead();
    });
  });

  /* ---------- channel management helpers ---------- */
  function canManageChannels() {
    if (view.kind !== "server") return false;
    if (view.serverId === "legacy") return iAmOwner() || roleOf(me && me.id) === "owner";
    return isServerStaff(view.serverId);
  }

  function startCall(wantVideo) {
    startCallWith(view.kind === "dm" ? view.peerId : null, wantVideo);
  }

  function deleteChannelRow(ch) {
    var direct = function () {
      return Promise.resolve(sb.from("server_channels").delete().eq("id", ch.id).select()).then(function (res) {
        if (res && !res.error && res.data && res.data.length) return { ok: true };
        return { ok: false, msg: (res && res.error && res.error.message) || "the database removed nothing" };
      }, function (err) {
        return { ok: false, msg: (err && err.message) || "network" };
      });
    };
    // The helper runs with elevated rights, so it succeeds where a policy would
    // quietly swallow the delete. It also clears the channel's messages first.
    return Promise.resolve(sb.rpc("delete_channel", { cid: ch.id })).then(function (r) {
      if (r && !r.error) return { ok: true };
      return direct().then(function (d) {
        if (d && d.ok) return d;
        return { ok: false, msg: (r && r.error && r.error.message) || (d && d.msg) || "refused" };
      });
    }, function () {
      return direct();
    });
  }

  /* ==================================================================
     22. Bunni v1.2: safety notice, moderation (bot commands, bans,
         reports), reactions, every emoji, online dots, unread badges,
         @mentions, search, pins, drafts and call controls
     ================================================================== */

  var onlineSet = {};
  var myStatus = { role: null, bans: [] };
  var reactCache = {};
  var caps2 = { reactions: true, moderation: true, pins: true };
  var unread = lsJson("bunni-unread", {}) || {};

  function svgIcon(d, extra) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' + (extra || "") + ">" + d + "</svg>";
  }
  var ICON = {
    shield: svgIcon('<path d="M12 3l7 3v5.5c0 4.4-3 8-7 9.5-4-1.5-7-5.1-7-9.5V6z"/>'),
    search: svgIcon('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>'),
    pin: svgIcon('<path d="M15 3l6 6-3 1-3.5 3.5L14 18l-4-4-5 5M10 14l-4-4 4.5-.5L13 6z"/>'),
    mic: svgIcon('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>'),
    micOff: svgIcon('<path d="M9 9V6a3 3 0 0 1 5.8-1M15 11v.5a3 3 0 0 1-4.6 2.5M5.5 11a6.5 6.5 0 0 0 10.4 5.2M18.5 11a6.4 6.4 0 0 1-.6 2.7M12 17.5V21M4 4l16 16"/>'),
    cam: svgIcon('<rect x="2.5" y="6" width="13" height="12" rx="3"/><path d="M15.5 10.5l6-3.5v10l-6-3.5z"/>'),
    camOff: svgIcon('<path d="M2.5 8.5V15a3 3 0 0 0 3 3h8M15.5 13.5v-4.5a3 3 0 0 0-3-3H8M15.5 10.5l6-3.5v10l-3.5-2M3 3l18 18"/>'),
    hang: svgIcon('<path d="M3 15.5c5-4.7 13-4.7 18 0l-2.4 2.6-3.6-1.6V13a12 12 0 0 0-6 0v3.5l-3.6 1.6z"/>', ' fill="currentColor" stroke="none"')
  };

  /* ---------- small helpers used above ---------- */
  function tableOf(row) {
    if (!row) return "global_messages";
    if (row.recipient_id != null || row.group_id != null) return "direct_messages";
    return "global_messages";
  }
  function findByUsername(u) {
    u = String(u || "").toLowerCase();
    for (var i = 0; i < profiles.length; i++) if (String(profiles[i].username || "").toLowerCase() === u) return profiles[i];
    return null;
  }
  function mentionsMe(body) {
    if (!me || !body) return false;
    var u = String(me.username || "").toLowerCase().replace(/[^a-z0-9_]/g, "");
    var t = String(body).toLowerCase();
    if (/(^|[^a-z0-9_])@everyone\b/.test(t)) return true;
    return !!u && new RegExp("(^|[^a-z0-9_])@" + u + "\\b").test(t);
  }
  var jumboRe = null;
  try { jumboRe = new RegExp("^(?:\\p{Extended_Pictographic}|\\p{Emoji_Component}|\\u200d|\\ufe0f|\\s)+$", "u"); } catch (e) { jumboRe = null; }
  function isJumboEmoji(text) {
    var t = String(text || "").trim();
    if (!t || !jumboRe || !jumboRe.test(t) || /^[0-9#*\s]+$/.test(t)) return false;
    var count = 0;
    if (window.Intl && Intl.Segmenter) {
      var seg = new Intl.Segmenter();
      var it = seg.segment(t.replace(/\s+/g, ""));
      for (var x = it[Symbol.iterator](), r = x.next(); !r.done; r = x.next()) count++;
    } else count = Array.from(t.replace(/\s+/g, "")).length;
    return count > 0 && count <= 3;
  }
  function statusOf(p) {
    if (!p) return "";
    var t = String(p.status_text || "").trim();
    var e = String(p.status_emoji || "").trim();
    return (e ? e + " " : "") + t;
  }
  function ensureProfiles(ids) {
    var missing = [];
    (ids || []).forEach(function (id) { if (id && !profileMap[id] && missing.indexOf(id) === -1) missing.push(id); });
    if (!missing.length) return Promise.resolve();
    return Promise.resolve(sb.from("profiles").select("*").in("id", missing)).then(function (res) {
      ((res && res.data) || []).forEach(function (p) {
        if (!profileMap[p.id]) profiles.push(p);
        profileMap[p.id] = p;
        if (p.avatar) avatarMap[p.id] = p.avatar;
      });
    }).catch(noop);
  }
  function needsSql(err) {
    var m = String((err && err.message) || err || "");
    return /function .* does not exist|could not find the function|schema cache|relation .* does not exist|PGRST20/i.test(m);
  }
  var SQL_HINT = "This needs the v1.2 database update. The owner runs supabase/bunni_v5_moderation.sql once in Supabase.";

  /* ---------- safety notice (always visible under the message box) ---------- */
  var safetyEl = document.createElement("p");
  safetyEl.className = "dc-safety";
  safetyEl.innerHTML = ICON.shield + "<span class=\"dc-safety-long\">For everyone's safety, Bunni's owner and admins can review messages, including DMs and group chats.</span><span class=\"dc-safety-short\">Owners and admins can review messages for safety.</span>";
  if (formEl && formEl.parentNode) formEl.parentNode.insertBefore(safetyEl, formEl.nextSibling);
  var authSafety = document.createElement("p");
  authSafety.className = "dc-safety dc-safety-auth";
  authSafety.innerHTML = ICON.shield + "<span>Bunni's owner and admins can review chat messages, including DMs, to keep everyone safe.</span>";
  if (authPanel) authPanel.appendChild(authSafety);

  /* ---------- polls (Bunni v1.2 update; needs supabase/bunni_v1.2_polls.sql) ----------
     A poll is a row in bunni_polls plus a chat message "[[poll]]<id>|<question>".
     Votes go through the bunni_poll_vote() function, which also stops double votes. */
  var POLL_SQL_HINT = "Polls need a quick database update: the owner runs supabase/bunni_v1.2_polls.sql once in Supabase → SQL Editor.";
  var pollCache = {}, pollWant = {}, pollTimer = 0, pollOk = true;
  function pollIdOf(raw) { var m = /^\[\[poll\]\]([0-9a-f-]{36})/i.exec(asText(raw)); return m ? m[1].toLowerCase() : null; }
  function pollPreview(raw) { return asText(raw).replace(/^\[\[poll\]\][0-9a-f-]{36}\|?/i, "📊 Poll: "); }
  window.BunniPollPreview = pollPreview;

  function pollCard(raw) {
    var id = pollIdOf(raw);
    var card = document.createElement("div");
    card.className = "dc-poll";
    if (!id) { card.textContent = "📊 Poll"; return card; }
    card.setAttribute("data-poll", id);
    var q = asText(raw).split("|").slice(1).join("|");
    card.innerHTML = '<div class="dc-poll-head"><span class="dc-poll-ico">' + svgIcon('<path d="M5 20V10M12 20V4M19 20v-7"/>') + '</span><b class="dc-poll-q"></b></div><p class="dc-poll-sub">Loading poll…</p>';
    card.querySelector(".dc-poll-q").textContent = q || "Poll";
    if (pollCache[id]) setTimeout(function () { paintPoll(id); }, 0);
    else queuePoll(id);
    return card;
  }
  function queuePoll(id) {
    pollWant[id] = true;
    if (pollTimer) return;
    pollTimer = setTimeout(fetchPolls, 120);
  }
  function fetchPolls() {
    pollTimer = 0;
    var ids = Object.keys(pollWant);
    pollWant = {};
    if (!ids.length || !me) return;
    Promise.resolve(sb.rpc("bunni_poll_results", { ids: ids.slice(0, 100) })).then(function (res) {
      if (res && res.error) {
        if (needsSql(res.error)) pollOk = false;
        ids.forEach(function (id) { paintPollError(id, needsSql(res.error) ? POLL_SQL_HINT : "Couldn't load this poll."); });
        return;
      }
      var got = {};
      ((res && res.data) || []).forEach(function (p) { pollCache[p.id] = p; got[p.id] = true; });
      var who = [];
      ids.forEach(function (id) {
        if (!got[id]) { paintPollError(id, "This poll was deleted or isn't visible to you."); return; }
        (pollCache[id].who || []).forEach(function (l) { (l || []).forEach(function (u) { if (who.indexOf(u) === -1) who.push(u); }); });
      });
      ensureProfiles(who).then(function () {
        var stick = msgsEl && msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 260;
        ids.forEach(function (id) { if (got[id]) paintPoll(id); });
        if (stick) msgsEl.scrollTop = msgsEl.scrollHeight;
      });
    }).catch(noop);
  }
  function pollNodes(id) { return msgsEl ? msgsEl.querySelectorAll('.dc-poll[data-poll="' + id + '"]') : []; }
  function paintPollError(id, text) {
    Array.prototype.forEach.call(pollNodes(id), function (card) {
      var sub = card.querySelector(".dc-poll-sub");
      if (sub) sub.textContent = text;
    });
  }
  function nameOfId(uid) { var p = profileMap[uid]; return p ? (p.display_name || p.username) : (me && uid === me.id ? "You" : "someone"); }
  function paintPoll(id) {
    var p = pollCache[id];
    if (!p) return;
    Array.prototype.forEach.call(pollNodes(id), function (card) {
      var opts = p.options || [], counts = p.counts || [], mine = p.mine || [];
      var total = 0; counts.forEach(function (n) { total += n; });
      var voted = mine.length > 0, showRes = voted || p.closed;
      card.classList.toggle("closed", !!p.closed);
      card.classList.toggle("voted", voted);
      card.querySelector(".dc-poll-q").textContent = p.question;
      var oldF = card.querySelector(".dc-poll-foot"); if (oldF) oldF.remove();
      var sub = card.querySelector(".dc-poll-sub");
      sub.textContent = (p.multi ? "Pick one or more" : "Pick one") + (p.anonymous ? " · Anonymous" : "") +
        (p.closed ? " · Closed" : p.closes_at ? " · Closes " + new Date(p.closes_at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }) : "");
      /* update the answers in place, so the bars slide and the ticks pop instead of the list being rebuilt */
      var list = card.querySelector(".dc-poll-opts");
      if (list && list.children.length !== opts.length) { list.remove(); list = null; }
      if (list) card.classList.add("painted");
      if (!list) {
        list = document.createElement("div");
        list.className = "dc-poll-opts";
        opts.forEach(function (label, i) {
          var b = document.createElement("button");
          b.type = "button";
          b.style.setProperty("--n", i);
          b.innerHTML = '<span class="dc-poll-fill"></span><span class="dc-poll-check"></span><span class="dc-poll-label"></span><span class="dc-poll-n"></span>';
          b.addEventListener("click", function (ev) { ev.stopPropagation(); votePoll(id, i); });
          list.appendChild(b);
        });
        card.appendChild(list);
      }
      var best = Math.max.apply(null, counts.concat([0]));
      opts.forEach(function (label, i) {
        var n = counts[i] || 0, pct = total ? Math.round(n / total * 100) : 0;
        var b = list.children[i];
        b.className = "dc-poll-opt" + (mine.indexOf(i) !== -1 ? " mine" : "") + (showRes && n === best && n > 0 ? " top" : "");
        b.disabled = !!p.closed;
        b.style.setProperty("--pct", (showRes ? pct : 0) + "%");
        b.querySelector(".dc-poll-label").textContent = label;
        var nEl = b.querySelector(".dc-poll-n"), nTxt = showRes ? pct + "%" : "";
        if (nEl.textContent !== nTxt) nEl.textContent = nTxt;
        b.title = showRes && p.who && p.who[i] && p.who[i].length ? p.who[i].map(nameOfId).join(", ") : showRes ? n + (n === 1 ? " vote" : " votes") : "";
      });
      var foot = document.createElement("div");
      foot.className = "dc-poll-foot";
      var cnt = document.createElement("span");
      cnt.textContent = p.voters + (p.voters === 1 ? " person voted" : " people voted") + (!showRes && !p.closed ? " · vote to see results" : "");
      foot.appendChild(cnt);
      if (!p.closed && me && (p.created_by === me.id || rankOf(me.id) >= 1)) {
        var close = document.createElement("button");
        close.type = "button";
        close.className = "dc-poll-close";
        close.textContent = "End poll";
        close.addEventListener("click", function (ev) {
          ev.stopPropagation();
          if (!window.confirm("End this poll? Nobody can vote after that.")) return;
          Promise.resolve(sb.rpc("bunni_poll_close", { pid: id })).then(function (res) {
            if (res && res.error) { toast(needsSql(res.error) ? POLL_SQL_HINT : res.error.message, "error"); return; }
            if (res && res.data) { pollCache[id] = Object.assign({}, pollCache[id], res.data); paintPoll(id); }
          });
        });
        foot.appendChild(close);
      }
      card.appendChild(foot);
    });
  }
  function votePoll(id, idx) {
    if (!me) return;
    if (myChatBan()) { toast(banText(myChatBan()), "error"); return; }
    var p = pollCache[id];
    if (!p || p.closed) return;
    /* show it straight away, then fix it up with the real numbers */
    var mine = (p.mine || []).slice(), counts = (p.counts || []).slice(), had = mine.indexOf(idx) !== -1;
    if (had) { mine.splice(mine.indexOf(idx), 1); counts[idx]--; }
    else {
      if (!p.multi) { mine.forEach(function (j) { counts[j]--; }); mine = []; }
      mine.push(idx); counts[idx]++;
    }
    var before = p;
    pollCache[id] = Object.assign({}, p, { mine: mine, counts: counts, voters: p.voters + ((p.mine || []).length ? 0 : 1) - (mine.length ? 0 : 1) });
    paintPoll(id);
    Promise.resolve(sb.rpc("bunni_poll_vote", { pid: id, idx: idx })).then(function (res) {
      if (res && res.error) {
        pollCache[id] = before; paintPoll(id);
        toast(needsSql(res.error) ? POLL_SQL_HINT : "Vote not counted: " + res.error.message, "error");
        return;
      }
      if (res && res.data) {
        pollCache[id] = res.data;
        var who = []; (res.data.who || []).forEach(function (l) { (l || []).forEach(function (u) { who.push(u); }); });
        ensureProfiles(who).then(function () { paintPoll(id); });
      }
    }).catch(function () { pollCache[id] = before; paintPoll(id); toast("Vote not counted: network.", "error"); });
  }
  /* someone voted or closed a poll: refresh it if it's on screen */
  function pollChanged(row) {
    if (!row || !row.id) return;
    var id = String(row.id).toLowerCase();
    if (pollNodes(id).length) queuePoll(id);
  }

  function openPollMaker() {
    if (!me) return;
    if (myChatBan()) { toast(banText(myChatBan()), "error"); return; }
    var target = currentSendTarget();
    if (!target) { toast("Open a chat first.", "error"); return; }
    if (!pollOk) { toast(POLL_SQL_HINT, "error"); }
    var m = modalShell("Create a poll");
    m.box.classList.add("dc-poll-maker");
    var qf = document.createElement("label");
    qf.className = "dc-field";
    qf.innerHTML = "<span>Question</span>";
    var qi = document.createElement("input");
    qi.type = "text"; qi.maxLength = 300; qi.placeholder = "What should we play tonight?";
    qf.appendChild(qi);
    m.box.appendChild(qf);
    var cap = document.createElement("span");
    cap.className = "dc-poll-maker-cap";
    cap.textContent = "Answers";
    m.box.appendChild(cap);
    var list = document.createElement("div");
    list.className = "dc-poll-maker-opts";
    m.box.appendChild(list);
    function addOpt(val) {
      if (list.children.length >= 10) return;
      var row = document.createElement("div");
      row.className = "dc-poll-maker-row";
      var inp = document.createElement("input");
      inp.type = "text"; inp.maxLength = 100; inp.value = val || "";
      inp.placeholder = "Answer " + (list.children.length + 1);
      inp.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); if (row === list.lastElementChild && inp.value.trim()) { addOpt(); list.lastElementChild.querySelector("input").focus(); } }
      });
      var rm = document.createElement("button");
      rm.type = "button"; rm.className = "dc-icon-btn"; rm.setAttribute("aria-label", "Remove answer"); rm.textContent = "✕";
      rm.addEventListener("click", function () { if (list.children.length > 2) { row.remove(); renum(); } });
      row.appendChild(inp); row.appendChild(rm);
      list.appendChild(row);
      addBtn.hidden = list.children.length >= 10;
    }
    function renum() {
      Array.prototype.forEach.call(list.children, function (r, i) { r.querySelector("input").placeholder = "Answer " + (i + 1); });
      addBtn.hidden = list.children.length >= 10;
    }
    var addBtn = document.createElement("button");
    addBtn.type = "button"; addBtn.className = "dc-btn dc-poll-add"; addBtn.textContent = "+ Add an answer";
    addBtn.addEventListener("click", function () { addOpt(); list.lastElementChild.querySelector("input").focus(); });
    addOpt(); addOpt();
    m.box.appendChild(addBtn);

    var settings = document.createElement("div");
    settings.className = "dc-poll-maker-set";
    /* same grouped rows and switches as Bunni Settings */
    settings.innerHTML =
      '<div class="srow" style="--n:0"><label class="srow-hit"><div class="srow-txt"><b>Multiple answers</b><small>Let people pick more than one</small></div><span class="m3-switch"><input type="checkbox" role="switch" id="pm-multi"><span class="m3-switch-track"><span class="m3-switch-thumb"><svg viewBox="0 0 24 24"><path class="on" d="M5 12.5l4.5 4.5L19 7.5"/><path class="off" d="M7 7l10 10M17 7L7 17"/></svg></span></span></span></label></div>' +
      '<div class="srow" style="--n:1"><label class="srow-hit"><div class="srow-txt"><b>Anonymous</b><small>Hide who voted for what</small></div><span class="m3-switch"><input type="checkbox" role="switch" id="pm-anon"><span class="m3-switch-track"><span class="m3-switch-thumb"><svg viewBox="0 0 24 24"><path class="on" d="M5 12.5l4.5 4.5L19 7.5"/><path class="off" d="M7 7l10 10M17 7L7 17"/></svg></span></span></span></label></div>' +
      '<div class="srow srow-select" style="--n:2"><div class="srow-txt"><b>Ends</b><small>Nobody can vote after that</small></div><select class="select" id="pm-len" aria-label="Ends"><option value="0">When I end it</option><option value="60">In 1 hour</option><option value="1440">In 1 day</option><option value="4320">In 3 days</option><option value="10080">In 1 week</option></select></div>';
    m.box.appendChild(settings);
    var err = document.createElement("p");
    err.className = "dc-modal-text dc-poll-err";
    m.box.appendChild(err);
    var btns = modalButtons(m.box, "Post poll");
    btns.cancel.addEventListener("click", m.close);
    btns.ok.addEventListener("click", function () {
      var question = qi.value.trim();
      var opts = [];
      Array.prototype.forEach.call(list.querySelectorAll("input"), function (i) { var v = i.value.trim(); if (v && opts.indexOf(v) === -1) opts.push(v); });
      if (!question) { err.textContent = "Write a question first."; qi.focus(); return; }
      if (opts.length < 2) { err.textContent = "Add at least two different answers."; return; }
      var mins = +settings.querySelector("#pm-len").value;
      var row = {
        created_by: me.id, question: question, options: opts,
        multi: settings.querySelector("#pm-multi").checked, anonymous: settings.querySelector("#pm-anon").checked,
        closes_at: mins ? new Date(Date.now() + mins * 60000).toISOString() : null
      };
      if (target.kind === "dm") { row.scope = "dm"; row.recipient_id = target.peer; }
      else if (target.kind === "group") { row.scope = "group"; row.group_id = String(target.group); }
      else { row.scope = "channel"; row.server_id = target.channel.server_id ? String(target.channel.server_id) : null; row.channel = target.channel.name || null; }
      btns.ok.disabled = true;
      err.textContent = "";
      Promise.resolve(sb.from("bunni_polls").insert(row).select("id").single()).then(function (res) {
        if (res && res.error) {
          btns.ok.disabled = false;
          if (needsSql(res.error)) { pollOk = false; err.textContent = POLL_SQL_HINT; }
          else err.textContent = "Couldn't make the poll: " + res.error.message;
          return;
        }
        var pid = res.data.id;
        return insertMessage("[[poll]]" + pid + "|" + question.replace(/\s+/g, " ").slice(0, 200)).then(function (r2) {
          if (r2 && r2.error) {
            btns.ok.disabled = false;
            err.textContent = "The poll was made but couldn't be posted: " + r2.error.message;
            sb.from("bunni_polls").delete().eq("id", pid).then(noop, noop);
            return;
          }
          m.close();
          if (r2 && r2.data) appendMessage(r2.data, view.kind !== "dm");
          if (msgsEl) msgsEl.scrollTop = msgsEl.scrollHeight;
        });
      }).catch(function (e) { btns.ok.disabled = false; err.textContent = "Couldn't make the poll: " + ((e && e.message) || "network"); });
    });
    setTimeout(function () { qi.focus(); }, 40);
  }
  var pollBtn = $("dm-poll");
  if (pollBtn) pollBtn.addEventListener("click", openPollMaker);

  /* ---------- after a feed loads: reactions + unread ---------- */
  function afterFeed(rows, table) {
    clearUnread(currentKey());
    var ids = (rows || []).map(function (r) { return r.id; }).filter(function (id) { return id != null; }).map(String);
    if (!ids.length || !caps2.reactions) return;
    Promise.resolve(sb.from("message_reactions").select("*").eq("message_table", table).in("message_id", ids.slice(-150)))
      .then(function (res) {
        if (res && res.error) { if (needsSql(res.error)) caps2.reactions = false; return; }
        ids.forEach(function (id) { delete reactCache[table + ":" + id]; });
        ((res && res.data) || []).forEach(function (r) {
          var k = r.message_table + ":" + r.message_id;
          (reactCache[k] = reactCache[k] || []).push(r);
        });
        Array.prototype.forEach.call(msgsEl.querySelectorAll(".dc-msg[data-msg-id]"), paintReactions);
      }).catch(noop);
  }

  /* ---------- reactions ---------- */
  function paintReactions(wrap) {
    if (!wrap) return;
    var box = wrap.querySelector(".dc-reacts");
    if (!box) return;
    var key = wrap.getAttribute("data-table") + ":" + wrap.getAttribute("data-msg-id");
    var list = reactCache[key] || [];
    box.textContent = "";
    var byEmoji = {}, order = [];
    list.forEach(function (r) {
      if (!byEmoji[r.emoji]) { byEmoji[r.emoji] = []; order.push(r.emoji); }
      byEmoji[r.emoji].push(r);
    });
    order.forEach(function (em) {
      var rs = byEmoji[em];
      var mineR = me && rs.some(function (r) { return r.user_id === me.id; });
      var chip = document.createElement("button");
      chip.type = "button";
      chip.className = "dc-react" + (mineR ? " on" : "");
      chip.title = rs.map(function (r) { var p = profileMap[r.user_id]; return p ? (p.display_name || p.username) : "someone"; }).join(", ");
      var e1 = document.createElement("span");
      e1.className = "dc-react-e";
      e1.textContent = em;
      var n1 = document.createElement("b");
      n1.textContent = String(rs.length);
      chip.appendChild(e1);
      chip.appendChild(n1);
      chip.addEventListener("click", function (ev) { ev.stopPropagation(); toggleReaction(wrap, em); });
      box.appendChild(chip);
    });
    if (order.length) {
      var add = document.createElement("button");
      add.type = "button";
      add.className = "dc-react dc-react-add";
      add.title = "Add reaction";
      add.innerHTML = svgIcon('<path d="M12 6v12M6 12h12"/>');
      add.addEventListener("click", function (ev) { ev.stopPropagation(); openReactionPicker(add, wrap); });
      box.appendChild(add);
    }
    box.hidden = !order.length;
  }

  function toggleReaction(wrap, emoji) {
    if (!me || !wrap) return;
    if (myChatBan()) { toast(banText(myChatBan()), "error"); return; }
    var table = wrap.getAttribute("data-table"), id = wrap.getAttribute("data-msg-id");
    if (!id) return;
    var key = table + ":" + id;
    var list = reactCache[key] = reactCache[key] || [];
    var existing = null;
    list.forEach(function (r) { if (r.user_id === me.id && r.emoji === emoji) existing = r; });
    if (existing) {
      reactCache[key] = list.filter(function (r) { return r !== existing; });
      paintReactions(wrap);
      Promise.resolve(sb.from("message_reactions").delete().eq("message_table", table).eq("message_id", id).eq("user_id", me.id).eq("emoji", emoji))
        .then(function (res) { if (res && res.error) toast(needsSql(res.error) ? SQL_HINT : "Couldn't remove that reaction: " + res.error.message, "error"); });
      return;
    }
    var temp = { id: "tmp" + Date.now(), message_table: table, message_id: id, user_id: me.id, emoji: emoji };
    list.push(temp);
    paintReactions(wrap);
    pushRecentEmoji(emoji);
    Promise.resolve(sb.from("message_reactions").insert({ message_table: table, message_id: id, user_id: me.id, emoji: emoji }).select().single())
      .then(function (res) {
        if (res && res.error) {
          reactCache[key] = (reactCache[key] || []).filter(function (r) { return r !== temp; });
          paintReactions(wrap);
          toast(needsSql(res.error) ? SQL_HINT : "Couldn't react: " + res.error.message, "error");
          return;
        }
        if (res && res.data) { temp.id = res.data.id; }
      });
  }

  var QUICK_REACTS = ["👍", "❤️", "😂", "😮", "😭", "🔥", "🎉", "💀"];
  function openReactionPicker(anchor, wrap) {
    var pop = document.createElement("div");
    pop.className = "dc-quick-react";
    var recent = recentEmoji().slice(0, 3).filter(function (e) { return QUICK_REACTS.indexOf(e) === -1; });
    recent.concat(QUICK_REACTS).slice(0, 9).forEach(function (em) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = em;
      b.addEventListener("click", function (ev) { ev.stopPropagation(); close(); toggleReaction(wrap, em); });
      pop.appendChild(b);
    });
    var more = document.createElement("button");
    more.type = "button";
    more.className = "dc-quick-more";
    more.title = "Every emoji";
    more.innerHTML = svgIcon('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.2a4.5 4.5 0 0 0 7 0"/><circle cx="9.3" cy="10" r=".8" fill="currentColor"/><circle cx="14.7" cy="10" r=".8" fill="currentColor"/>');
    more.addEventListener("click", function (ev) {
      ev.stopPropagation();
      close();
      openEmojiPicker(anchor, function (em) { toggleReaction(wrap, em); }, { keepOpen: false });
    });
    pop.appendChild(more);
    document.body.appendChild(pop);
    var r = anchor.getBoundingClientRect(), pr = pop.getBoundingClientRect();
    pop.style.left = clamp(r.left + r.width / 2 - pr.width / 2, 8, window.innerWidth - pr.width - 8) + "px";
    pop.style.top = (r.top - pr.height - 8 < 8 ? r.bottom + 8 : r.top - pr.height - 8) + "px";
    function close() { if (pop.parentNode) pop.remove(); document.removeEventListener("click", outside, true); }
    function outside(ev) { if (!pop.contains(ev.target)) close(); }
    setTimeout(function () { document.addEventListener("click", outside, true); }, 0);
  }

  /* ---------- every emoji: picker with search, categories, skin tones, recents ---------- */
  var emojiState = { loading: null, pop: null, onPick: null, anchor: null, tone: +lsGet("bunni-emoji-tone", "0") || 0, maxVer: 99 };
  function recentEmoji() { return lsJson("bunni-emoji-recent", []) || []; }
  function pushRecentEmoji(em) {
    var list = recentEmoji().filter(function (x) { return x !== em; });
    list.unshift(em);
    lsSet("bunni-emoji-recent", JSON.stringify(list.slice(0, 32)));
  }
  function loadEmojiData() {
    if (window.BunniEmoji) return Promise.resolve(window.BunniEmoji);
    if (emojiState.loading) return emojiState.loading;
    var src = "js/vendor/emoji-data.js";
    var cur = document.querySelector('script[src$="bunni-chat.js"]');
    if (cur) src = cur.getAttribute("src").replace(/bunni-chat\.js.*$/, "emoji-data.js");
    emojiState.loading = new Promise(function (resolve, reject) {
      var sc = document.createElement("script");
      sc.src = src;
      sc.onload = function () { resolve(window.BunniEmoji || []); };
      sc.onerror = function () { emojiState.loading = null; reject(new Error("emoji list did not load")); };
      document.head.appendChild(sc);
    });
    return emojiState.loading;
  }
  /* newest emoji a device can draw: test one per Emoji version, hide the ones it would show as boxes */
  function detectEmojiSupport(groups) {
    try {
      var c = document.createElement("canvas");
      c.width = c.height = 20;
      var ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) return 99;
      var firstOf = {};
      groups.forEach(function (g) { if (g.name === "Flags") return; g.items.forEach(function (it) { if (!firstOf[it[2]] && !/\u200d/.test(it[0])) firstOf[it[2]] = it[0]; }); });
      var vers = Object.keys(firstOf).map(Number).sort(function (a, b) { return a - b; });
      var colour = function (em) {
        ctx.clearRect(0, 0, 20, 20);
        ctx.font = "16px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
        ctx.textBaseline = "top";
        ctx.fillText(em, 0, 0);
        var d = ctx.getImageData(0, 0, 20, 20).data;
        for (var i = 0; i < d.length; i += 4) {
          if (d[i + 3] > 0 && (Math.abs(d[i] - d[i + 1]) > 18 || Math.abs(d[i + 1] - d[i + 2]) > 18)) return true;
        }
        return false;
      };
      if (!colour("😀")) return 99;          /* no colour font at all: show everything */
      var max = 1;
      vers.forEach(function (v) { if (v <= 11 || colour(firstOf[v])) max = Math.max(max, v); });
      return max;
    } catch (e) { return 99; }
  }
  var GROUP_ICONS = {
    "Recent": svgIcon('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    "Smileys & Emotion": svgIcon('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.2a4.5 4.5 0 0 0 7 0"/><circle cx="9.3" cy="10" r=".8" fill="currentColor"/><circle cx="14.7" cy="10" r=".8" fill="currentColor"/>'),
    "People & Body": svgIcon('<path d="M8 11V5.5a1.5 1.5 0 0 1 3 0V10M11 10V4.5a1.5 1.5 0 0 1 3 0V10M14 10V6a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-7 7h-.5A5.5 5.5 0 0 1 5 17l-1.6-3.2a1.4 1.4 0 0 1 2.3-1.5L8 14"/>'),
    "Animals & Nature": svgIcon('<path d="M5 20c0-8 6-14 15-15-1 9-7 15-15 15zM5 20l7-7"/>'),
    "Food & Drink": svgIcon('<path d="M4 11h16a8 8 0 0 1-16 0zM8 7c0-1.5 1-2 1-3.5M12 7c0-1.5 1-2 1-3.5M16 7c0-1.5 1-2 1-3.5"/>'),
    "Travel & Places": svgIcon('<path d="M3 17h18M5 17l1.5-6h11L19 17M8 11l1-3h6l1 3"/><circle cx="7.5" cy="19" r="1.3"/><circle cx="16.5" cy="19" r="1.3"/>'),
    "Activities": svgIcon('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17M6 6c3 2.5 3 9.5 0 12M18 6c-3 2.5-3 9.5 0 12"/>'),
    "Objects": svgIcon('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>'),
    "Symbols": svgIcon('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
    "Flags": svgIcon('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>')
  };
  var TONES = ["", "🏻", "🏼", "🏽", "🏾", "🏿"];
  var TONE_SWATCH = ["#ffcc22", "#f7dece", "#f3d2a2", "#d5ab88", "#af7e57", "#7c533e"];

  function openEmojiPicker(anchor, onPick, opts) {
    opts = opts || {};
    closeEmojiPicker();
    var pop = document.createElement("div");
    pop.className = "dc-emoji-picker";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", "Emoji");
    pop.innerHTML = '<div class="ep-top"><label class="ep-search">' + ICON.search + '<input type="search" placeholder="Search every emoji" aria-label="Search emoji"></label><button type="button" class="ep-tone" title="Skin tone" aria-label="Skin tone"></button></div>' +
      '<div class="ep-tones" hidden></div><nav class="ep-tabs"></nav><div class="ep-body"><div class="ep-loading"><span class="m3-loader small"></span></div></div><div class="ep-foot"><span class="ep-preview"></span><span class="ep-name">Pick an emoji</span></div>';
    document.body.appendChild(pop);
    emojiState.pop = pop;
    emojiState.onPick = onPick;
    emojiState.anchor = anchor;
    placeEmojiPicker();
    var search = pop.querySelector("input");
    var toneBtn = pop.querySelector(".ep-tone"), tonesEl = pop.querySelector(".ep-tones");
    var body = pop.querySelector(".ep-body"), tabs = pop.querySelector(".ep-tabs");
    var nameEl = pop.querySelector(".ep-name"), prevEl = pop.querySelector(".ep-preview");
    function paintTone() { toneBtn.style.setProperty("--tone", TONE_SWATCH[emojiState.tone]); }
    paintTone();
    TONES.forEach(function (t, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.style.setProperty("--tone", TONE_SWATCH[i]);
      b.title = ["Default", "Light", "Medium-light", "Medium", "Medium-dark", "Dark"][i] + " skin tone";
      b.addEventListener("click", function () {
        emojiState.tone = i;
        lsSet("bunni-emoji-tone", String(i));
        tonesEl.hidden = true;
        paintTone();
        draw();
      });
      tonesEl.appendChild(b);
    });
    toneBtn.addEventListener("click", function () { tonesEl.hidden = !tonesEl.hidden; });

    var data = null;
    function variant(it) { return emojiState.tone && it[3] ? it[3][emojiState.tone - 1] : it[0]; }
    function cell(it, sym) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ep-cell";
      b.textContent = sym;
      b.title = it ? it[1] : "";
      b.setAttribute("data-e", sym);
      if (it) b.setAttribute("data-n", it[1]);
      return b;
    }
    function draw() {
      if (!data) return;
      var q = search.value.trim().toLowerCase();
      body.textContent = "";
      tabs.textContent = "";
      if (q) {
        var words = q.split(/\s+/);
        var hits = [];
        data.forEach(function (g) {
          g.items.forEach(function (it) {
            if (it[2] > emojiState.maxVer) return;
            var n = it[1].toLowerCase();
            if (words.every(function (w) { return n.indexOf(w) > -1; })) hits.push(it);
          });
        });
        var sec = document.createElement("section");
        sec.innerHTML = '<h5>' + hits.length + (hits.length === 1 ? " result" : " results") + "</h5>";
        var grid = document.createElement("div");
        grid.className = "ep-grid";
        hits.slice(0, 400).forEach(function (it) { grid.appendChild(cell(it, variant(it))); });
        sec.appendChild(grid);
        body.appendChild(sec);
        if (!hits.length) sec.insertAdjacentHTML("beforeend", '<p class="ep-none">No emoji called “' + search.value.replace(/[<>&"]/g, "") + "”.</p>");
        return;
      }
      var groups = [{ name: "Recent", items: recentEmoji().map(function (e) { return [e, "recent", 0]; }) }].concat(data);
      groups.forEach(function (g, gi) {
        if (!g.items.length) return;
        var t = document.createElement("button");
        t.type = "button";
        t.className = "ep-tab";
        t.title = g.name;
        t.innerHTML = GROUP_ICONS[g.name] || "";
        t.addEventListener("click", function () {
          var target = body.querySelector('[data-g="' + gi + '"]');
          if (target) body.scrollTop = target.offsetTop - body.offsetTop;
        });
        tabs.appendChild(t);
        var sec = document.createElement("section");
        sec.setAttribute("data-g", String(gi));
        var h = document.createElement("h5");
        h.textContent = g.name === "Recent" ? "Recently used" : g.name;
        sec.appendChild(h);
        var grid = document.createElement("div");
        grid.className = "ep-grid";
        var frag = document.createDocumentFragment();
        g.items.forEach(function (it) {
          if (it[2] > emojiState.maxVer) return;
          frag.appendChild(cell(g.name === "Recent" ? null : it, g.name === "Recent" ? it[0] : variant(it)));
        });
        grid.appendChild(frag);
        sec.appendChild(grid);
        body.appendChild(sec);
      });
      syncTab();
    }
    function syncTab() {
      var secs = body.querySelectorAll("section[data-g]"), on = 0;
      for (var i = 0; i < secs.length; i++) if (secs[i].offsetTop - body.offsetTop <= body.scrollTop + 8) on = i;
      Array.prototype.forEach.call(tabs.children, function (t, i) { t.classList.toggle("on", i === on); });
    }
    body.addEventListener("scroll", syncTab, { passive: true });
    body.addEventListener("click", function (ev) {
      var b = ev.target.closest(".ep-cell");
      if (!b) return;
      var em = b.getAttribute("data-e");
      pushRecentEmoji(em);
      if (emojiState.onPick) emojiState.onPick(em);
      if (!opts.keepOpen || ev.shiftKey === false && opts.keepOpen === "shift") closeEmojiPicker();
    });
    body.addEventListener("mouseover", function (ev) {
      var b = ev.target.closest(".ep-cell");
      if (!b) return;
      prevEl.textContent = b.getAttribute("data-e");
      nameEl.textContent = b.getAttribute("data-n") || "recent";
    });
    search.addEventListener("input", draw);
    search.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") {
        ev.preventDefault();
        var first = body.querySelector(".ep-cell");
        if (first) first.click();
      }
      if (ev.key === "Escape") closeEmojiPicker();
    });
    loadEmojiData().then(function (d) {
      data = d;
      if (emojiState.maxVer === 99 && !emojiState.tested) { emojiState.tested = true; emojiState.maxVer = detectEmojiSupport(d); }
      draw();
      if (window.matchMedia("(pointer: fine)").matches) search.focus();
    }).catch(function () {
      body.innerHTML = '<p class="ep-none">The emoji list didn\'t load. Check your connection.</p>';
    });
    setTimeout(function () { document.addEventListener("click", emojiOutside, true); }, 0);
  }
  function placeEmojiPicker() {
    var pop = emojiState.pop, a = emojiState.anchor;
    if (!pop || !a) return;
    var r = a.getBoundingClientRect(), pw = Math.min(360, window.innerWidth - 16), ph = Math.min(420, window.innerHeight - 24);
    pop.style.width = pw + "px";
    pop.style.height = ph + "px";
    var left = clamp(r.left, 8, window.innerWidth - pw - 8);
    var top = r.top - ph - 10;
    if (top < 8) top = clamp(r.bottom + 10, 8, window.innerHeight - ph - 8);
    pop.style.left = left + "px";
    pop.style.top = top + "px";
  }
  function emojiOutside(ev) {
    var pop = emojiState.pop;
    if (!pop) return;
    if (pop.contains(ev.target) || (emojiState.anchor && emojiState.anchor.contains(ev.target))) return;
    closeEmojiPicker();
  }
  function closeEmojiPicker() {
    if (emojiState.pop && emojiState.pop.parentNode) emojiState.pop.remove();
    emojiState.pop = null;
    document.removeEventListener("click", emojiOutside, true);
  }
  window.addEventListener("resize", placeEmojiPicker);
  function insertAtCursor(text) {
    if (!inputEl || inputEl.disabled) return;
    var a = inputEl.selectionStart == null ? inputEl.value.length : inputEl.selectionStart;
    var b = inputEl.selectionEnd == null ? a : inputEl.selectionEnd;
    inputEl.value = inputEl.value.slice(0, a) + text + inputEl.value.slice(b);
    var pos = a + text.length;
    try { inputEl.setSelectionRange(pos, pos); } catch (e) {}
    inputEl.dispatchEvent(new Event("input"));
  }
  if (emojiBtn) {
    emojiBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (emojiState.pop) { closeEmojiPicker(); return; }
      openEmojiPicker(emojiBtn, function (em) { insertAtCursor(em); if (inputEl) inputEl.focus(); }, { keepOpen: true });
    });
  }
  if (emojiPop) emojiPop.hidden = true;

  /* ---------- reports ---------- */
  function reportMessage(row) {
    if (!me || !row) return;
    var m = modalShell("Report message");
    var p = document.createElement("p");
    p.className = "dc-modal-text";
    p.textContent = "The owner and admins will see this message and your reason. The person won't be told who reported them.";
    m.box.appendChild(p);
    var quote = document.createElement("blockquote");
    quote.className = "dc-quote";
    quote.textContent = pollPreview(row.body).replace(/^\[\[(bot|img|file)\]\]/, "").slice(0, 300);
    m.box.appendChild(quote);
    var reasons = ["Spam", "Harassment or bullying", "Hate or slurs", "Something unsafe or inappropriate", "Other"];
    var picked = reasons[0];
    var chips = document.createElement("div");
    chips.className = "dc-chip-row";
    reasons.forEach(function (r) {
      var c = document.createElement("button");
      c.type = "button";
      c.className = "dc-chip" + (r === picked ? " on" : "");
      c.textContent = r;
      c.addEventListener("click", function () {
        picked = r;
        Array.prototype.forEach.call(chips.children, function (x) { x.classList.toggle("on", x === c); });
      });
      chips.appendChild(c);
    });
    m.box.appendChild(chips);
    var f = document.createElement("label");
    f.className = "dc-field";
    f.innerHTML = "<span>Anything else? (optional)</span>";
    var extra = document.createElement("input");
    extra.type = "text";
    extra.maxLength = 300;
    f.appendChild(extra);
    m.box.appendChild(f);
    var btns = modalButtons(m.box, "Send report", "dc-btn-danger");
    btns.cancel.addEventListener("click", m.close);
    btns.ok.addEventListener("click", function () {
      m.close();
      Promise.resolve(sb.from("reports").insert({
        reporter_id: me.id,
        target_id: row.sender_id || null,
        message_table: tableOf(row),
        message_id: row.id != null ? String(row.id) : null,
        body_snapshot: asText(row.body).slice(0, 2000),
        reason: picked + (extra.value.trim() ? ": " + extra.value.trim() : "")
      })).then(function (res) {
        if (res && res.error) { toast(needsSql(res.error) ? SQL_HINT : "Report not sent: " + res.error.message, "error"); return; }
        toast("Thanks. The report was sent to the owner and admins.");
      });
    });
  }

  /* ---------- pins ---------- */
  function pinMessage(row, on) {
    Promise.resolve(sb.rpc("bunni_pin", { tbl: tableOf(row), msg_id: String(row.id), pin: !!on })).then(function (res) {
      if (res && res.error) { toast(needsSql(res.error) ? SQL_HINT : res.error.message, "error"); return; }
      row.pinned = !!on;
      var el = msgsEl.querySelector('[data-msg-id="' + String(row.id).replace(/"/g, "") + '"]');
      if (el) {
        el.classList.toggle("dc-pinned", !!on);
        var flag = el.querySelector(".dc-msg-flag");
        if (on && !flag) {
          flag = document.createElement("span");
          flag.className = "dc-msg-flag";
          flag.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15 3l6 6-3 1-3.5 3.5L14 18l-4-4-5 5-1-1 5-5-4-4 4.5-.5L13 6z"/></svg>';
          var hd = el.querySelector(".dc-msg-head");
          if (hd) hd.appendChild(flag);
        } else if (!on && flag) flag.remove();
      }
      toast(on ? "Pinned." : "Unpinned.");
    });
  }
  function scopeQuery(q) {
    if (view.kind === "dm") {
      if (!view.peerId) return null;
      return q.or("and(sender_id.eq." + me.id + ",recipient_id.eq." + view.peerId + "),and(sender_id.eq." + view.peerId + ",recipient_id.eq." + me.id + ")");
    }
    if (view.kind === "group") return view.groupId ? q.eq("group_id", view.groupId) : null;
    var ch = currentChannel();
    if (!ch) return null;
    if (caps.channelIds && !ch.legacy) return q.eq("server_id", ch.server_id).eq("channel_id", ch.id);
    return q.eq("channel", ch.name);
  }
  function currentTable() { return view.kind === "server" ? "global_messages" : "direct_messages"; }

  /* ---------- header tools: search + pinned ---------- */
  var searchBtn = document.createElement("button");
  searchBtn.type = "button";
  searchBtn.className = "dc-icon-btn";
  searchBtn.title = "Search this chat";
  searchBtn.setAttribute("aria-label", "Search this chat");
  searchBtn.innerHTML = ICON.search;
  var pinsBtn = document.createElement("button");
  pinsBtn.type = "button";
  pinsBtn.className = "dc-icon-btn";
  pinsBtn.title = "Pinned messages";
  pinsBtn.setAttribute("aria-label", "Pinned messages");
  pinsBtn.innerHTML = ICON.pin;
  if (headActions) {
    headActions.insertBefore(pinsBtn, headActions.firstChild);
    headActions.insertBefore(searchBtn, headActions.firstChild);
  }

  var searchBar = document.createElement("div");
  searchBar.className = "dc-searchbar";
  searchBar.hidden = true;
  searchBar.innerHTML = ICON.search + '<input type="search" placeholder="Search messages in this chat" aria-label="Search messages"><span class="dc-search-n"></span><button type="button" class="dc-icon-btn" aria-label="Close search">' + svgIcon('<path d="M6 6l12 12M18 6L6 18"/>') + "</button>";
  if (msgsEl && msgsEl.parentNode) msgsEl.parentNode.insertBefore(searchBar, msgsEl);
  var searchIn = searchBar.querySelector("input"), searchN = searchBar.querySelector(".dc-search-n");
  var searchHits = [], searchAt = -1;
  function runSearch() {
    var q = searchIn.value.trim().toLowerCase();
    Array.prototype.forEach.call(msgsEl.querySelectorAll(".dc-msg"), function (el) {
      el.classList.remove("dc-hit", "dc-hit-now", "dc-miss");
    });
    searchHits = [];
    searchAt = -1;
    if (!q) { searchN.textContent = ""; msgsEl.classList.remove("searching"); return; }
    msgsEl.classList.add("searching");
    Array.prototype.forEach.call(msgsEl.querySelectorAll(".dc-msg"), function (el) {
      var hay = (el.getAttribute("data-body") || "").toLowerCase() + " " + ((el.querySelector(".dc-msg-name") || {}).textContent || "").toLowerCase();
      if (hay.indexOf(q) > -1) { el.classList.add("dc-hit"); searchHits.push(el); }
      else el.classList.add("dc-miss");
    });
    searchN.textContent = searchHits.length ? searchHits.length + (searchHits.length === 1 ? " match" : " matches") : "No matches";
    if (searchHits.length) stepSearch();
  }
  function stepSearch() {
    if (!searchHits.length) return;
    searchAt = (searchAt + 1) % searchHits.length;
    searchHits.forEach(function (el, i) { el.classList.toggle("dc-hit-now", i === searchAt); });
    var el = searchHits[searchHits.length - 1 - searchAt];
    searchHits.forEach(function (x) { x.classList.remove("dc-hit-now"); });
    el.classList.add("dc-hit-now");
    el.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  searchIn.addEventListener("input", runSearch);
  searchIn.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); stepSearch(); }
    if (e.key === "Escape") closeSearch();
  });
  function closeSearch() {
    searchBar.hidden = true;
    searchIn.value = "";
    runSearch();
  }
  searchBar.querySelector("button").addEventListener("click", closeSearch);
  searchBtn.addEventListener("click", function () {
    if (!searchBar.hidden) { closeSearch(); return; }
    searchBar.hidden = false;
    searchIn.focus();
  });

  function openPins() {
    var q = scopeQuery(sb.from(currentTable()).select("*").eq("pinned", true));
    var m = modalShell("Pinned messages");
    m.box.classList.add("dc-pins-modal");
    var list = document.createElement("div");
    list.className = "dc-pins";
    list.innerHTML = '<p class="dc-modal-text">Loading…</p>';
    m.box.appendChild(list);
    var row = document.createElement("div");
    row.className = "dc-modal-row";
    var closeB = document.createElement("button");
    closeB.type = "button";
    closeB.className = "dc-btn";
    closeB.textContent = "Close";
    closeB.addEventListener("click", m.close);
    row.appendChild(closeB);
    m.box.appendChild(row);
    if (!q) { list.innerHTML = '<p class="dc-modal-text">Open a chat first.</p>'; return; }
    Promise.resolve(q.order("pinned_at", { ascending: false }).limit(50)).then(function (res) {
      if (res && res.error) { list.innerHTML = '<p class="dc-modal-text"></p>'; list.firstChild.textContent = needsSql(res.error) || /pinned/.test(res.error.message) ? SQL_HINT : res.error.message; return; }
      var rows = (res && res.data) || [];
      list.textContent = "";
      if (!rows.length) { list.innerHTML = '<p class="dc-modal-text">Nothing pinned yet. Use a message\'s ⋯ menu → Pin message.</p>'; return; }
      rows.forEach(function (r) {
        var it = document.createElement("button");
        it.type = "button";
        it.className = "dc-pin-item";
        var p = profileMap[r.sender_id];
        var b = document.createElement("b");
        b.textContent = p ? (p.display_name || p.username) : "Someone";
        var t = document.createElement("span");
        t.textContent = pollPreview(r.body).replace(/^\[\[img\]\].*/, "📷 Picture").replace(/^\[\[file\]\]([^|]*).*/, "📎 $1").replace(/^\[\[bot\]\]/, "");
        var tm = document.createElement("time");
        tm.textContent = dayStamp(r.created_at) + " " + clockOf(r.created_at);
        it.appendChild(b); it.appendChild(tm); it.appendChild(t);
        it.addEventListener("click", function () {
          m.close();
          var el = msgsEl.querySelector('[data-msg-id="' + String(r.id).replace(/"/g, "") + '"]');
          if (el) { el.scrollIntoView({ block: "center", behavior: "smooth" }); el.classList.add("dc-flash"); setTimeout(function () { el.classList.remove("dc-flash"); }, 1600); }
        });
        list.appendChild(it);
      });
    });
  }
  pinsBtn.addEventListener("click", openPins);

  /* ---------- @mention and !command suggestions ---------- */
  var mentionBox = document.createElement("div");
  mentionBox.className = "dc-suggest";
  mentionBox.hidden = true;
  if (formEl && formEl.parentNode) formEl.parentNode.insertBefore(mentionBox, formEl);
  var suggestItems = [], suggestAt = 0, suggestRange = null;
  function mentionPickOpen() { return !mentionBox.hidden && suggestItems.length > 0; }
  function commandList() {
    var r = me ? rankOf(me.id) : 0;
    var srvStaff = view.kind === "server" && isServerStaff(view.serverId);
    var list = [
      ["!help", "Every command you can use"], ["!roll", "Roll a dice: !roll 20"], ["!coinflip", "Heads or tails"],
      ["!8ball", "Ask a question"], ["!joke", "A bad joke"], ["!ping", "Is the bot awake?"], ["!say", "Make the bot say something"]
    ];
    if (r >= 1 || srvStaff) list = list.concat([
      ["!kick", "!kick @user [reason] · remove from this server"], ["!serverban", "!serverban @user [reason] · kick and keep out"],
      ["!serverunban", "!serverunban @user"]
    ]);
    if (r >= 1) list = list.concat([
      ["!mute", "!mute @user [10m|2h|3d] [reason] · ban from chat for a while"], ["!unmute", "!unmute @user"],
      ["!warn", "!warn @user reason"], ["!purge", "!purge 10 · delete the last messages here"], ["!whois", "!whois @user"], ["!bans", "Active bans"]
    ]);
    if (r >= 2) list = list.concat([
      ["!chatban", "!chatban @user [time|perm] [reason] · ban from all chat"], ["!chatunban", "!chatunban @user"],
      ["!ban", "!ban @user [time|perm] [reason] · ban from Bunni"], ["!unban", "!unban @user"], ["!role", "!role @user mod|member" + (r >= 3 ? "|admin" : "")]
    ]);
    return list;
  }
  function updateSuggest() {
    if (!inputEl || !me) return;
    var v = inputEl.value, pos = inputEl.selectionStart || 0;
    var before = v.slice(0, pos);
    var m = /(^|\s)@([A-Za-z0-9_]{0,20})$/.exec(before);
    var c = /^!([a-z0-9]{0,12})$/i.exec(before);
    suggestItems = [];
    if (m) {
      var q = m[2].toLowerCase();
      var pool = profiles.filter(function (p) { return p.id !== me.id; });
      if (view.kind === "group") pool = pool.filter(function (p) { return (groupMembers[view.groupId] || []).indexOf(p.id) > -1; });
      pool.forEach(function (p) {
        var u = String(p.username || "").toLowerCase(), d = String(p.display_name || "").toLowerCase();
        if (!q || u.indexOf(q) === 0 || d.indexOf(q) === 0 || u.indexOf(q) > -1) suggestItems.push({ kind: "user", p: p, insert: "@" + p.username + " " });
      });
      if ((view.kind === "server") && iAmStaff() && "everyone".indexOf(q) === 0) suggestItems.unshift({ kind: "everyone", insert: "@everyone " });
      suggestItems = suggestItems.slice(0, 7);
      suggestRange = [pos - m[2].length - 1, pos];
    } else if (c) {
      var cq = "!" + c[1].toLowerCase();
      commandList().forEach(function (cmd) { if (cmd[0].indexOf(cq) === 0) suggestItems.push({ kind: "cmd", cmd: cmd, insert: cmd[0] + " " }); });
      suggestItems = suggestItems.slice(0, 24);
      suggestRange = [0, pos];
    }
    suggestAt = 0;
    paintSuggest();
  }
  function paintSuggest() {
    mentionBox.textContent = "";
    if (!suggestItems.length) { mentionBox.hidden = true; return; }
    suggestItems.forEach(function (it, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "dc-suggest-item" + (i === suggestAt ? " on" : "");
      if (it.kind === "user") {
        b.appendChild(avatarNode(it.p.id, it.p.display_name || it.p.username));
        var n = document.createElement("b");
        n.textContent = it.p.display_name || it.p.username;
        var u = document.createElement("i");
        u.textContent = "@" + it.p.username;
        b.appendChild(n); b.appendChild(u);
        var tg = roleTag(it.p.id, view.kind === "server" ? view.serverId : null);
        if (tg) b.appendChild(tg);
      } else if (it.kind === "everyone") {
        b.innerHTML = '<span class="dc-suggest-ic">@</span><b>@everyone</b><i>Notify everyone in this channel</i>';
      } else {
        b.innerHTML = '<span class="dc-suggest-ic">!</span>';
        var cb = document.createElement("b"); cb.textContent = it.cmd[0];
        var ci = document.createElement("i"); ci.textContent = it.cmd[1];
        b.appendChild(cb); b.appendChild(ci);
      }
      b.addEventListener("mousedown", function (ev) { ev.preventDefault(); pickSuggest(i); });
      mentionBox.appendChild(b);
    });
    mentionBox.hidden = false;
  }
  function pickSuggest(i) {
    var it = suggestItems[i];
    if (!it || !suggestRange) return;
    var v = inputEl.value;
    inputEl.value = v.slice(0, suggestRange[0]) + it.insert + v.slice(suggestRange[1]);
    var pos = suggestRange[0] + it.insert.length;
    try { inputEl.setSelectionRange(pos, pos); } catch (e) {}
    suggestItems = [];
    paintSuggest();
    inputEl.focus();
  }
  if (inputEl) {
    inputEl.addEventListener("input", updateSuggest);
    inputEl.addEventListener("click", updateSuggest);
    var blurTimer = null;
    inputEl.addEventListener("blur", function () { blurTimer = setTimeout(function () { suggestItems = []; paintSuggest(); }, 120); });
    inputEl.addEventListener("focus", function () { clearTimeout(blurTimer); });
    inputEl.addEventListener("keydown", function (e) {
      if (!mentionPickOpen()) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopImmediatePropagation();
        suggestAt = (suggestAt + (e.key === "ArrowDown" ? 1 : suggestItems.length - 1)) % suggestItems.length;
        paintSuggest();
      } else if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        e.stopImmediatePropagation();
        pickSuggest(suggestAt);
      } else if (e.key === "Escape") {
        suggestItems = [];
        paintSuggest();
      }
    }, true);
    /* the composer grows with what you type (up to 6 lines) */
    inputEl.addEventListener("input", function () {
      inputEl.style.height = "auto";
      inputEl.style.height = Math.min(inputEl.scrollHeight, 150) + "px";
    });
  }

  /* ---------- drafts: what you were typing stays with each chat ---------- */
  var drafts = lsJson("bunni-drafts", {}) || {};
  var draftKey = null;
  function currentKey() {
    if (view.kind === "dm") return view.peerId ? "dm:" + view.peerId : null;
    if (view.kind === "group") return view.groupId ? "g:" + view.groupId : null;
    var ch = view.kind === "server" ? currentChannel() : null;
    return ch ? "c:" + ch.id : null;
  }
  function swapDraft() {
    var k = currentKey();
    if (k === draftKey || !inputEl) return;
    if (draftKey) {
      if (inputEl.value.trim()) drafts[draftKey] = inputEl.value;
      else delete drafts[draftKey];
      lsSet("bunni-drafts", JSON.stringify(drafts));
    }
    draftKey = k;
    inputEl.value = (k && drafts[k]) || "";
    inputEl.style.height = "auto";
    if (!searchBar.hidden) closeSearch();
  }
  if (inputEl) inputEl.addEventListener("input", function () {
    if (!draftKey) return;
    if (inputEl.value.trim()) drafts[draftKey] = inputEl.value; else delete drafts[draftKey];
    clearTimeout(swapDraft._t);
    swapDraft._t = setTimeout(function () { lsSet("bunni-drafts", JSON.stringify(drafts)); }, 400);
  });
  if (formEl) formEl.addEventListener("submit", function () { if (draftKey) { delete drafts[draftKey]; lsSet("bunni-drafts", JSON.stringify(drafts)); } });

  /* ---------- unread badges ---------- */
  function bumpUnread(key, serverId) {
    if (!key) return;
    unread[key] = (unread[key] || 0) + 1;
    if (serverId) unread["s:" + serverId] = (unread["s:" + serverId] || 0) + 1;
    if (key.indexOf("dm:") === 0 || key.indexOf("g:") === 0) unread.home = (unread.home || 0) + 1;
    lsSet("bunni-unread", JSON.stringify(unread));
    paintUnread();
  }
  function clearUnread(key) {
    if (!key || !unread[key]) return;
    var n = unread[key];
    delete unread[key];
    if (key.indexOf("c:") === 0) {
      var sid = view.serverId;
      if (sid && unread["s:" + sid]) { unread["s:" + sid] = Math.max(0, unread["s:" + sid] - n); if (!unread["s:" + sid]) delete unread["s:" + sid]; }
    } else if (unread.home) { unread.home = Math.max(0, unread.home - n); if (!unread.home) delete unread.home; }
    lsSet("bunni-unread", JSON.stringify(unread));
    paintUnread();
  }
  function paintUnread() {
    var host = document.getElementById("dc-app");
    if (!host) return;
    Array.prototype.forEach.call(host.querySelectorAll("[data-unread-key]"), function (el) {
      var n = unread[el.getAttribute("data-unread-key")] || 0;
      var badge = el.querySelector(":scope > .dc-unread");
      if (!n) { if (badge) badge.remove(); el.classList.remove("has-unread"); return; }
      if (!badge) { badge = document.createElement("span"); badge.className = "dc-unread"; el.appendChild(badge); }
      badge.textContent = n > 99 ? "99+" : String(n);
      el.classList.add("has-unread");
    });
  }

  /* a second realtime listener for badges, mentions and reactions */
  var rt2 = null, rt2User = null;
  function subscribeExtras() {
    if (!me || (rt2 && rt2User === me.id)) return;
    if (rt2) { try { sb.removeChannel(rt2); } catch (e) {} }
    rt2User = me.id;
    rt2 = sb.channel("bunni-extras-" + me.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "global_messages" }, function (payload) {
        var row = payload && payload.new;
        if (!row || !me || row.sender_id === me.id || isEitherBlocked(row.sender_id)) return;
        var key = row.channel_id ? "c:" + row.channel_id : null;
        var known = row.server_id && myServerRoles[row.server_id];
        var here = view.kind === "server" && currentKey() === key && !document.hidden && isChatVisible();
        if (known && key && !here) bumpUnread(key, row.server_id);
        if (known && mentionsMe(row.body) && !here) {
          ensureProfile(row.sender_id, function () {
            var p = profileMap[row.sender_id];
            pushNotice("@ " + (p ? (p.display_name || p.username) : "Someone") + " mentioned you", pollPreview(row.body).slice(0, 110), { force: true });
          });
        }
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "direct_messages" }, function (payload) {
        var row = payload && payload.new;
        if (!row || !me || row.sender_id === me.id || isEitherBlocked(row.sender_id)) return;
        var key = row.group_id ? "g:" + row.group_id : (row.recipient_id === me.id ? "dm:" + row.sender_id : null);
        if (!key || (row.group_id && !isGroupMember(row.group_id))) return;
        if (currentKey() === key && !document.hidden && isChatVisible()) return;
        bumpUnread(key, null);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "message_reactions" }, function (payload) {
        var row = payload && (payload.new && payload.new.id ? payload.new : null);
        var old = payload && payload.old;
        if (row && row.message_table) {
          var k = row.message_table + ":" + row.message_id;
          var list = reactCache[k] = reactCache[k] || [];
          if (list.some(function (r) { return r.id === row.id || (r.user_id === row.user_id && r.emoji === row.emoji); })) return;
          list.push(row);
          var el = msgsEl.querySelector('.dc-msg[data-table="' + row.message_table + '"][data-msg-id="' + String(row.message_id).replace(/"/g, "") + '"]');
          if (el) { ensureProfile(row.user_id, function () { paintReactions(el); }); }
        } else if (old && old.id != null) {
          Object.keys(reactCache).forEach(function (k) {
            var before = reactCache[k].length;
            reactCache[k] = reactCache[k].filter(function (r) { return r.id !== old.id; });
            if (reactCache[k].length !== before) {
              var parts = k.split(":");
              var el2 = msgsEl.querySelector('.dc-msg[data-table="' + parts[0] + '"][data-msg-id="' + parts.slice(1).join(":") + '"]');
              if (el2) paintReactions(el2);
            }
          });
        }
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "bunni_polls" }, function (payload) {
        pollChanged(payload && payload.new);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "bans" }, function (payload) {
        var row = (payload && (payload.new || payload.old)) || {};
        if (!row.user_id || row.user_id === me.id) checkMyStatus();
      });
    try { rt2.subscribe(); } catch (e) {}
  }
  function isChatVisible() {
    var sec = document.getElementById("dm");
    return !!(sec && sec.offsetParent !== null);
  }

  /* ---------- online dots (realtime presence, nothing stored) ---------- */
  var presence = null;
  function startPresence() {
    if (!me || presence) return;
    presence = sb.channel("bunni-online", { config: { presence: { key: me.id } } });
    presence.on("presence", { event: "sync" }, function () {
      var state = {};
      try { state = presence.presenceState() || {}; } catch (e) {}
      onlineSet = {};
      Object.keys(state).forEach(function (k) {
        var metas = state[k] || [];
        if (metas.some(function (m) { return m && m.visible !== false; })) onlineSet[k] = true;
      });
      paintOnline();
    });
    try {
      presence.subscribe(function (status) {
        if (status === "SUBSCRIBED") trackPresence();
      });
    } catch (e) {}
  }
  function trackPresence() {
    if (!presence || !me) return;
    var visible = me.show_online !== false && !(window.BunniPrefs && window.BunniPrefs.get("chatShowOnline") === false);
    try {
      if (visible) presence.track({ visible: true, at: Date.now() });
      else presence.untrack();
    } catch (e) {}
  }
  function paintOnline() {
    Array.prototype.forEach.call(document.querySelectorAll("#dc-app [data-uid], .dc-modal [data-uid]"), function (el) {
      if (onlineSet[el.getAttribute("data-uid")]) el.setAttribute("data-online", "1");
      else el.removeAttribute("data-online");
    });
    var c = document.querySelector(".dc-online-count");
    if (c && typeof renderMembers === "function") renderMembers();
  }
  document.addEventListener("bunni-profile-saved", function () { trackPresence(); });

  /* ---------- bans: what applies to me ---------- */
  function checkMyStatus() {
    if (!me) return Promise.resolve();
    return Promise.resolve(sb.rpc("bunni_my_status")).then(function (res) {
      if (res && res.error) { if (needsSql(res.error)) caps2.moderation = false; return; }
      caps2.moderation = true;
      var d = (res && res.data) || {};
      myStatus = { role: d.role || null, bans: Array.isArray(d.bans) ? d.bans : [] };
      if (myStatus.role && me) {
        me.role = myStatus.role;
        profileMap[me.id] = me;
      }
      window.BunniStaffRank = rankOf(me.id);
      document.dispatchEvent(new CustomEvent("bunni-staff", { detail: { rank: rankOf(me.id) } }));
      applyBans();
      renderRail();
    }).catch(noop);
  }
  function activeBan(kind) {
    var now = Date.now();
    var hit = null;
    (myStatus.bans || []).forEach(function (b) {
      if (b.kind !== kind) return;
      if (b.expires_at && Date.parse(b.expires_at) <= now) return;
      if (!hit) hit = b;
    });
    return hit;
  }
  function myChatBan() { return activeBan("site") || activeBan("chat"); }
  function banText(b) {
    if (!b) return "";
    var what = b.kind === "site" ? "You're banned from Bunni" : "You're muted in chat";
    var until = b.expires_at ? " until " + new Date(b.expires_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : (b.kind === "site" ? " permanently" : "");
    return what + until + "." + (b.reason ? " Reason: " + b.reason : "");
  }
  var banNote = null;
  function applyBans() {
    /* the full-screen ban notice lives in js/admin.js so it shows even when Chat isn't open */
    if (window.BunniAdmin && window.BunniAdmin.applyStatus) window.BunniAdmin.applyStatus(myStatus);
    var chat = myChatBan();
    if (!banNote) {
      banNote = document.createElement("p");
      banNote.className = "dc-ban-note";
      if (formEl && formEl.parentNode) formEl.parentNode.insertBefore(banNote, formEl);
    }
    banNote.hidden = !chat;
    banNote.textContent = chat ? banText(chat) : "";
    updateHead();
  }
  setInterval(function () { if (me && myStatus.bans && myStatus.bans.length) applyBans(); }, 30000);

  /* ---------- moderation: who may do what (the database checks it again) ---------- */
  function canModerate(targetId) {
    if (!me || !targetId || targetId === me.id) return false;
    var mine = rankOf(me.id), theirs = rankOf(targetId);
    if (mine >= 1 && mine > theirs) return true;
    return view.kind === "server" && isServerStaff(view.serverId) && theirs < 2;
  }
  function modItemsFor(userId) {
    var items = [];
    if (!canModerate(userId)) return items;
    var p = profileMap[userId] || {};
    var mine = rankOf(me.id);
    var inServer = view.kind === "server" && view.serverId && view.serverId !== "legacy";
    items.push({ heading: "Moderate @" + (p.username || "user") });
    if (mine >= 1) {
      items.push({ label: "Mute 10 minutes", run: function () { doBan(userId, "chat", 10); } });
      items.push({ label: "Mute 1 hour", run: function () { doBan(userId, "chat", 60); } });
      items.push({ label: "Mute 1 day", run: function () { doBan(userId, "chat", 1440); } });
      items.push({ label: "Unmute", run: function () { doUnban(userId, "chat"); } });
      items.push({ label: "Warn…", run: function () { askText("Warn @" + (p.username || "user"), "Reason", "", "Keep it friendly").then(function (r) { if (r) doWarn(userId, r); }); } });
    }
    if (inServer && (mine >= 1 || isServerStaff(view.serverId))) {
      items.push({ sep: true });
      items.push({ label: "Kick from this server", danger: true, run: function () { doKick(userId, view.serverId); } });
      items.push({ label: "Ban from this server", danger: true, run: function () { doBan(userId, "server", null, view.serverId); } });
    }
    if (mine >= 2) {
      items.push({ sep: true });
      items.push({ label: "Ban from all chat…", danger: true, run: function () { banDialog(userId, "chat"); } });
      items.push({ label: "Ban from Bunni…", danger: true, run: function () { banDialog(userId, "site"); } });
      items.push({ label: "Lift Bunni ban", run: function () { doUnban(userId, "site"); } });
      items.push({ sep: true });
      if (mine >= 3) items.push({ label: "Make admin", run: function () { setRole(userId, "admin"); } });
      items.push({ label: "Make mod", run: function () { setRole(userId, "mod"); } });
      items.push({ label: "Make member", run: function () { setRole(userId, "member"); } });
      items.push({ label: "Open in admin panel", run: function () { if (window.BunniAdmin) window.BunniAdmin.open("people", userId); } });
    }
    return items;
  }
  function banDialog(userId, kind) {
    var p = profileMap[userId] || {};
    var m = modalShell(kind === "site" ? "Ban @" + (p.username || "user") + " from Bunni" : "Ban @" + (p.username || "user") + " from chat");
    var txt = document.createElement("p");
    txt.className = "dc-modal-text";
    txt.textContent = kind === "site"
      ? "They can't use chat or any signed-in part of Bunni, and see a ban screen when they sign in."
      : "They can still read, but can't send messages, react, call or join servers.";
    m.box.appendChild(txt);
    var lengths = [["60", "1 hour"], ["1440", "1 day"], ["10080", "1 week"], ["43200", "30 days"], ["", "Permanent"]];
    var pick = "";
    var chips = document.createElement("div");
    chips.className = "dc-chip-row";
    lengths.forEach(function (l) {
      var c = document.createElement("button");
      c.type = "button";
      c.className = "dc-chip" + (l[0] === pick ? " on" : "");
      c.textContent = l[1];
      c.addEventListener("click", function () { pick = l[0]; Array.prototype.forEach.call(chips.children, function (x) { x.classList.toggle("on", x === c); }); });
      chips.appendChild(c);
    });
    m.box.appendChild(chips);
    var f = document.createElement("label");
    f.className = "dc-field";
    f.innerHTML = "<span>Reason (they'll see it)</span>";
    var reason = document.createElement("input");
    reason.type = "text";
    reason.maxLength = 200;
    f.appendChild(reason);
    m.box.appendChild(f);
    var btns = modalButtons(m.box, "Ban", "dc-btn-danger");
    btns.cancel.addEventListener("click", m.close);
    btns.ok.addEventListener("click", function () {
      m.close();
      doBan(userId, kind, pick ? +pick : null, null, reason.value.trim());
    });
  }
  function nameOf(id) { var p = profileMap[id]; return p ? "@" + p.username : "that user"; }
  function durationText(min) {
    if (!min) return "permanently";
    if (min % 10080 === 0) return "for " + (min / 10080) + (min === 10080 ? " week" : " weeks");
    if (min % 1440 === 0) return "for " + (min / 1440) + (min === 1440 ? " day" : " days");
    if (min % 60 === 0) return "for " + (min / 60) + (min === 60 ? " hour" : " hours");
    return "for " + min + " minutes";
  }
  function announce(text) {
    if (view.kind === "server" && currentChannel() && canPostIn(currentChannel())) sendBody("[[bot]]" + text);
    else localBot(text);
  }
  function rpcOrHint(name, args) {
    return Promise.resolve(sb.rpc(name, args)).then(function (res) {
      if (res && res.error) {
        toast(needsSql(res.error) ? SQL_HINT : res.error.message, "error");
        return null;
      }
      return (res && res.data) || { ok: true };
    }, function (err) { toast((err && err.message) || "No connection", "error"); return null; });
  }
  function doBan(userId, kind, minutes, serverId, reason) {
    return rpcOrHint("bunni_ban", { target: userId, kind: kind, reason: reason || null, minutes: minutes || null, server: serverId || null }).then(function (out) {
      if (!out) return;
      var who = nameOf(userId);
      var r = reason ? " Reason: " + reason : "";
      if (kind === "site") announce("🔨 " + who + " was banned from Bunni " + durationText(minutes) + "." + r);
      else if (kind === "chat") announce("🔇 " + who + " was " + (minutes && minutes <= 10080 ? "muted " : "banned from chat ") + durationText(minutes) + "." + r);
      else { announce("🚪 " + who + " was banned from this server." + r); membersLoadedFor = null; refreshChatExtras(); }
    });
  }
  function doUnban(userId, kind, serverId) {
    return rpcOrHint("bunni_unban", { target: userId, kind: kind, server: serverId || null }).then(function (out) {
      if (!out) return;
      if (!out.lifted) { toast(nameOf(userId) + " had no active " + (kind === "site" ? "Bunni ban" : kind === "chat" ? "mute or chat ban" : "server ban") + "."); return; }
      announce("✅ " + nameOf(userId) + (kind === "chat" ? " can chat again." : kind === "site" ? "'s Bunni ban was lifted." : " can join this server again."));
    });
  }
  function doKick(userId, serverId, reason) {
    return rpcOrHint("bunni_kick", { target: userId, server: serverId, reason: reason || null }).then(function (out) {
      if (!out) return;
      if (out.removed === 0) { toast(nameOf(userId) + " isn't in this server."); return; }
      announce("👢 " + nameOf(userId) + " was kicked from this server." + (reason ? " Reason: " + reason : ""));
      membersLoadedFor = null;
      refreshChatExtras();
    });
  }
  function doWarn(userId, reason) {
    return rpcOrHint("bunni_warn", { target: userId, reason: reason }).then(function (out) {
      if (out) announce("⚠️ " + nameOf(userId) + ", this is a warning: " + reason);
    });
  }

  /* messages only you can see (bot replies to staff commands, help) */
  function localBot(text) {
    if (!msgsEl) return;
    appendMessage({ id: "local-" + Date.now() + Math.random().toString(16).slice(2, 6), sender_id: null, body: "[[bot]]" + text, created_at: nowIso() }, true);
    var last = msgsEl.lastElementChild;
    if (last) {
      last.classList.add("dc-local");
      var note = document.createElement("span");
      note.className = "dc-local-note";
      note.textContent = "Only you can see this";
      var main = last.querySelector(".dc-msg-main");
      if (main) main.appendChild(note);

    }
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }
  function showBotHelp() {
    localBot("Here's what I can do for you:\n" + commandList().map(function (c) { return "**" + c[0] + "** · " + c[1]; }).join("\n"));
  }
  function parseDuration(tok) {
    var m = /^(\d+)\s*(m|min|mins|h|hr|hrs|d|day|days|w|wk|week|weeks)$/i.exec(String(tok || ""));
    if (!m) return null;
    var n = +m[1], u = m[2].toLowerCase().charAt(0);
    return n * (u === "m" ? 1 : u === "h" ? 60 : u === "d" ? 1440 : 10080);
  }
  function targetFrom(tok) {
    var u = String(tok || "").replace(/^@+/, "").replace(/[,.:;!?]+$/, "").toLowerCase();
    return u ? findByUsername(u) : null;
  }
  function runModCommand(cmd, args) {
    var MOD = ["ban", "unban", "chatban", "chatunban", "mute", "unmute", "timeout", "kick", "serverban", "sban", "serverunban", "warn", "purge", "whois", "bans", "role"];
    if (MOD.indexOf(cmd) === -1) return false;
    if (!me) return true;
    if (cmd === "bans") { listBans(); return true; }
    if (cmd === "purge") { purge(parseInt(args[0], 10)); return true; }
    var target = targetFrom(args.shift());
    if (!target) { localBot("Who? Use **!" + cmd + " @username**. Type @ to pick someone."); return true; }
    if (target.id === me.id) { localBot("You can't do that to yourself."); return true; }
    if (cmd === "whois") { whois(target); return true; }
    var minutes = null;
    if (args.length && /^perm(anent)?$/i.test(args[0])) { args.shift(); minutes = null; }
    else if (args.length && parseDuration(args[0]) != null) minutes = parseDuration(args.shift());
    var reason = args.join(" ").trim();
    if (cmd === "ban") { doBan(target.id, "site", minutes, null, reason); return true; }
    if (cmd === "unban") { doUnban(target.id, "site"); return true; }
    if (cmd === "chatban") { doBan(target.id, "chat", minutes, null, reason); return true; }
    if (cmd === "mute" || cmd === "timeout") { doBan(target.id, "chat", minutes || 60, null, reason); return true; }
    if (cmd === "unmute" || cmd === "chatunban") { doUnban(target.id, "chat"); return true; }
    if (cmd === "warn") { if (!reason) localBot("Add a reason: **!warn @" + target.username + " please keep it friendly**"); else doWarn(target.id, reason); return true; }
    if (cmd === "role") {
      var role = (reason.split(/\s+/)[0] || "").toLowerCase();
      if (["admin", "mod", "member"].indexOf(role) === -1) { localBot("Use **!role @" + target.username + " mod** (or member" + (rankOf(me.id) >= 3 ? ", admin" : "") + ")."); return true; }
      setRole(target.id, role);
      return true;
    }
    if (view.kind !== "server" || !view.serverId || view.serverId === "legacy") { localBot("Use **!" + cmd + "** inside a server channel."); return true; }
    if (cmd === "kick") { doKick(target.id, view.serverId, reason); return true; }
    if (cmd === "serverban" || cmd === "sban") { doBan(target.id, "server", minutes, view.serverId, reason); return true; }
    if (cmd === "serverunban") { doUnban(target.id, "server", view.serverId); return true; }
    return true;
  }
  function purge(n) {
    if (rankOf(me.id) < 1 && !(view.kind === "server" && isServerStaff(view.serverId))) { localBot("Only mods, admins and server staff can purge."); return; }
    if (view.kind !== "server") { localBot("**!purge** works in server channels."); return; }
    n = Math.max(1, Math.min(50, n || 10));
    var els = Array.prototype.slice.call(msgsEl.querySelectorAll('.dc-msg[data-table="global_messages"][data-msg-id]')).filter(function (el) { return !/^local-/.test(el.getAttribute("data-msg-id")); }).slice(-n);
    var ids = els.map(function (el) { return el.getAttribute("data-msg-id"); });
    if (!ids.length) { localBot("Nothing to delete here."); return; }
    confirmAsk("Purge messages", "Delete the last " + ids.length + " messages in #" + (currentChannel() || {}).name + "?", "Delete").then(function (ok) {
      if (!ok) return;
      Promise.resolve(sb.from("global_messages").delete().in("id", ids).select("id")).then(function (res) {
        if (res && res.error) { toast("Couldn't delete: " + res.error.message, "error"); return; }
        var gone = (res && res.data) || [];
        gone.forEach(function (r) { var el = msgsEl.querySelector('[data-msg-id="' + r.id + '"]'); if (el) el.remove(); });
        localBot("🧹 Deleted " + gone.length + (gone.length === 1 ? " message." : " messages.") + (gone.length < ids.length ? " Some weren't yours to delete." : ""));
      });
    });
  }
  function whois(p) {
    var lines = ["**" + (p.display_name || p.username) + "** (@" + p.username + ")", "Role: " + (ROLE_LABEL[roleOf(p.id)] || "Member") + (onlineSet[p.id] ? " · online" : "")];
    if (p.pronouns) lines.push("Pronouns: " + p.pronouns);
    if (statusOf(p)) lines.push("Status: " + statusOf(p));
    if (rankOf(me.id) < 1) { localBot(lines.join("\n")); return; }
    Promise.resolve(sb.from("bans").select("*").eq("user_id", p.id).is("lifted_at", null)).then(function (res) {
      var bans = ((res && res.data) || []).filter(function (b) { return !b.expires_at || Date.parse(b.expires_at) > Date.now(); });
      lines.push(bans.length ? "Active: " + bans.map(function (b) { return b.kind + (b.expires_at ? " until " + new Date(b.expires_at).toLocaleString() : " (permanent)"); }).join(", ") : "No active bans.");
      localBot(lines.join("\n"));
    });
  }
  function listBans() {
    if (rankOf(me.id) < 1) { localBot("Only mods, admins and the owner can see bans."); return; }
    Promise.resolve(sb.from("bans").select("*").is("lifted_at", null).order("created_at", { ascending: false }).limit(25)).then(function (res) {
      if (res && res.error) { localBot(needsSql(res.error) ? SQL_HINT : res.error.message); return; }
      var rows = ((res && res.data) || []).filter(function (b) { return !b.expires_at || Date.parse(b.expires_at) > Date.now(); });
      if (!rows.length) { localBot("No active bans. 🎉"); return; }
      ensureProfiles(rows.map(function (b) { return b.user_id; })).then(function () {
        localBot("Active bans:\n" + rows.map(function (b) {
          return "• " + nameOf(b.user_id) + " · " + (b.kind === "site" ? "Bunni" : b.kind === "chat" ? "chat" : "server") + (b.expires_at ? " until " + new Date(b.expires_at).toLocaleString([], { dateStyle: "short", timeStyle: "short" }) : " · permanent") + (b.reason ? " · " + b.reason : "");
        }).join("\n"));
      });
    });
  }

  /* ---------- call window: my camera preview, mute, camera, timer ---------- */
  function buildCallControls() {
    if (!callBox || muteBtn) return;
    localVideo = document.createElement("video");
    localVideo.className = "call-self";
    localVideo.muted = true;
    localVideo.autoplay = true;
    localVideo.playsInline = true;
    localVideo.setAttribute("playsinline", "");
    localVideo.hidden = true;
    callBox.insertBefore(localVideo, callBox.firstChild ? callBox.firstChild.nextSibling : null);
    var who = document.createElement("div");
    who.className = "call-who";
    who.innerHTML = '<span class="call-who-av"></span><b class="call-who-name"></b><span class="call-time">0:00</span>';
    callBox.insertBefore(who, callBox.firstChild);
    var bar = callBox.querySelector(".call-bar");
    muteBtn = document.createElement("button");
    muteBtn.type = "button";
    muteBtn.className = "call-round";
    muteBtn.title = "Mute";
    muteBtn.innerHTML = ICON.mic;
    muteBtn.addEventListener("click", function () {
      if (!localStream) return;
      var tracks = localStream.getAudioTracks();
      var on = tracks.length && tracks[0].enabled;
      tracks.forEach(function (t) { t.enabled = !on; });
      muteBtn.classList.toggle("off", on);
      muteBtn.innerHTML = on ? ICON.micOff : ICON.mic;
      muteBtn.title = on ? "Unmute" : "Mute";
    });
    camBtn = document.createElement("button");
    camBtn.type = "button";
    camBtn.className = "call-round";
    camBtn.title = "Camera";
    camBtn.innerHTML = ICON.cam;
    camBtn.addEventListener("click", function () {
      if (!localStream) return;
      var vt = localStream.getVideoTracks();
      if (!vt.length) {
        /* start a camera mid-call */
        navigator.mediaDevices.getUserMedia({ video: true }).then(function (cs) {
          var track = cs.getVideoTracks()[0];
          localStream.addTrack(track);
          var sender = pc && pc.getSenders().filter(function (s) { return s.track === null || (s.track && s.track.kind === "video"); })[0];
          var tr = pc && pc.getTransceivers ? pc.getTransceivers().filter(function (t) { return t.receiver && t.receiver.track && t.receiver.track.kind === "video"; })[0] : null;
          if (tr && tr.sender) { tr.sender.replaceTrack(track); try { tr.direction = "sendrecv"; } catch (e) {} }
          else if (sender) sender.replaceTrack(track);
          else if (pc) pc.addTrack(track, localStream);
          showLocalPreview(localStream);
          camBtn.classList.remove("off");
          camBtn.innerHTML = ICON.cam;
        }).catch(function () { toast("Camera unavailable.", "error"); });
        return;
      }
      var on = vt[0].enabled;
      vt.forEach(function (t) { t.enabled = !on; });
      camBtn.classList.toggle("off", on);
      camBtn.innerHTML = on ? ICON.camOff : ICON.cam;
      if (localVideo) localVideo.hidden = on;
    });
    if (callHang) {
      callHang.classList.add("call-round", "call-hang");
      callHang.innerHTML = ICON.hang;
      callHang.title = "End call";
      callHang.setAttribute("aria-label", "End call");
    }
    if (bar) {
      bar.insertBefore(camBtn, callHang || null);
      bar.insertBefore(muteBtn, camBtn);
    }
  }
  function showLocalPreview(stream) {
    buildCallControls();
    if (!localVideo) return;
    if (!stream || !stream.getVideoTracks().length) { localVideo.srcObject = null; localVideo.hidden = true; }
    else { localVideo.srcObject = stream; localVideo.hidden = false; var p = localVideo.play(); if (p && p.catch) p.catch(noop); }
    if (muteBtn) { muteBtn.classList.remove("off"); muteBtn.innerHTML = ICON.mic; }
    if (camBtn) {
      var hasCam = !!(stream && stream.getVideoTracks().length);
      camBtn.classList.toggle("off", !hasCam);
      camBtn.innerHTML = hasCam ? ICON.cam : ICON.camOff;
    }
    var peer = profileMap[callPeer];
    var nm = callBox && callBox.querySelector(".call-who-name");
    if (nm) nm.textContent = peer ? (peer.display_name || peer.username) : "Call";
    var av = callBox && callBox.querySelector(".call-who-av");
    if (av) { av.textContent = ""; if (callPeer) av.appendChild(avatarNode(callPeer, peer ? peer.display_name : "?", "dc-av-xl")); }
  }
  function startCallClock() {
    if (callTimer) return;
    callStartedAt = Date.now();
    var t = callBox && callBox.querySelector(".call-time");
    callTimer = setInterval(function () {
      var s = Math.floor((Date.now() - callStartedAt) / 1000);
      if (t) t.textContent = Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2);
    }, 1000);
  }
  function stopCallClock() {
    clearInterval(callTimer);
    callTimer = null;
    var t = callBox && callBox.querySelector(".call-time");
    if (t) t.textContent = "0:00";
  }
  if (callBox) {
    callBox.addEventListener("click", function () { if (callVideo && callVideo.paused && callVideo.srcObject) callVideo.play().catch(noop); });
  }

  /* ---------- hooks into the code above ---------- */
  var _updateHead = updateHead;
  updateHead = function () {
    _updateHead();
    swapDraft();
    var chat = myChatBan();
    var staffExempt = me && rankOf(me.id) >= 1;
    if (chat && inputEl && !inputEl.disabled) {
      inputEl.placeholder = chat.kind === "site" ? "You're banned from Bunni" : "You're muted" + (staffExempt ? " (bot commands still work)" : "");
      if (!staffExempt) {
        inputEl.disabled = true;
        [sendBtn, imgBtn, fileBtn].forEach(function (b) { if (b) b.disabled = true; });
      }
    }
    var hasChat = !!currentKey();
    searchBtn.hidden = !hasChat;
    pinsBtn.hidden = !hasChat;
    clearUnread(currentKey());
    if (view.kind === "dm" && !view.peerId) clearUnread("home");
  };
  var _renderRail = renderRail;
  renderRail = function () { _renderRail(); paintUnread(); };
  var _renderChannels = renderChannels;
  renderChannels = function () { _renderChannels(); paintUnread(); };
  var _renderPeople = renderPeople;
  renderPeople = function () { _renderPeople(); paintUnread(); };

  window.BunniAuthListeners.push(function (user) {
    if (!user) {
      myStatus = { role: null, bans: [] };
      if (presence) { try { sb.removeChannel(presence); } catch (e) {} presence = null; }
      if (rt2) { try { sb.removeChannel(rt2); } catch (e) {} rt2 = null; rt2User = null; }
      onlineSet = {};
      window.BunniStaffRank = 0;
      return;
    }
    var waitMe = setInterval(function () {
      if (!me || me.id !== user.id) return;
      clearInterval(waitMe);
      checkMyStatus();
      subscribeExtras();
      startPresence();
    }, 150);
    setTimeout(function () { clearInterval(waitMe); }, 20000);
  });

  /* for the admin panel (js/admin.js) */
  window.BunniChatAPI = {
    sb: sb,
    me: function () { return me; },
    profiles: function () { return profiles; },
    profile: function (id) { return profileMap[id]; },
    ensureProfiles: ensureProfiles,
    roleOf: roleOf,
    rankOf: rankOf,
    roleTag: roleTag,
    avatarNode: avatarNode,
    online: function () { return onlineSet; },
    openDm: function (id) { if (window.BunniShell) window.BunniShell.openApp("chat"); openDm(id); },
    openGroup: function (id) { if (window.BunniShell) window.BunniShell.openApp("chat"); openGroup(id); },
    repaint: function () { paintOnline(); renderPeople(); renderMembers(); },
    setRole: setRole,
    ban: doBan,
    unban: doUnban,
    kick: doKick,
    warn: doWarn,
    banDialog: banDialog,
    toast: toast,
    confirmAsk: confirmAsk,
    askText: askText,
    refresh: function () { loadDirectory(); checkMyStatus(); },
    renderText: renderText,
    sqlHint: SQL_HINT,
    needsSql: needsSql
  };
  document.dispatchEvent(new CustomEvent("bunni-chat-ready"));
})();
