/* ===== Bunni admin panel (owner + admins only) =====
 * Opens from the shield in Chat's server rail, or Settings → Admin panel.
 * Everything it shows comes straight from Supabase. What it can read is decided by the database
 * (supabase/bunni_v5_moderation.sql: owner/admin row-level rules), not by this page; a member who
 * opened this panel by hand would just see empty lists.
 *
 * Also here: the "you're banned from Bunni" screen, checked on every sign-in, so a site ban works
 * even when Chat is never opened.
 */
(function () {
  "use strict";

  function sb() { return window.BunniSupabase; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function ico(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>"; }
  var I = {
    shield: ico('<path d="M12 3l7 3v5.5c0 4.4-3 8-7 9.5-4-1.5-7-5.1-7-9.5V6z"/><path d="M9 12l2 2 4-4"/>'),
    overview: ico('<rect x="3.5" y="3.5" width="7" height="9" rx="2"/><rect x="13.5" y="3.5" width="7" height="5" rx="2"/><rect x="13.5" y="11.5" width="7" height="9" rx="2"/><rect x="3.5" y="15.5" width="7" height="5" rx="2"/>'),
    people: ico('<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c1-3.4 3.4-5 6.5-5s5.5 1.6 6.5 5"/><circle cx="17" cy="9" r="2.6"/><path d="M17 14.5c2.3 0 3.9 1.2 4.6 3.6"/>'),
    chats: ico('<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h8A2.5 2.5 0 0 1 17 6.5v5a2.5 2.5 0 0 1-2.5 2.5H9l-4 3v-3.2A2.5 2.5 0 0 1 4 11.5z"/><path d="M17 9h.5A2.5 2.5 0 0 1 20 11.5v4a2.5 2.5 0 0 1-1 2V20l-3-2h-3.5a2.5 2.5 0 0 1-2.2-1.3"/>'),
    servers: ico('<rect x="3.5" y="4" width="17" height="6.5" rx="3"/><rect x="3.5" y="13.5" width="17" height="6.5" rx="3"/><path d="M7.5 7.3h.01M7.5 16.8h.01"/>'),
    reports: ico('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
    bans: ico('<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>'),
    log: ico('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>'),
    close: ico('<path d="M6 6l12 12M18 6L6 18"/>'),
    back: ico('<path d="M15 5l-7 7 7 7"/>'),
    search: ico('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>'),
    trash: ico('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>'),
    lock: ico('<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>')
  };
  var ROLE_RANK = { owner: 3, admin: 2, mod: 1, member: 0 };
  var SQL_HINT = "This needs the v1.2 database update: run supabase/bunni_v5_moderation.sql once in Supabase → SQL Editor.";
  function needsSql(err) { return /function .* does not exist|could not find the function|schema cache|relation .* does not exist|PGRST20/i.test(String((err && err.message) || err || "")); }
  function when(t) {
    if (!t) return "";
    var d = new Date(t), now = new Date();
    var same = d.toDateString() === now.toDateString();
    return same ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString([], { month: "short", day: "numeric" }) + " " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  function preview(body) {
    var b = String(body || "");
    if (b.indexOf("[[poll]]") === 0) return "📊 Poll: " + (b.split("|").slice(1).join("|") || "");
    if (b.indexOf("[[img]]") === 0) return "📷 Picture";
    if (b.indexOf("[[file]]") === 0) return "📎 " + (b.slice(8).split("|")[0] || "File");
    if (b.indexOf("[[bot]]") === 0) return "🤖 " + b.slice(7);
    return b;
  }

  /* ---------- status: role + bans for whoever is signed in ---------- */
  var status = { role: "member", bans: [] };
  var myRank = 0;
  function rankFromRole(r) { return ROLE_RANK[String(r || "").toLowerCase()] || 0; }
  function setRank(r) {
    myRank = r;
    window.BunniStaffRank = r;
    document.body.classList.toggle("bunni-is-staff", r >= 2);
    document.dispatchEvent(new CustomEvent("bunni-staff", { detail: { rank: r } }));
  }
  function checkStatus() {
    var c = sb(), u = window.BunniCurrentUser;
    if (!c || !u) { applyStatus({ role: "member", bans: [] }); return; }
    Promise.resolve(c.rpc("bunni_my_status")).then(function (res) {
      if (res && res.error) {
        /* before the SQL update: fall back to the profile's role so the owner can still open the panel */
        return Promise.resolve(c.from("profiles").select("role, username").eq("id", u.id).maybeSingle()).then(function (p) {
          var d = (p && p.data) || {};
          var role = d.role || (String(d.username || "").toLowerCase() === "almondjosh" ? "owner" : "member");
          applyStatus({ role: role, bans: [] });
        });
      }
      applyStatus(res.data || {});
    }).catch(function () {});
  }
  var banScreen = null;
  function activeSiteBan(st) {
    var hit = null;
    ((st && st.bans) || []).forEach(function (b) {
      if (b.kind === "site" && (!b.expires_at || Date.parse(b.expires_at) > Date.now()) && !hit) hit = b;
    });
    return hit;
  }
  function applyStatus(st) {
    status = { role: (st && st.role) || status.role || "member", bans: (st && st.bans) || [] };
    setRank(rankFromRole(status.role));
    var ban = activeSiteBan(status);
    if (ban && !banScreen) {
      banScreen = document.createElement("div");
      banScreen.className = "bunni-ban-screen";
      banScreen.setAttribute("role", "alertdialog");
      banScreen.setAttribute("aria-labelledby", "bb-title");
      banScreen.innerHTML = '<div class="bb-card"><span class="bb-shape"></span><span class="bb-ico">' + I.bans + '</span><h2 id="bb-title">You\'re banned from Bunni</h2><p class="bb-why"></p><p class="bb-small">If you think this is a mistake, talk to the owner on Discord.</p><button type="button" class="btn">Sign out</button></div>';
      banScreen.querySelector("button").addEventListener("click", function () {
        Promise.resolve(sb().auth.signOut()).then(function () { location.reload(); });
      });
      document.body.appendChild(banScreen);
      document.body.classList.add("bunni-banned");
    }
    if (banScreen) {
      if (!ban) { banScreen.remove(); banScreen = null; document.body.classList.remove("bunni-banned"); }
      else {
        var until = ban.expires_at ? "until " + new Date(ban.expires_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "permanently";
        banScreen.querySelector(".bb-why").textContent = "This account is banned " + until + "." + (ban.reason ? " Reason: " + ban.reason : "");
      }
    }
  }
  if (window.BunniAuth && window.BunniAuth.onChange) {
    window.BunniAuth.onChange(function () { setTimeout(checkStatus, 300); });
  }
  setTimeout(checkStatus, 1200);
  setInterval(function () { if (window.BunniCurrentUser) checkStatus(); }, 120000);

  /* ---------- the panel ---------- */
  var root = null, state = { tab: "overview", focusUser: null, profiles: [], pmap: {}, search: "" };
  var TABS = [
    ["overview", "Overview", I.overview], ["people", "People", I.people], ["chats", "DMs & groups", I.chats],
    ["servers", "Servers", I.servers], ["reports", "Reports", I.reports], ["bans", "Bans", I.bans], ["log", "Mod log", I.log]
  ];

  function build() {
    root = document.createElement("div");
    root.className = "adm";
    root.hidden = true;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-label", "Admin panel");
    root.innerHTML =
      '<div class="adm-scrim"></div>' +
      '<div class="adm-sheet">' +
        '<header class="adm-head"><span class="adm-badge">' + I.shield + '</span><div class="adm-title"><h2>Admin panel</h2><p>Owner and admins only · everything here is checked by the database</p></div>' +
          '<button type="button" class="adm-icon adm-close" aria-label="Close">' + I.close + "</button></header>" +
        '<nav class="adm-tabs">' + TABS.map(function (t, i) {
          return '<button type="button" class="adm-tab" data-tab="' + t[0] + '" style="--n:' + i + '"><span class="adm-tab-ico">' + t[2] + "</span><span>" + t[1] + '</span><em class="adm-count" data-count="' + t[0] + '"></em></button>';
        }).join("") + "</nav>" +
        '<main class="adm-body"></main>' +
      "</div>";
    document.body.appendChild(root);
    root.querySelector(".adm-close").addEventListener("click", close);
    root.querySelector(".adm-scrim").addEventListener("click", close);
    root.querySelector(".adm-tabs").addEventListener("click", function (e) {
      var b = e.target.closest("[data-tab]");
      if (b) show(b.getAttribute("data-tab"));
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && root && !root.hidden && !document.querySelector(".adm-dialog")) close();
    });
  }
  function body() { return root.querySelector(".adm-body"); }
  function open(tab, userId) {
    if (myRank < 2) {
      toast("The admin panel is for Bunni's owner and admins.");
      return;
    }
    if (!root) build();
    root.hidden = false;
    document.body.classList.add("adm-open");
    loadProfiles().then(function () {
      if (userId) state.focusUser = userId;
      show(tab || state.tab);
      refreshCounts();
    });
  }
  function close() {
    if (!root) return;
    root.hidden = true;
    document.body.classList.remove("adm-open");
  }
  function show(tab) {
    state.tab = tab;
    root.querySelectorAll(".adm-tab").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === tab); });
    var el = body();
    el.innerHTML = '<div class="adm-loading"><span class="m3-loader"></span></div>';
    el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap");
    ({ overview: viewOverview, people: viewPeople, chats: viewChats, servers: viewServers, reports: viewReports, bans: viewBans, log: viewLog }[tab] || viewOverview)(el);
  }

  function loadProfiles() {
    return Promise.resolve(sb().from("profiles").select("*").order("username", { ascending: true })).then(function (res) {
      state.profiles = (res && res.data) || [];
      state.pmap = {};
      state.profiles.forEach(function (p) { state.pmap[p.id] = p; });
    }).catch(function () {});
  }
  function roleOf(p) {
    if (!p) return "member";
    var r = String(p.role || "").toLowerCase();
    if (ROLE_RANK[r]) return r;
    return String(p.username || "").toLowerCase() === "almondjosh" ? "owner" : "member";
  }
  function nameOf(id) { var p = state.pmap[id]; return p ? (p.display_name || p.username) : "Unknown user"; }
  function handleOf(id) { var p = state.pmap[id]; return p ? "@" + p.username : String(id || "").slice(0, 8); }
  function tag(p) {
    var r = roleOf(p);
    if (!ROLE_RANK[r]) return "";
    return '<span class="dc-role dc-role-' + r + '">' + { owner: "Owner", admin: "Admin", mod: "Mod" }[r] + "</span>";
  }
  function av(id, size) {
    var p = state.pmap[id] || {};
    var letter = esc(((p.display_name || p.username || "?").trim().charAt(0) || "?").toUpperCase());
    var online = window.BunniChatAPI && window.BunniChatAPI.online()[id];
    return '<span class="adm-av' + (size ? " " + size : "") + '"' + (online ? ' data-online="1"' : "") + (p.accent ? ' style="--a:' + esc(p.accent) + '"' : "") + ">" +
      (p.avatar ? '<img alt="" src="' + esc(p.avatar) + '">' : letter) + "</span>";
  }
  function errBox(el, err) {
    el.innerHTML = '<div class="adm-empty"><span class="adm-empty-ico">' + I.lock + "</span><p></p></div>";
    el.querySelector("p").textContent = needsSql(err) ? SQL_HINT : "Couldn't load this: " + ((err && err.message) || err);
  }
  function refreshCounts() {
    Promise.resolve(sb().rpc("bunni_admin_overview")).then(function (res) {
      var d = (res && res.data) || {};
      var set = function (k, n) { var e = root.querySelector('[data-count="' + k + '"]'); if (e) e.textContent = n ? String(n) : ""; };
      set("reports", d.open_reports);
      set("bans", d.active_bans);
    }).catch(function () {});
  }

  /* ---------- Overview ---------- */
  function viewOverview(el) {
    Promise.resolve(sb().rpc("bunni_admin_overview")).then(function (res) {
      if (res && res.error) { errBox(el, res.error); return; }
      var d = res.data || {};
      var cards = [
        ["people", "Accounts", d.profiles, I.people], ["chats", "Direct & group messages", d.direct_messages, I.chats],
        ["servers", "Channel messages", d.global_messages, I.servers], ["servers", "Servers", d.servers, I.servers],
        ["chats", "Group chats", d.group_chats, I.chats], ["reports", "Open reports", d.open_reports, I.reports],
        ["bans", "Active bans", d.active_bans, I.bans]
      ];
      el.innerHTML =
        '<section class="adm-sec"><h3>Bunni at a glance</h3><div class="adm-stats">' + cards.map(function (c, i) {
          return '<button type="button" class="adm-stat' + ((c[0] === "reports" || c[0] === "bans") && c[2] ? " hot" : "") + '" data-go="' + c[0] + '" style="--n:' + i + '"><span class="adm-stat-ico">' + c[3] + "</span><b>" + (c[2] == null ? "—" : Number(c[2]).toLocaleString()) + "</b><span>" + c[1] + "</span></button>";
        }).join("") + "</div></section>" +
        '<section class="adm-sec"><h3>Staff</h3><div class="adm-staff">' + (d.staff || []).sort(function (a, b) { return (ROLE_RANK[b.role] || 0) - (ROLE_RANK[a.role] || 0); }).map(function (s) {
          return '<button type="button" class="adm-person" data-user="' + esc(s.id) + '">' + av(s.id) + '<span class="adm-person-meta"><b>' + esc(nameOf(s.id)) + " " + tag({ role: s.role }) + "</b><i>@" + esc(s.username) + "</i></span></button>";
        }).join("") + "</div></section>" +
        '<section class="adm-sec"><h3>Latest moderation</h3><div class="adm-log adm-log-mini"></div></section>' +
        '<p class="adm-foot">' + I.shield + '<span>Members see a notice in Chat that owners and admins can review messages for safety. Reading conversations here isn\'t logged; bans, kicks, role changes and deleted messages are.</span></p>';
      el.querySelectorAll("[data-go]").forEach(function (b) { b.addEventListener("click", function () { show(b.getAttribute("data-go")); }); });
      el.querySelectorAll("[data-user]").forEach(function (b) { b.addEventListener("click", function () { state.focusUser = b.getAttribute("data-user"); show("people"); }); });
      loadLog(el.querySelector(".adm-log"), 6);
    }).catch(function (e) { errBox(el, e); });
  }

  /* ---------- People ---------- */
  function viewPeople(el) {
    el.innerHTML =
      '<div class="adm-split">' +
        '<div class="adm-list-col"><label class="adm-search">' + I.search + '<input type="search" placeholder="Search people" aria-label="Search people"></label>' +
          '<div class="adm-filter">' + [["all", "Everyone"], ["staff", "Staff"], ["banned", "Banned"]].map(function (f, i) { return '<button type="button" class="dc-chip' + (i ? "" : " on") + '" data-f="' + f[0] + '">' + f[1] + "</button>"; }).join("") + "</div>" +
          '<div class="adm-list"></div></div>' +
        '<div class="adm-detail"><div class="adm-empty"><span class="adm-empty-ico">' + I.people + "</span><p>Pick someone to see their profile, bans and conversations.</p></div></div>" +
      "</div>";
    var list = el.querySelector(".adm-list"), input = el.querySelector("input"), filter = "all", bansBy = {};
    input.value = state.search || "";
    Promise.resolve(sb().from("bans").select("*").is("lifted_at", null)).then(function (res) {
      ((res && res.data) || []).forEach(function (b) {
        if (b.expires_at && Date.parse(b.expires_at) <= Date.now()) return;
        (bansBy[b.user_id] = bansBy[b.user_id] || []).push(b);
      });
      draw();
    }).catch(draw);
    function draw() {
      var q = input.value.trim().toLowerCase().replace(/^@/, "");
      state.search = input.value;
      var rows = state.profiles.filter(function (p) {
        if (q && String(p.username || "").toLowerCase().indexOf(q) === -1 && String(p.display_name || "").toLowerCase().indexOf(q) === -1) return false;
        if (filter === "staff") return ROLE_RANK[roleOf(p)] > 0;
        if (filter === "banned") return !!bansBy[p.id];
        return true;
      }).sort(function (a, b) { return (ROLE_RANK[roleOf(b)] - ROLE_RANK[roleOf(a)]) || String(a.username).localeCompare(String(b.username)); });
      list.innerHTML = rows.length ? rows.map(function (p) {
        var bn = bansBy[p.id] || [];
        return '<button type="button" class="adm-person' + (state.focusUser === p.id ? " on" : "") + '" data-user="' + esc(p.id) + '">' + av(p.id) +
          '<span class="adm-person-meta"><b>' + esc(p.display_name || p.username) + " " + tag(p) + "</b><i>@" + esc(p.username) + "</i></span>" +
          (bn.length ? '<span class="adm-ban-chip">' + esc(bn.map(function (b) { return b.kind === "site" ? "Banned" : b.kind === "chat" ? "Muted" : "Server ban"; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(" · ")) + "</span>" : "") + "</button>";
      }).join("") : '<p class="adm-none">Nobody matches.</p>';
      list.querySelectorAll("[data-user]").forEach(function (b) {
        b.addEventListener("click", function () {
          state.focusUser = b.getAttribute("data-user");
          list.querySelectorAll(".adm-person").forEach(function (x) { x.classList.toggle("on", x === b); });
          person(el.querySelector(".adm-detail"), state.focusUser, bansBy);
          el.querySelector(".adm-split").classList.add("show-detail");
        });
      });
      if (state.focusUser && state.pmap[state.focusUser]) person(el.querySelector(".adm-detail"), state.focusUser, bansBy);
    }
    input.addEventListener("input", draw);
    el.querySelector(".adm-filter").addEventListener("click", function (e) {
      var b = e.target.closest("[data-f]"); if (!b) return;
      filter = b.getAttribute("data-f");
      el.querySelectorAll(".adm-filter .dc-chip").forEach(function (x) { x.classList.toggle("on", x === b); });
      draw();
    });
  }
  function person(el, id, bansBy) {
    var p = state.pmap[id];
    if (!p) return;
    var r = roleOf(p), theirRank = ROLE_RANK[r], canAct = myRank > theirRank;
    var bans = (bansBy && bansBy[id]) || [];
    var me = window.BunniCurrentUser;
    var isMe = me && me.id === id;
    el.innerHTML =
      '<button type="button" class="adm-back adm-icon" aria-label="Back">' + I.back + "</button>" +
      '<div class="adm-card"><div class="adm-card-banner"' + (p.banner_url ? ' style="background-image:url(&quot;' + esc(p.banner_url) + '&quot;)"' : p.banner ? ' style="background:' + esc(p.banner) + '"' : "") + "></div>" +
        '<div class="adm-card-top">' + av(id, "xl") + '<div><h3>' + esc(p.display_name || p.username) + " " + tag(p) + "</h3><i>@" + esc(p.username) + (p.pronouns ? " · " + esc(p.pronouns) : "") + "</i></div></div>" +
        (p.status_text || p.status_emoji ? '<p class="adm-card-status">' + esc((p.status_emoji || "") + " " + (p.status_text || "")) + "</p>" : "") +
        (p.bio ? '<p class="adm-card-bio">' + esc(p.bio) + "</p>" : "") +
        '<dl class="adm-facts">' +
          (p.email ? "<div><dt>Email</dt><dd>" + esc(p.email) + "</dd></div>" : "") +
          (p.created_at ? "<div><dt>Joined</dt><dd>" + esc(new Date(p.created_at).toLocaleDateString()) + "</dd></div>" : "") +
          "<div><dt>DMs from</dt><dd>" + esc({ everyone: "Everyone", servers: "People in their servers", nobody: "Nobody" }[p.dm_privacy || "everyone"] || "Everyone") + "</dd></div>" +
          "<div><dt>User ID</dt><dd><code>" + esc(p.id) + "</code></dd></div>" +
        "</dl></div>" +
      (bans.length ? '<section class="adm-sec"><h3>Active</h3>' + bans.map(function (b) {
        return '<div class="adm-ban-row"><span class="adm-ban-kind">' + esc(b.kind === "site" ? "Banned from Bunni" : b.kind === "chat" ? "Banned from chat" : "Banned from a server") + "</span><span>" + esc(b.expires_at ? "until " + when(b.expires_at) : "permanent") + (b.reason ? " · " + esc(b.reason) : "") + '</span><button type="button" class="pill-btn ghost" data-lift="' + esc(b.kind) + '"' + (b.server_id ? ' data-server="' + esc(b.server_id) + '"' : "") + ">Lift</button></div>";
      }).join("") + "</section>" : "") +
      (isMe ? '<p class="adm-none">This is you.</p>' : !canAct ? '<p class="adm-none">Only the owner can moderate ' + esc({ owner: "the owner", admin: "admins", mod: "mods" }[r] || "them") + ".</p>" :
        '<section class="adm-sec"><h3>Role</h3><div class="adm-roles">' + ["member", "mod", "admin"].filter(function (x) { return x !== "admin" || myRank >= 3; }).map(function (x) {
          return '<button type="button" class="dc-chip' + (r === x ? " on" : "") + '" data-role="' + x + '">' + { member: "Member", mod: "Mod", admin: "Admin" }[x] + "</button>";
        }).join("") + "</div></section>" +
        '<section class="adm-sec"><h3>Moderate</h3><div class="adm-actions">' +
          '<button type="button" class="pill-btn" data-act="mute60">Mute 1 hour</button>' +
          '<button type="button" class="pill-btn" data-act="mute1440">Mute 1 day</button>' +
          '<button type="button" class="pill-btn" data-act="warn">Warn</button>' +
          '<button type="button" class="pill-btn danger" data-act="chatban">Ban from chat…</button>' +
          '<button type="button" class="pill-btn danger" data-act="siteban">Ban from Bunni…</button>' +
          (myRank >= 3 ? '<button type="button" class="pill-btn danger ghost" data-act="delete">Delete account</button>' : "") +
        "</div></section>") +
      '<section class="adm-sec"><h3>Conversations</h3><div class="adm-convs" data-for="' + esc(id) + '"><div class="adm-loading"><span class="m3-loader small"></span></div></div></section>';
    var back = el.querySelector(".adm-back");
    if (back) back.addEventListener("click", function () { var s = el.closest(".adm-split"); if (s) s.classList.remove("show-detail"); });
    el.querySelectorAll("[data-lift]").forEach(function (b) {
      b.addEventListener("click", function () {
        rpc("bunni_unban", { target: id, kind: b.getAttribute("data-lift"), server: b.getAttribute("data-server") || null }, "Lifted.").then(function () { show("people"); });
      });
    });
    el.querySelectorAll("[data-role]").forEach(function (b) {
      b.addEventListener("click", function () {
        var role = b.getAttribute("data-role");
        rpc("bunni_set_role", { target: id, new_role: role }, "@" + p.username + " is now " + role + ".").then(function (ok) {
          if (!ok) return;
          p.role = role;
          if (window.BunniChatAPI) window.BunniChatAPI.refresh();
          show("people");
        });
      });
    });
    el.querySelectorAll("[data-act]").forEach(function (b) {
      b.addEventListener("click", function () {
        var a = b.getAttribute("data-act");
        if (a === "mute60" || a === "mute1440") return rpc("bunni_ban", { target: id, kind: "chat", reason: null, minutes: a === "mute60" ? 60 : 1440, server: null }, "@" + p.username + " is muted.").then(function () { show("people"); });
        if (a === "warn") return ask("Warn @" + p.username, "Reason", "").then(function (v) { if (v) rpc("bunni_warn", { target: id, reason: v }, "Warning logged."); });
        if (a === "chatban" || a === "siteban") return banDialog(p, a === "siteban" ? "site" : "chat");
        if (a === "delete") return confirmBox("Delete @" + p.username + "?", "Their account, profile and messages are deleted for good.", "Delete").then(function (ok) {
          if (!ok) return;
          Promise.resolve(sb().rpc("owner_delete_account", { target_id: id })).then(function (res) {
            if (res && res.error) { toast("Couldn't delete: " + res.error.message); return; }
            toast("Account deleted.");
            loadProfiles().then(function () { state.focusUser = null; show("people"); });
          });
        });
      });
    });
    convList(el.querySelector(".adm-convs"), id);
  }
  function banDialog(p, kind) {
    var d = dialog(kind === "site" ? "Ban @" + p.username + " from Bunni" : "Ban @" + p.username + " from chat");
    d.box.insertAdjacentHTML("beforeend",
      '<p class="adm-dialog-text">' + (kind === "site" ? "They see a ban screen when they sign in and can't use chat or anything that needs an account." : "They can still read, but can't send, react, call or join servers.") + "</p>" +
      '<div class="dc-chip-row">' + [["60", "1 hour"], ["1440", "1 day"], ["10080", "1 week"], ["43200", "30 days"], ["", "Permanent"]].map(function (l) {
        return '<button type="button" class="dc-chip' + (l[0] === "" ? " on" : "") + '" data-min="' + l[0] + '">' + l[1] + "</button>";
      }).join("") + "</div>" +
      '<label class="field"><span>Reason (they\'ll see it)</span><input type="text" maxlength="200"></label>' +
      '<div class="adm-dialog-row"><button type="button" class="pill-btn ghost" data-x>Cancel</button><button type="button" class="pill-btn danger" data-ok>Ban</button></div>');
    var mins = "";
    d.box.querySelectorAll("[data-min]").forEach(function (b) {
      b.addEventListener("click", function () { mins = b.getAttribute("data-min"); d.box.querySelectorAll("[data-min]").forEach(function (x) { x.classList.toggle("on", x === b); }); });
    });
    d.box.querySelector("[data-x]").addEventListener("click", d.close);
    d.box.querySelector("[data-ok]").addEventListener("click", function () {
      var reason = d.box.querySelector("input").value.trim();
      d.close();
      rpc("bunni_ban", { target: p.id, kind: kind, reason: reason || null, minutes: mins ? +mins : null, server: null }, kind === "site" ? "@" + p.username + " is banned from Bunni." : "@" + p.username + " is banned from chat.")
        .then(function () { refreshCounts(); show("people"); });
    });
  }

  /* ---------- DMs & group chats ---------- */
  function viewChats(el) {
    el.innerHTML = '<div class="adm-split"><div class="adm-list-col"><p class="adm-note">' + I.shield + '<span>Every DM and group chat on Bunni. Members are told owners and admins can review messages.</span></p><div class="adm-convs"></div></div>' +
      '<div class="adm-detail"><div class="adm-empty"><span class="adm-empty-ico">' + I.chats + "</span><p>Pick a conversation to read it.</p></div></div></div>";
    convList(el.querySelector(".adm-convs"), null, el.querySelector(".adm-detail"));
  }
  var groupNames = {};
  function convList(box, userId, detail) {
    Promise.resolve(sb().rpc("bunni_admin_conversations", { for_user: userId || null, max_rows: 300 })).then(function (res) {
      if (res && res.error) { errBox(box, res.error); return; }
      var rows = res.data || [];
      var gids = rows.filter(function (r) { return r.kind === "group"; }).map(function (r) { return r.group_id; });
      var named = gids.length ? Promise.resolve(sb().from("group_chats").select("id, name").in("id", gids)).then(function (g) {
        ((g && g.data) || []).forEach(function (x) { groupNames[x.id] = x.name; });
      }).catch(function () {}) : Promise.resolve();
      return named.then(function () {
        if (!rows.length) { box.innerHTML = '<p class="adm-none">No conversations' + (userId ? " for this person" : "") + " yet.</p>"; return; }
        box.innerHTML = rows.map(function (r, i) {
          var title = r.kind === "group" ? esc(groupNames[r.group_id] || "Group chat") : esc(nameOf(r.user_a)) + " ↔ " + esc(nameOf(r.user_b));
          var avs = r.kind === "group" ? '<span class="adm-av adm-av-group">' + I.chats + "</span>" : '<span class="adm-av-pair">' + av(r.user_a) + av(r.user_b) + "</span>";
          return '<button type="button" class="adm-conv" data-i="' + i + '">' + avs + '<span class="adm-conv-meta"><b>' + title + "</b><i>" + esc(preview(r.last_body)).slice(0, 90) + '</i></span><span class="adm-conv-side"><time>' + esc(when(r.last_at)) + "</time><em>" + Number(r.messages) + "</em></span></button>";
        }).join("");
        box.querySelectorAll("[data-i]").forEach(function (b) {
          b.addEventListener("click", function () {
            box.querySelectorAll(".adm-conv").forEach(function (x) { x.classList.toggle("on", x === b); });
            var r = rows[+b.getAttribute("data-i")];
            var target = detail || box.closest(".adm-detail");
            if (detail) { var sp = detail.closest(".adm-split"); if (sp) sp.classList.add("show-detail"); }
            openConversation(target, r, !detail);
          });
        });
      });
    }).catch(function (e) { errBox(box, e); });
  }
  function openConversation(target, r, inline) {
    var holder = target;
    if (inline) {
      var d = dialog(r.kind === "group" ? (groupNames[r.group_id] || "Group chat") : nameOf(r.user_a) + " ↔ " + nameOf(r.user_b), true);
      holder = d.box;
    }
    var title = r.kind === "group" ? "👥 " + (groupNames[r.group_id] || "Group chat") : nameOf(r.user_a) + " ↔ " + nameOf(r.user_b);
    var q = sb().from("direct_messages").select("*");
    if (r.kind === "group") q = q.eq("group_id", r.group_id);
    else q = q.or("and(sender_id.eq." + r.user_a + ",recipient_id.eq." + r.user_b + "),and(sender_id.eq." + r.user_b + ",recipient_id.eq." + r.user_a + ")");
    if (!inline) holder.innerHTML = '<button type="button" class="adm-back adm-icon" aria-label="Back">' + I.back + '</button><h3 class="adm-viewer-title"></h3><div class="adm-viewer"><div class="adm-loading"><span class="m3-loader small"></span></div></div>';
    else holder.insertAdjacentHTML("beforeend", '<div class="adm-viewer"><div class="adm-loading"><span class="m3-loader small"></span></div></div>');
    var t = holder.querySelector(".adm-viewer-title");
    if (t) t.textContent = title;
    var back = holder.querySelector(".adm-back");
    if (back) back.addEventListener("click", function () { var s = holder.closest(".adm-split"); if (s) s.classList.remove("show-detail"); });
    messages(holder.querySelector(".adm-viewer"), q, "direct_messages");
  }
  function messages(box, q, table) {
    Promise.resolve(q.order("created_at", { ascending: false }).limit(300)).then(function (res) {
      if (res && res.error) { errBox(box, res.error); return; }
      var rows = (res.data || []).slice().reverse();
      var missing = rows.map(function (m) { return m.sender_id; }).filter(function (id) { return id && !state.pmap[id]; });
      if (!rows.length) { box.innerHTML = '<p class="adm-none">No messages.</p>'; return; }
      box.innerHTML = '<p class="adm-viewer-note">' + I.shield + "<span>Read-only safety view · newest 300 messages</span></p>" + rows.map(function (m) {
        var b = String(m.body || ""), content;
        if (b.indexOf("[[poll]]") === 0) content = "📊 Poll: " + esc(b.split("|").slice(1).join("|"));
        else if (b.indexOf("[[img]]") === 0) content = '<img class="adm-img" alt="picture" loading="lazy" src="' + esc(b.slice(7)) + '">';
        else if (b.indexOf("[[file]]") === 0) { var f = b.slice(8).split("|"); content = '<a href="' + esc(f[1] || "#") + '" target="_blank" rel="noopener noreferrer">📎 ' + esc(f[0] || "file") + "</a>"; }
        else content = esc(b.replace(/^\[\[bot\]\]/, "🤖 "));
        return '<div class="adm-msg" data-id="' + esc(m.id) + '">' + av(m.sender_id) + '<div class="adm-msg-main"><div class="adm-msg-head"><b>' + esc(nameOf(m.sender_id)) + "</b> " + tag(state.pmap[m.sender_id]) + "<time>" + esc(when(m.created_at)) + "</time>" + (m.edited_at ? "<em>edited</em>" : "") + '</div><div class="adm-msg-body">' + content + '</div></div><button type="button" class="adm-icon adm-del" title="Delete message" aria-label="Delete message">' + I.trash + "</button></div>";
      }).join("");
      box.scrollTop = box.scrollHeight;
      box.querySelectorAll(".adm-del").forEach(function (b) {
        b.addEventListener("click", function () {
          var row = b.closest(".adm-msg"), id = row.getAttribute("data-id");
          confirmBox("Delete this message?", "It's removed for everyone. This goes in the mod log.", "Delete").then(function (ok) {
            if (!ok) return;
            Promise.resolve(sb().from(table).delete().eq("id", id).select("id")).then(function (res) {
              if (res && res.error) { toast("Couldn't delete: " + res.error.message); return; }
              if (!res.data || !res.data.length) { toast("The database didn't let you delete that."); return; }
              row.remove();
              toast("Message deleted.");
            });
          });
        });
      });
      if (missing.length) loadProfiles().then(function () {});
    }).catch(function (e) { errBox(box, e); });
  }

  /* ---------- Servers ---------- */
  function viewServers(el) {
    Promise.all([
      Promise.resolve(sb().from("servers").select("*").order("created_at", { ascending: true })),
      Promise.resolve(sb().from("server_members").select("server_id, user_id, role")),
      Promise.resolve(sb().from("server_channels").select("*").order("created_at", { ascending: true }))
    ]).then(function (r) {
      if (r[0] && r[0].error) { errBox(el, r[0].error); return; }
      var servers = r[0].data || [], members = (r[1] && r[1].data) || [], chans = (r[2] && r[2].data) || [];
      var by = {}, ch = {};
      members.forEach(function (m) { (by[m.server_id] = by[m.server_id] || []).push(m); });
      chans.forEach(function (c) { (ch[c.server_id] = ch[c.server_id] || []).push(c); });
      el.innerHTML = '<div class="adm-split"><div class="adm-list-col"><div class="adm-list">' + (servers.length ? servers.map(function (s, i) {
        return '<button type="button" class="adm-server" data-i="' + i + '"><span class="adm-server-ico">' + esc(String(s.name || "?").trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join("").toUpperCase()) + '</span><span class="adm-person-meta"><b>' + esc(s.name) + "</b><i>" + (by[s.id] || []).length + " members · " + (ch[s.id] || []).length + " channels" + ((ch[s.id] || []).some(function (c) { return c.is_private; }) ? " · has private" : "") + "</i></span></button>";
      }).join("") : '<p class="adm-none">No servers yet.</p>') + "</div></div>" +
        '<div class="adm-detail"><div class="adm-empty"><span class="adm-empty-ico">' + I.servers + "</span><p>Pick a server to see every channel, including private ones, and its members.</p></div></div></div>";
      el.querySelectorAll("[data-i]").forEach(function (b) {
        b.addEventListener("click", function () {
          el.querySelectorAll(".adm-server").forEach(function (x) { x.classList.toggle("on", x === b); });
          var s = servers[+b.getAttribute("data-i")];
          var d = el.querySelector(".adm-detail");
          el.querySelector(".adm-split").classList.add("show-detail");
          var list = ch[s.id] || [], mem = by[s.id] || [];
          d.innerHTML = '<button type="button" class="adm-back adm-icon" aria-label="Back">' + I.back + '</button><h3 class="adm-viewer-title"></h3>' +
            '<section class="adm-sec"><h3>Channels</h3><div class="adm-chans">' + list.map(function (c, i) {
              return '<button type="button" class="dc-chip" data-c="' + i + '">' + (c.is_private ? "🔒 " : "# ") + esc(c.name) + "</button>";
            }).join("") + '</div><div class="adm-viewer adm-viewer-chan"><p class="adm-none">Pick a channel to read it.</p></div></section>' +
            '<section class="adm-sec"><h3>Members</h3><div class="adm-staff">' + mem.map(function (m) {
              return '<div class="adm-person">' + av(m.user_id) + '<span class="adm-person-meta"><b>' + esc(nameOf(m.user_id)) + " " + tag(state.pmap[m.user_id]) + "</b><i>" + esc(m.role || "member") + (s.owner_id === m.user_id ? " · server owner" : "") + "</i></span>" +
                (s.owner_id === m.user_id ? "" : '<button type="button" class="pill-btn ghost" data-kick="' + esc(m.user_id) + '">Kick</button>') + "</div>";
            }).join("") + "</div></section>";
          d.querySelector(".adm-viewer-title").textContent = s.name;
          d.querySelector(".adm-back").addEventListener("click", function () { el.querySelector(".adm-split").classList.remove("show-detail"); });
          d.querySelectorAll("[data-c]").forEach(function (cb) {
            cb.addEventListener("click", function () {
              d.querySelectorAll("[data-c]").forEach(function (x) { x.classList.toggle("on", x === cb); });
              var c = list[+cb.getAttribute("data-c")];
              messages(d.querySelector(".adm-viewer-chan"), sb().from("global_messages").select("*").eq("channel_id", c.id), "global_messages");
            });
          });
          d.querySelectorAll("[data-kick]").forEach(function (kb) {
            kb.addEventListener("click", function () {
              var uid = kb.getAttribute("data-kick");
              confirmBox("Kick " + handleOf(uid) + "?", "They're removed from " + s.name + " and can join again with an invite.", "Kick").then(function (ok) {
                if (ok) rpc("bunni_kick", { target: uid, server: s.id, reason: null }, "Kicked.").then(function (done) { if (done) kb.closest(".adm-person").remove(); });
              });
            });
          });
        });
      });
    }).catch(function (e) { errBox(el, e); });
  }

  /* ---------- Reports ---------- */
  function viewReports(el) {
    var showAll = false;
    function draw() {
      var q = sb().from("reports").select("*").order("created_at", { ascending: false }).limit(100);
      if (!showAll) q = q.eq("status", "open");
      Promise.resolve(q).then(function (res) {
        if (res && res.error) { errBox(el, res.error); return; }
        var rows = res.data || [];
        el.innerHTML = '<div class="adm-toolbar"><button type="button" class="dc-chip' + (showAll ? "" : " on") + '" data-s="open">Open</button><button type="button" class="dc-chip' + (showAll ? " on" : "") + '" data-s="all">All</button></div>' +
          (rows.length ? '<div class="adm-reports">' + rows.map(function (r, i) {
            return '<article class="adm-report ' + esc(r.status) + '" data-i="' + i + '"><header>' + av(r.target_id) + '<div><b>' + esc(nameOf(r.target_id)) + "</b> " + tag(state.pmap[r.target_id]) + "<i>reported by " + esc(handleOf(r.reporter_id)) + " · " + esc(when(r.created_at)) + '</i></div><span class="adm-report-status">' + esc(r.status) + "</span></header>" +
              '<p class="adm-report-reason">' + esc(r.reason || "No reason") + "</p>" +
              (r.body_snapshot ? '<blockquote class="dc-quote">' + esc(preview(r.body_snapshot)) + "</blockquote>" : "") +
              (r.status === "open" ? '<div class="adm-actions"><button type="button" class="pill-btn" data-a="resolve">Resolved</button><button type="button" class="pill-btn ghost" data-a="dismiss">Dismiss</button>' +
                (r.message_id ? '<button type="button" class="pill-btn ghost" data-a="delete">Delete message</button>' : "") +
                (r.target_id ? '<button type="button" class="pill-btn ghost" data-a="mute">Mute 1 day</button><button type="button" class="pill-btn danger" data-a="ban">Ban…</button>' : "") + "</div>" : "") +
              "</article>";
          }).join("") + "</div>" : '<div class="adm-empty"><span class="adm-empty-ico">' + I.reports + "</span><p>" + (showAll ? "No reports yet." : "No open reports. 🎉") + "</p></div>");
        el.querySelectorAll("[data-s]").forEach(function (b) { b.addEventListener("click", function () { showAll = b.getAttribute("data-s") === "all"; draw(); }); });
        el.querySelectorAll(".adm-report").forEach(function (card) {
          var r = rows[+card.getAttribute("data-i")];
          card.querySelectorAll("[data-a]").forEach(function (b) {
            b.addEventListener("click", function () {
              var a = b.getAttribute("data-a");
              var mark = function (st) {
                return Promise.resolve(sb().from("reports").update({ status: st, handled_by: (window.BunniCurrentUser || {}).id, handled_at: new Date().toISOString() }).eq("id", r.id)).then(function (res) {
                  if (res && res.error) toast(res.error.message); else { toast(st === "resolved" ? "Marked resolved." : "Dismissed."); refreshCounts(); draw(); }
                });
              };
              if (a === "resolve") mark("resolved");
              if (a === "dismiss") mark("dismissed");
              if (a === "delete") Promise.resolve(sb().from(r.message_table).delete().eq("id", r.message_id).select("id")).then(function (res) {
                if (res && res.error) toast(res.error.message);
                else if (!res.data || !res.data.length) toast("That message is already gone.");
                else { toast("Message deleted."); mark("resolved"); }
              });
              if (a === "mute") rpc("bunni_ban", { target: r.target_id, kind: "chat", reason: r.reason, minutes: 1440, server: null }, "Muted for a day.").then(function (ok) { if (ok) mark("resolved"); });
              if (a === "ban") { var p = state.pmap[r.target_id]; if (p) banDialog(p, "site"); }
            });
          });
        });
      }).catch(function (e) { errBox(el, e); });
    }
    draw();
  }

  /* ---------- Bans ---------- */
  function viewBans(el) {
    var all = false;
    function draw() {
      var q = sb().from("bans").select("*").order("created_at", { ascending: false }).limit(200);
      if (!all) q = q.is("lifted_at", null);
      Promise.resolve(q).then(function (res) {
        if (res && res.error) { errBox(el, res.error); return; }
        var rows = (res.data || []).filter(function (b) { return all || !b.expires_at || Date.parse(b.expires_at) > Date.now(); });
        el.innerHTML = '<div class="adm-toolbar"><button type="button" class="dc-chip' + (all ? "" : " on") + '" data-s="0">Active</button><button type="button" class="dc-chip' + (all ? " on" : "") + '" data-s="1">History</button></div>' +
          (rows.length ? '<div class="adm-table">' + rows.map(function (b, i) {
            var live = !b.lifted_at && (!b.expires_at || Date.parse(b.expires_at) > Date.now());
            return '<div class="adm-ban-row' + (live ? "" : " past") + '">' + av(b.user_id) + '<span class="adm-person-meta"><b>' + esc(nameOf(b.user_id)) + "</b><i>" + esc(handleOf(b.user_id)) + '</i></span><span class="adm-ban-kind">' + esc(b.kind === "site" ? "Bunni" : b.kind === "chat" ? "Chat" : "Server") + "</span><span>" +
              esc(b.lifted_at ? "lifted " + when(b.lifted_at) : b.expires_at ? (live ? "until " : "ended ") + when(b.expires_at) : "permanent") + (b.reason ? " · " + esc(b.reason) : "") + " · by " + esc(handleOf(b.created_by)) + "</span>" +
              (live ? '<button type="button" class="pill-btn ghost" data-lift="' + i + '">Lift</button>' : "<span></span>") + "</div>";
          }).join("") + "</div>" : '<div class="adm-empty"><span class="adm-empty-ico">' + I.bans + "</span><p>No " + (all ? "" : "active ") + "bans.</p></div>");
        el.querySelectorAll("[data-s]").forEach(function (b) { b.addEventListener("click", function () { all = b.getAttribute("data-s") === "1"; draw(); }); });
        el.querySelectorAll("[data-lift]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var b = rows[+btn.getAttribute("data-lift")];
            rpc("bunni_unban", { target: b.user_id, kind: b.kind, server: b.server_id || null }, "Lifted.").then(function () { refreshCounts(); draw(); });
          });
        });
      }).catch(function (e) { errBox(el, e); });
    }
    draw();
  }

  /* ---------- Mod log ---------- */
  var ACTIONS = {
    ban_site: "banned {t} from Bunni", ban_chat: "banned {t} from chat", ban_server: "banned {t} from a server",
    unban: "lifted the bans on {t}", unban_site: "lifted {t}'s Bunni ban", unban_chat: "unmuted {t}", unban_server: "lifted {t}'s server ban",
    kick: "kicked {t} from a server", warn: "warned {t}", role: "changed {t}'s role", delete_message: "deleted a message from {t}"
  };
  function viewLog(el) { el.innerHTML = '<div class="adm-log"></div>'; loadLog(el.querySelector(".adm-log"), 150); }
  function loadLog(box, n) {
    Promise.resolve(sb().from("mod_log").select("*").order("created_at", { ascending: false }).limit(n)).then(function (res) {
      if (res && res.error) { errBox(box, res.error); return; }
      var rows = res.data || [];
      if (!rows.length) { box.innerHTML = '<p class="adm-none">Nothing yet.</p>'; return; }
      box.innerHTML = rows.map(function (r) {
        var d = r.detail || {};
        var extra = [];
        if (d.role) extra.push("→ " + d.role);
        if (d.minutes) extra.push(d.minutes >= 1440 ? Math.round(d.minutes / 1440) + "d" : d.minutes >= 60 ? Math.round(d.minutes / 60) + "h" : d.minutes + "m");
        if (d.reason) extra.push("“" + d.reason + "”");
        if (d.body) extra.push("“" + preview(d.body).slice(0, 80) + "”");
        var phrase = esc(ACTIONS[r.action] || r.action + " {t}").replace("{t}", "<b>" + esc(r.target_id ? nameOf(r.target_id) : "someone") + "</b>");
        return '<div class="adm-log-row">' + av(r.actor_id) + "<p><b>" + esc(nameOf(r.actor_id)) + "</b> " + phrase + " <i>" + esc(extra.join(" · ")) + "</i></p><time>" + esc(when(r.created_at)) + "</time></div>";
      }).join("");
    }).catch(function (e) { errBox(box, e); });
  }

  /* ---------- small UI helpers ---------- */
  function rpc(name, args, okText) {
    return Promise.resolve(sb().rpc(name, args)).then(function (res) {
      if (res && res.error) { toast(needsSql(res.error) ? SQL_HINT : res.error.message); return false; }
      if (okText) toast(okText);
      if (res && res.data && res.data.lifted === 0) toast("Nothing to lift.");
      return true;
    }, function (e) { toast((e && e.message) || "No connection"); return false; });
  }
  function toast(t) {
    if (window.BunniSettings && window.BunniSettings.toast) window.BunniSettings.toast(t);
  }
  function dialog(title, wide) {
    var back = document.createElement("div");
    back.className = "adm-dialog-back";
    back.innerHTML = '<div class="adm-dialog' + (wide ? " wide" : "") + '" role="dialog"><h4></h4></div>';
    back.querySelector("h4").textContent = title;
    document.body.appendChild(back);
    var close = function () { if (back.parentNode) back.remove(); };
    back.addEventListener("click", function (e) { if (e.target === back) close(); });
    if (wide) {
      var x = document.createElement("button");
      x.type = "button";
      x.className = "adm-icon adm-dialog-x";
      x.setAttribute("aria-label", "Close");
      x.innerHTML = I.close;
      x.addEventListener("click", close);
      back.firstChild.appendChild(x);
    }
    return { box: back.firstChild, close: close };
  }
  function confirmBox(title, text, ok) {
    return new Promise(function (resolve) {
      var d = dialog(title);
      d.box.insertAdjacentHTML("beforeend", '<p class="adm-dialog-text"></p><div class="adm-dialog-row"><button type="button" class="pill-btn ghost" data-x>Cancel</button><button type="button" class="pill-btn danger" data-ok></button></div>');
      d.box.querySelector(".adm-dialog-text").textContent = text;
      d.box.querySelector("[data-ok]").textContent = ok || "OK";
      d.box.querySelector("[data-x]").addEventListener("click", function () { d.close(); resolve(false); });
      d.box.querySelector("[data-ok]").addEventListener("click", function () { d.close(); resolve(true); });
    });
  }
  function ask(title, label, value) {
    return new Promise(function (resolve) {
      var d = dialog(title);
      d.box.insertAdjacentHTML("beforeend", '<label class="field"><span></span><input type="text" maxlength="300"></label><div class="adm-dialog-row"><button type="button" class="pill-btn ghost" data-x>Cancel</button><button type="button" class="pill-btn" data-ok>OK</button></div>');
      d.box.querySelector("label span").textContent = label;
      var inp = d.box.querySelector("input");
      inp.value = value || "";
      setTimeout(function () { inp.focus(); }, 30);
      d.box.querySelector("[data-x]").addEventListener("click", function () { d.close(); resolve(null); });
      d.box.querySelector("[data-ok]").addEventListener("click", function () { d.close(); resolve(inp.value.trim() || null); });
    });
  }

  window.BunniAdmin = { open: open, close: close, applyStatus: applyStatus, check: checkStatus, rank: function () { return myRank; } };
})();
