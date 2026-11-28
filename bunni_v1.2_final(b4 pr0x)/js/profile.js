/* ===== Bunni profile: picture, banner, bio, name colour =====
 * Edited in Settings → Account. Works for everyone:
 *  - guests: saved in this browser (localStorage "bunni-profile")
 *  - signed in: also saved to the same Supabase `profiles` row and `avatars` storage bucket the
 *    chat already uses (columns display_name, bio, accent, banner, banner_url, avatar), so it shows
 *    in chat and on other devices. No new tables or columns are needed; if `banner_url` doesn't
 *    exist on the server the banner picture stays on this device and the rest still saves.
 */
(function () {
  "use strict";

  var KEY = "bunni-profile";
  var A = window.BunniAuth;
  var listeners = [];
  var NAME_COLOURS = ["#ff4d8d", "#ff8a3d", "#f5b301", "#10b981", "#0ea5e9", "#8b5cf6", "#e5e1e9"];
  var BANNER_COLOURS = ["#2a1233", "#3b1d5e", "#12345a", "#0f3d33", "#5a2a12", "#4a1426", "#1d1b20"];

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  var data = load();
  function store() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* a big banner can fill storage */ } }
  function emit() { listeners.forEach(function (fn) { try { fn(get()); } catch (e) {} }); document.dispatchEvent(new CustomEvent("bunni-profile")); }

  function user() { return window.BunniCurrentUser; }
  function sb() { return window.BunniSupabase; }
  function username() {
    var u = user();
    if (!u) return "";
    var m = u.user_metadata || {};
    return data.username || m.username || String(u.email || "").split("@")[0];
  }
  function get() {
    return {
      display: data.display || (user() && (user().user_metadata || {}).display_name) || "",
      username: username(),
      bio: data.bio || "",
      avatar: data.avatar || "",
      nameColor: data.nameColor || "",
      bannerColor: data.bannerColor || "",
      bannerImg: data.bannerImg || "",
      synced: !!user()
    };
  }

  /* pull the server copy when someone signs in */
  var loadedFor = null;
  function pull() {
    var u = user();
    if (!u || !sb() || loadedFor === u.id) return;
    loadedFor = u.id;
    Promise.resolve(sb().from("profiles").select("*").eq("id", u.id).maybeSingle()).then(function (res) {
      var p = res && res.data;
      if (!p) return;
      data.username = p.username || data.username;
      if (p.display_name) data.display = p.display_name;
      if (p.bio != null) data.bio = p.bio || "";
      if (p.accent) data.nameColor = p.accent;
      if (p.banner) data.bannerColor = p.banner;
      if (p.banner_url) data.bannerImg = p.banner_url;
      if (p.avatar) data.avatar = p.avatar;
      store(); emit();
    }).catch(function () {});
  }
  if (A) A.onChange(function (u) { if (u) pull(); else loadedFor = null; emit(); });

  /* ---------- pictures ---------- */
  function shrink(file, max, q) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) return reject(new Error("That file isn't a picture."));
      var r = new FileReader();
      r.onload = function () {
        var img = new Image();
        img.onload = function () {
          var s = Math.min(1, max / Math.max(img.width, img.height));
          var c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
          try { c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); resolve(c.toDataURL("image/jpeg", q || .85)); }
          catch (e) { reject(new Error("That picture couldn't be read.")); }
        };
        img.onerror = function () { reject(new Error("That picture couldn't be read.")); };
        img.src = r.result;
      };
      r.onerror = function () { reject(new Error("That picture couldn't be read.")); };
      r.readAsDataURL(file);
    });
  }
  function toBlob(dataUrl) {
    var parts = dataUrl.split(","), bin = atob(parts[1]), arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: "image/jpeg" });
  }
  /* same bucket + paths as the chat: avatars/<user id>/avatar.jpg and /banner.jpg */
  function upload(name, dataUrl) {
    var u = user();
    if (!u || !sb()) return Promise.resolve(dataUrl);
    var path = u.id + "/" + name + ".jpg";
    return Promise.resolve(sb().storage.from("avatars").upload(path, toBlob(dataUrl), { upsert: true, contentType: "image/jpeg" })).then(function (res) {
      if (res && res.error) return dataUrl;
      var pub = sb().storage.from("avatars").getPublicUrl(path);
      var url = pub && pub.data && pub.data.publicUrl;
      return url ? url + "?v=" + Date.now() : dataUrl;
    }).catch(function () { return dataUrl; });
  }

  /* ---------- save ---------- */
  function save(patch) {
    Object.keys(patch).forEach(function (k) { data[k] = patch[k]; });
    store(); emit();
    var u = user();
    if (!u || !sb()) return Promise.resolve({ ok: true, local: true });
    var row = {};
    if ("display" in patch) row.display_name = (patch.display || "").trim() || username();
    if ("bio" in patch) row.bio = patch.bio || null;
    if ("nameColor" in patch) row.accent = patch.nameColor || null;
    if ("bannerColor" in patch) row.banner = patch.bannerColor || null;
    if ("avatar" in patch) row.avatar = patch.avatar || null;
    var wantsBannerImg = "bannerImg" in patch;
    if (wantsBannerImg) row.banner_url = patch.bannerImg || null;
    if (!Object.keys(row).length) return Promise.resolve({ ok: true });
    function send(r) { return Promise.resolve(sb().from("profiles").update(r).eq("id", u.id)); }
    return send(row).then(function (res) {
      if (res && res.error && wantsBannerImg) {
        /* older chat databases have no banner_url column: keep the banner picture on this device */
        delete row.banner_url;
        if (!Object.keys(row).length) return { ok: true, bannerLocal: true };
        return send(row).then(function (r2) { return r2 && r2.error ? { ok: false, error: r2.error.message } : { ok: true, bannerLocal: true }; });
      }
      return res && res.error ? { ok: false, error: res.error.message } : { ok: true };
    }).then(function (out) {
      if (out.ok) document.dispatchEvent(new CustomEvent("bunni-profile-saved", { detail: row }));
      return out;
    }).catch(function (e) { return { ok: false, error: (e && e.message) || "No connection" }; });
  }

  function setPicture(kind, file) {
    var big = kind === "bannerImg";
    return shrink(file, big ? 1200 : 256, big ? .8 : .85).then(function (dataUrl) {
      data[kind] = dataUrl; store(); emit(); /* show it straight away */
      return upload(big ? "banner" : "avatar", dataUrl);
    }).then(function (url) { var p = {}; p[kind] = url; return save(p); });
  }

  /* ---------- small avatar used around Bunni (account chip, launcher) ---------- */
  function avatarHTML(cls) {
    var p = get(), letter = (p.display || p.username || "?").trim().charAt(0).toUpperCase() || "?";
    return '<span class="pf-av ' + (cls || "") + '"' + (p.nameColor ? ' style="--pf:' + esc(p.nameColor) + '"' : "") + ">" +
      (p.avatar ? '<img alt="" src="' + esc(p.avatar) + '">' : esc(letter)) + "</span>";
  }

  /* ---------- the editor in Settings → Account ---------- */
  function renderEditor(host) {
    var p = get();
    host.innerHTML =
      '<div class="pf-editor">' +
        '<div class="pf-card" id="pf-card">' +
          '<div class="pf-banner"><span class="pf-banner-shape"></span><button type="button" class="pf-banner-edit" data-pick="bannerImg"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="M4 17l5-4 4 3 3-2 4 3"/></svg><span>Banner picture</span></button></div>' +
          '<div class="pf-row"><button type="button" class="pf-avatar" data-pick="avatar" aria-label="Change profile picture"><span class="pf-avatar-in"></span><span class="pf-avatar-cam"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg></span></button>' +
            '<div class="pf-names"><b class="pf-display"></b><i class="pf-user"></i></div></div>' +
          '<p class="pf-bio-view"></p>' +
        "</div>" +
        '<div class="pf-fields">' +
          '<label class="field"><span>Display name</span><input id="pf-display-in" type="text" maxlength="40" placeholder="What people see"></label>' +
          '<label class="field pf-bio-field"><span>Bio <em id="pf-bio-n"></em></span><textarea id="pf-bio-in" rows="3" maxlength="160" placeholder="A line about you"></textarea></label>' +
          '<div class="pf-pick"><span class="pf-pick-l">Name colour</span><div class="pf-dots" data-for="nameColor">' + dots(NAME_COLOURS) + '<label class="pf-dot pf-dot-custom" title="Pick any colour"><input type="color" data-custom="nameColor"></label></div></div>' +
          '<div class="pf-pick"><span class="pf-pick-l">Banner colour</span><div class="pf-dots" data-for="bannerColor">' + dots(BANNER_COLOURS) + '<label class="pf-dot pf-dot-custom" title="Pick any colour"><input type="color" data-custom="bannerColor"></label></div></div>' +
          '<div class="pf-actions">' +
            '<button type="button" class="pill-btn" data-pick="avatar">Change picture</button>' +
            '<button type="button" class="pill-btn ghost" data-clear="avatar">Remove picture</button>' +
            '<button type="button" class="pill-btn ghost" data-clear="bannerImg">Remove banner picture</button>' +
            '<span class="pf-gap"></span><button type="button" class="btn" id="pf-save-btn">Save profile</button>' +
          "</div>" +
          '<p class="form-msg pf-msg" id="pf-msg" role="status"></p>' +
        "</div>" +
      "</div>";
    function dots(list) { return list.map(function (c, i) { return '<button type="button" class="pf-dot" data-c="' + c + '" style="--dot:' + c + ";--n:" + i + '" aria-label="' + c + '"></button>'; }).join(""); }

    var card = host.querySelector("#pf-card"), dIn = host.querySelector("#pf-display-in"), bIn = host.querySelector("#pf-bio-in"), msg = host.querySelector("#pf-msg");
    var draft = { display: p.display, bio: p.bio, nameColor: p.nameColor, bannerColor: p.bannerColor };
    dIn.value = draft.display; bIn.value = draft.bio;

    function paint() {
      var q = get();
      var banner = card.querySelector(".pf-banner");
      banner.style.backgroundColor = draft.bannerColor || "";
      banner.style.backgroundImage = q.bannerImg ? 'url("' + q.bannerImg.replace(/"/g, "%22") + '")' : "";
      banner.classList.toggle("has-img", !!q.bannerImg);
      card.style.setProperty("--pf", draft.nameColor || "var(--primary)");
      var av = card.querySelector(".pf-avatar-in");
      av.innerHTML = q.avatar ? '<img alt="" src="' + esc(q.avatar) + '">' : esc(((draft.display || q.username || "?").trim().charAt(0) || "?").toUpperCase());
      card.querySelector(".pf-display").textContent = draft.display || q.username || "Your name";
      card.querySelector(".pf-user").textContent = q.username ? "@" + q.username : "Guest · saved on this device";
      var bv = card.querySelector(".pf-bio-view");
      bv.textContent = draft.bio || "No bio yet.";
      bv.classList.toggle("empty", !draft.bio);
      host.querySelector("#pf-bio-n").textContent = (draft.bio || "").length + "/160";
      host.querySelectorAll(".pf-dots").forEach(function (g) {
        var k = g.getAttribute("data-for"), v = (draft[k] || "").toLowerCase();
        var hit = false;
        g.querySelectorAll(".pf-dot[data-c]").forEach(function (b) { var on = b.getAttribute("data-c").toLowerCase() === v; b.classList.toggle("on", on); if (on) hit = true; });
        var cu = g.querySelector(".pf-dot-custom");
        cu.classList.toggle("on", !!v && !hit);
        if (v && !hit) cu.style.setProperty("--dot", v);
      });
      host.querySelector('[data-clear="avatar"]').hidden = !q.avatar;
      host.querySelector('[data-clear="bannerImg"]').hidden = !q.bannerImg;
    }
    paint();
    function say(t, ok) { msg.textContent = t; msg.classList.toggle("ok", !!ok); }

    dIn.addEventListener("input", function () { draft.display = dIn.value; paint(); });
    bIn.addEventListener("input", function () { draft.bio = bIn.value; paint(); });
    host.querySelectorAll(".pf-dots").forEach(function (g) {
      g.addEventListener("click", function (e) {
        var b = e.target.closest(".pf-dot[data-c]"); if (!b) return;
        draft[g.getAttribute("data-for")] = b.getAttribute("data-c"); paint();
      });
    });
    host.querySelectorAll("[data-custom]").forEach(function (inp) {
      inp.addEventListener("input", function () { draft[inp.getAttribute("data-custom")] = inp.value; paint(); });
    });
    host.addEventListener("click", function (e) {
      var pick = e.target.closest("[data-pick]"), clear = e.target.closest("[data-clear]");
      if (pick) {
        var kind = pick.getAttribute("data-pick");
        var f = document.createElement("input"); f.type = "file"; f.accept = "image/*";
        f.addEventListener("change", function () {
          if (!f.files[0]) return;
          say(kind === "avatar" ? "Saving your picture…" : "Saving your banner…", true);
          setPicture(kind, f.files[0]).then(function (r) {
            paint();
            if (!r.ok) say("Saved on this device. The server said: " + r.error);
            else if (r.bannerLocal) say("Banner saved on this device. The chat server has no banner-picture column yet, so others won't see it.", true);
            else say(r.local ? "Saved on this device." : "Saved. It shows in chat too.", true);
          }).catch(function (err) { say(err.message); });
        });
        f.click();
      }
      if (clear) {
        var k = clear.getAttribute("data-clear"), patch = {}; patch[k] = "";
        save(patch).then(function () { paint(); say(k === "avatar" ? "Picture removed." : "Banner picture removed.", true); });
      }
    });
    host.querySelector("#pf-save-btn").addEventListener("click", function () {
      var btn = this;
      btn.disabled = true; say("Saving…", true);
      save({ display: draft.display.trim(), bio: draft.bio.trim(), nameColor: draft.nameColor || "", bannerColor: draft.bannerColor || "" }).then(function (r) {
        btn.disabled = false;
        if (!r.ok) say("Saved on this device, but the server said: " + r.error);
        else say(r.local ? "Saved on this device. Sign in to show it in chat and on your other devices." : "Profile saved. It shows in chat too.", true);
        if (window.BunniSettings) window.BunniSettings.toast("Profile saved");
      });
    });
    var off = function () { if (host.isConnected) paint(); };
    listeners.push(off);
  }


  /* ---------- v1.2: chat & privacy (Settings → Account) ---------- */
  var STATUS_PRESETS = [["🎮", "Gaming"], ["📚", "Studying"], ["🎧", "Listening to music"], ["😴", "Away"], ["🔕", "Do not disturb"], ["💬", "Down to chat"]];
  function renderChatPrefs(host) {
    var u = user();
    if (!u || !sb()) {
      host.innerHTML = '<p class="hint">Sign in to set a status, pronouns and who can message you.</p>';
      return;
    }
    host.innerHTML =
      '<div class="pf-chat">' +
        '<div class="pf-status-row"><button type="button" class="pf-status-emoji" aria-label="Status emoji">🙂</button>' +
          '<label class="field pf-status-text"><span>Status</span><input type="text" maxlength="60" placeholder="What are you up to?"></label>' +
          '<button type="button" class="pill-btn ghost pf-status-clear">Clear</button></div>' +
        '<div class="pf-status-presets">' + STATUS_PRESETS.map(function (s) { return '<button type="button" class="dc-chip" data-e="' + s[0] + '" data-t="' + esc(s[1]) + '">' + s[0] + " " + esc(s[1]) + "</button>"; }).join("") + "</div>" +
        '<label class="field"><span>Pronouns</span><input type="text" class="pf-pronouns" maxlength="24" placeholder="e.g. she/her, he/him, they/them"></label>' +
        '<div class="pf-pick"><span class="pf-pick-l">Who can DM you</span><div class="seg-m3 pf-dm" role="radiogroup">' +
          [["everyone", "Everyone"], ["servers", "People in my servers"], ["nobody", "Nobody"]].map(function (o) { return '<button type="button" role="radio" data-v="' + o[0] + '"><svg class="seg-tick" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' + o[1] + "</button>"; }).join("") + "</div></div>" +
        '<label class="srow-hit pf-online-row"><div class="srow-txt"><b>Show when I\'m online</b><small>A green dot on your picture while Bunni is open</small></div><span class="m3-switch"><input type="checkbox" role="switch" class="pf-online"><span class="m3-switch-track"><span class="m3-switch-thumb"><svg viewBox="0 0 24 24"><path class="on" d="M5 12.5l4.5 4.5L19 7.5"/><path class="off" d="M7 7l10 10M17 7L7 17"/></svg></span></span></span></label>' +
        '<div class="pf-actions"><span class="pf-gap"></span><button type="button" class="btn pf-chat-save">Save</button></div>' +
        '<p class="form-msg pf-chat-msg" role="status"></p>' +
      "</div>";
    var emBtn = host.querySelector(".pf-status-emoji"), stIn = host.querySelector(".pf-status-text input"), prIn = host.querySelector(".pf-pronouns");
    var dmSeg = host.querySelector(".pf-dm"), onl = host.querySelector(".pf-online"), msg = host.querySelector(".pf-chat-msg");
    var draft = { status_emoji: "", status_text: "", pronouns: "", dm_privacy: "everyone", show_online: true };
    function paint() {
      emBtn.textContent = draft.status_emoji || "🙂";
      emBtn.classList.toggle("empty", !draft.status_emoji);
      stIn.value = draft.status_text || "";
      prIn.value = draft.pronouns || "";
      dmSeg.querySelectorAll("button").forEach(function (b) { var on = b.getAttribute("data-v") === draft.dm_privacy; b.classList.toggle("on", on); b.setAttribute("aria-checked", on); });
      onl.checked = draft.show_online !== false;
    }
    Promise.resolve(sb().from("profiles").select("*").eq("id", u.id).maybeSingle()).then(function (res) {
      var p = (res && res.data) || {};
      draft.status_emoji = p.status_emoji || "";
      draft.status_text = p.status_text || "";
      draft.pronouns = p.pronouns || "";
      draft.dm_privacy = p.dm_privacy || "everyone";
      draft.show_online = p.show_online !== false;
      paint();
    });
    paint();
    var EMO = ["🙂", "😎", "🎮", "📚", "🎧", "😴", "🔕", "💬", "🔥", "🌙", "🐰", "✨", "🍕", "⚽", "🎨", "💻"];
    emBtn.addEventListener("click", function () {
      var pop = host.querySelector(".pf-emo-pop");
      if (pop) { pop.remove(); return; }
      pop = document.createElement("div");
      pop.className = "pf-emo-pop";
      pop.innerHTML = EMO.map(function (e) { return '<button type="button">' + e + "</button>"; }).join("");
      emBtn.parentNode.insertBefore(pop, emBtn.nextSibling);
      pop.addEventListener("click", function (ev) {
        var b = ev.target.closest("button"); if (!b) return;
        draft.status_emoji = b.textContent; paint(); pop.remove();
      });
    });
    stIn.addEventListener("input", function () { draft.status_text = stIn.value; });
    prIn.addEventListener("input", function () { draft.pronouns = prIn.value; });
    host.querySelector(".pf-status-clear").addEventListener("click", function () { draft.status_emoji = ""; draft.status_text = ""; paint(); });
    host.querySelector(".pf-status-presets").addEventListener("click", function (e) {
      var b = e.target.closest("[data-e]"); if (!b) return;
      draft.status_emoji = b.getAttribute("data-e"); draft.status_text = b.getAttribute("data-t"); paint();
    });
    dmSeg.addEventListener("click", function (e) { var b = e.target.closest("[data-v]"); if (b) { draft.dm_privacy = b.getAttribute("data-v"); paint(); } });
    onl.addEventListener("change", function () { draft.show_online = onl.checked; });
    host.querySelector(".pf-chat-save").addEventListener("click", function () {
      var row = {
        status_emoji: draft.status_emoji || null,
        status_text: (draft.status_text || "").trim() || null,
        pronouns: (draft.pronouns || "").trim() || null,
        dm_privacy: draft.dm_privacy,
        show_online: draft.show_online !== false
      };
      msg.classList.add("ok"); msg.textContent = "Saving…";
      Promise.resolve(sb().from("profiles").update(row).eq("id", u.id)).then(function (res) {
        if (res && res.error) {
          msg.classList.remove("ok");
          msg.textContent = /column|schema/i.test(res.error.message) ? "These need the v1.2 database update (supabase/bunni_v5_moderation.sql)." : "Couldn't save: " + res.error.message;
          return;
        }
        msg.textContent = "Saved.";
        document.dispatchEvent(new CustomEvent("bunni-profile-saved", { detail: row }));
        if (window.BunniSettings) window.BunniSettings.toast("Chat settings saved");
      });
    });
  }

  function renderSecurity(host) {
    var u = user();
    if (!u || !sb()) { host.innerHTML = '<p class="hint">Sign in to change your password or download your data.</p>'; return; }
    host.innerHTML =
      '<div class="pf-sec">' +
        '<label class="field"><span>New password</span><input type="password" class="pf-pw1" minlength="6" autocomplete="new-password"></label>' +
        '<label class="field"><span>Type it again</span><input type="password" class="pf-pw2" minlength="6" autocomplete="new-password"></label>' +
        '<div class="pf-actions"><button type="button" class="pill-btn pf-export">Download my chat data</button><span class="pf-gap"></span><button type="button" class="btn pf-pw-save">Change password</button></div>' +
        '<p class="form-msg pf-sec-msg" role="status"></p>' +
      "</div>";
    var msg = host.querySelector(".pf-sec-msg");
    function say(t, ok) { msg.textContent = t; msg.classList.toggle("ok", !!ok); }
    host.querySelector(".pf-pw-save").addEventListener("click", function () {
      var a = host.querySelector(".pf-pw1").value, b = host.querySelector(".pf-pw2").value;
      if (a.length < 6) return say("Use at least 6 characters.");
      if (a !== b) return say("Those don't match.");
      say("Changing…", true);
      Promise.resolve(sb().auth.updateUser({ password: a })).then(function (res) {
        if (res && res.error) return say("Couldn't change it: " + res.error.message);
        host.querySelector(".pf-pw1").value = host.querySelector(".pf-pw2").value = "";
        say("Password changed.", true);
      });
    });
    host.querySelector(".pf-export").addEventListener("click", function () {
      say("Collecting your messages…", true);
      var c = sb(), id = u.id;
      Promise.all([
        Promise.resolve(c.from("profiles").select("*").eq("id", id).maybeSingle()),
        Promise.resolve(c.from("direct_messages").select("*").or("sender_id.eq." + id + ",recipient_id.eq." + id).order("created_at", { ascending: true }).limit(5000)),
        Promise.resolve(c.from("global_messages").select("*").eq("sender_id", id).order("created_at", { ascending: true }).limit(5000)),
        Promise.resolve(c.from("bans").select("kind, reason, expires_at, created_at, lifted_at").eq("user_id", id))
      ]).then(function (r) {
        var out = {
          exported_at: new Date().toISOString(),
          profile: (r[0] && r[0].data) || null,
          direct_and_group_messages: (r[1] && r[1].data) || [],
          channel_messages_you_sent: (r[2] && r[2].data) || [],
          bans: (r[3] && !r[3].error && r[3].data) || []
        };
        var blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "bunni-my-data.json";
        document.body.appendChild(a); a.click(); a.remove();
        say("Downloaded " + (out.direct_and_group_messages.length + out.channel_messages_you_sent.length) + " messages.", true);
      }).catch(function () { say("Couldn't collect your data right now."); });
    });
  }

  window.BunniProfile = { get: get, save: save, setPicture: setPicture, renderEditor: renderEditor, renderChatPrefs: renderChatPrefs, renderSecurity: renderSecurity, avatarHTML: avatarHTML, onChange: function (fn) { listeners.push(fn); } };
  if (user()) pull();
})();
