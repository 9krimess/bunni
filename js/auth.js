/* ===== Bunni accounts =====
 * Same Supabase project and the same sign-in rules as the original Bunni chat:
 * a unique @username, optional email (falls back to <username>@bunni.app),
 * and a row in `profiles`. Also exposes window.BunniSupabase / BunniCurrentUser,
 * which the built-in games use for the shared leaderboard.
 */
(function () {
  "use strict";

  var CFG = window.BUNNI_CONFIG || {};
  var listeners = [];
  var MODE_KEY = "bunni-account-mode"; /* "user" | "guest" | "later" */

  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var url = (lsGet("bunni-sb-url", "") || "").trim() || CFG.SUPABASE_URL;
  var key = (lsGet("bunni-sb-key", "") || "").trim() || CFG.SUPABASE_ANON_KEY;

  var sb = null;
  if (window.supabase && typeof window.supabase.createClient === "function") {
    try { sb = window.supabase.createClient(url, key); } catch (e) { sb = null; }
  }
  window.BunniSupabase = sb;
  window.BunniCurrentUser = null;

  function emit() {
    listeners.forEach(function (fn) { try { fn(window.BunniCurrentUser); } catch (e) {} });
  }
  function setUser(u) {
    window.BunniCurrentUser = u || null;
    if (u) lsSet(MODE_KEY, "user");
    emit();
  }

  if (sb) {
    sb.auth.getSession().then(function (res) {
      setUser(res && res.data && res.data.session ? res.data.session.user : null);
    }).catch(function () { setUser(null); });
    sb.auth.onAuthStateChange(function (_e, session) { setUser(session ? session.user : null); });
  }

  function clean(v) { return (v || "").trim().replace(/^@+/, "").toLowerCase(); }
  function synthetic(u) { return u + "@bunni.app"; }

  function login(opts) {
    if (!sb) return Promise.reject(new Error("Accounts are offline right now (Supabase did not load)."));
    var email = (opts.email || "").trim(), uname = clean(opts.username);
    if (!email && !uname) return Promise.reject(new Error("Enter your @username or your email."));
    return sb.auth.signInWithPassword({ email: email || synthetic(uname), password: opts.password || "" })
      .then(function (res) {
        if (res && res.error) throw res.error;
        return res.data && res.data.user;
      });
  }

  function signup(opts) {
    if (!sb) return Promise.reject(new Error("Accounts are offline right now (Supabase did not load)."));
    var email = (opts.email || "").trim(), uname = clean(opts.username), dname = (opts.display || "").trim() || uname;
    if (!/^[a-z0-9_]{3,20}$/.test(uname)) return Promise.reject(new Error("Username must be 3–20 letters, numbers or underscores."));
    if ((opts.password || "").length < 6) return Promise.reject(new Error("Password needs at least 6 characters."));
    return sb.from("profiles").select("id").ilike("username", uname).maybeSingle().then(function (check) {
      if (check && check.data) throw new Error("@" + uname + " is already taken.");
      return sb.auth.signUp({
        email: email || synthetic(uname),
        password: opts.password,
        options: { data: { username: uname, display_name: dname, has_custom_email: !!email } }
      });
    }).then(function (up) {
      if (up && up.error) throw up.error;
      var user = up && up.data && up.data.user;
      if (!user) return null;
      return sb.from("profiles").upsert({ id: user.id, username: uname, display_name: dname, email: email || null }, { onConflict: "id" })
        .then(function () { return user; });
    });
  }

  function signOut() {
    lsSet(MODE_KEY, "later");
    if (sb) return sb.auth.signOut();
    setUser(null);
    return Promise.resolve();
  }

  function label(u) {
    u = u || window.BunniCurrentUser;
    if (!u) return "";
    var m = u.user_metadata || {};
    return "@" + (m.username || String(u.email || "").split("@")[0]);
  }

  window.BunniAuth = {
    login: login, signup: signup, signOut: signOut, label: label,
    mode: function () { return window.BunniCurrentUser ? "user" : lsGet(MODE_KEY, "later"); },
    setMode: function (m) { lsSet(MODE_KEY, m); emit(); },
    onChange: function (fn) { listeners.push(fn); },
    available: !!sb
  };
})();
