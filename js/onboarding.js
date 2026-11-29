/* ===== Bunni onboarding =====
 * 0 "Let's set you up."  1 theme  2 account  3 language (+ Discord invite) → Finish.
 * Shown once; Settings → "Run setup again" brings it back.
 */
(function () {
  "use strict";

  var CFG = window.BUNNI_CONFIG || {};
  var T = window.BunniI18n.t;
  var $ = function (id) { return document.getElementById(id); };
  var DONE_KEY = "bunni-onboarded";
  var LAST = 3;

  var ob = $("onboarding"), dots = $("ob-dots");
  var backBtn = $("ob-back"), skipBtn = $("ob-skip"), nextBtn = $("ob-next");
  var steps = Array.prototype.slice.call(ob.querySelectorAll(".ob-step"));
  var step = 0, single = false, acctChoice = null;


  /* ---------- step 1: theme ---------- */
  window.BunniTheme.renderPicker($("ob-theme"));

  /* ---------- step 2: account ---------- */
  var authForm = $("ob-auth"), authMsg = $("ob-auth-msg"), authSubmit = $("ob-auth-submit");
  function setAcct(choice) {
    acctChoice = choice;
    Array.prototype.forEach.call($("ob-acct-opts").children, function (b) {
      b.classList.toggle("on", b.getAttribute("data-acct") === choice);
    });
    var form = choice === "login" || choice === "signup";
    authForm.hidden = !form;
    authMsg.textContent = "";
    if (form) {
      $("ob-display-wrap").hidden = choice !== "signup";
      authSubmit.textContent = T(choice);
      $("ob-pass").setAttribute("autocomplete", choice === "signup" ? "new-password" : "current-password");
      setTimeout(function () { $("ob-user").focus(); }, 30);
    }
    if (choice === "guest" || choice === "later") window.BunniAuth.setMode(choice);
    syncFoot();
  }
  Array.prototype.forEach.call($("ob-acct-opts").children, function (b) {
    b.addEventListener("click", function () { setAcct(b.getAttribute("data-acct")); });
  });

  function submitAuth() {
    authMsg.classList.remove("ok");
    authMsg.textContent = "…";
    authSubmit.disabled = true;
    var data = { username: $("ob-user").value, display: $("ob-display").value, email: $("ob-email").value, password: $("ob-pass").value };
    var p = acctChoice === "signup" ? window.BunniAuth.signup(data) : window.BunniAuth.login(data);
    return p.then(function (user) {
      authSubmit.disabled = false;
      if (!user && acctChoice === "signup") {
        authMsg.textContent = "Account created. Now log in.";
        setAcct("login");
        return false;
      }
      authMsg.classList.add("ok");
      authMsg.textContent = T("signed_in_as") + " " + window.BunniAuth.label(user);
      return true;
    }).catch(function (err) {
      authSubmit.disabled = false;
      authMsg.textContent = (err && err.message) || "That didn't work.";
      return false;
    });
  }
  authForm.addEventListener("submit", function (e) {
    e.preventDefault();
    submitAuth().then(function (ok) { if (ok) setTimeout(next, 600); });
  });

  /* ---------- step 3: language + Discord ---------- */
  var langs = $("ob-langs");
  function renderLangs() {
    langs.innerHTML = "";
    window.BunniI18n.LANGS.forEach(function (l) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "lang" + (l.id === window.BunniI18n.get() ? " on" : "");
      b.style.setProperty("--n", langs.children.length);
      b.innerHTML = "<b></b><small></small>";
      b.querySelector("b").textContent = l.native;
      b.querySelector("small").textContent = l.id === "en" ? "Default" : l.name;
      b.addEventListener("click", function () { window.BunniI18n.set(l.id); });
      langs.appendChild(b);
    });
  }
  renderLangs();
  document.addEventListener("bunni-lang", function () {
    renderLangs();
    if (acctChoice === "login" || acctChoice === "signup") authSubmit.textContent = T(acctChoice);
  });
  $("ob-discord").href = CFG.DISCORD_INVITE;

  /* ---------- navigation ---------- */
  function syncFoot() {
    backBtn.style.visibility = (step === 0 || single) ? "hidden" : "visible";
    skipBtn.hidden = !(step === 1 || step === 2);
    var finishing = step === LAST || single;
    nextBtn.setAttribute("data-i18n", finishing ? "finish" : "next");
    nextBtn.textContent = T(finishing ? "finish" : "next");
    dots.style.setProperty("--p", ((step + 1) / (LAST + 1) * 100 * 0.82).toFixed(1) + "%");
    $("ob-step-n").textContent = (step + 1) + " / " + (LAST + 1);
    dots.style.visibility = single ? "hidden" : "visible";
  }

  var card = ob.querySelector(".ob-card");
  function show(n) {
    var back = n < step;
    step = n;
    steps.forEach(function (s) {
      var on = +s.getAttribute("data-step") === n;
      s.hidden = !on;
      if (on) {
        s.classList.remove("ob-in", "ob-back"); void s.offsetWidth;
        s.classList.add("ob-in"); if (back) s.classList.add("ob-back");
      }
    });
    if (window.BunniShapes) {
      var L = window.BunniShapes.list;
      card.style.setProperty("--ob-shape", window.BunniShapes.get(L[n % L.length]));
      card.style.setProperty("--ob-rot", (n * 75) + "deg");
    }
    syncFoot();
  }

  function finish() {
    try { localStorage.setItem(DONE_KEY, "1"); } catch (e) {}
    window.BunniTheme.save();
    if (window.BunniAuth.mode() !== "user" && !acctChoice) window.BunniAuth.setMode("later");
    ob.classList.add("ob-out");
    document.body.classList.remove("ob-open");
    setTimeout(function () { ob.hidden = true; ob.classList.remove("ob-out"); }, 380);
  }

  function next() {
    if (step === 2 && (acctChoice === "login" || acctChoice === "signup") && window.BunniAuth.mode() !== "user") {
      submitAuth().then(function (ok) { if (ok) advance(); });
      return;
    }
    advance();
  }
  function advance() {
    if (single || step >= LAST) return finish();
    show(step + 1);
  }

  nextBtn.addEventListener("click", next);
  backBtn.addEventListener("click", function () { if (step > 0) show(step - 1); });
  skipBtn.addEventListener("click", function () {
    if (step === 2 && window.BunniAuth.mode() !== "user") { acctChoice = "later"; window.BunniAuth.setMode("later"); }
    advance();
  });
  ob.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.tagName !== "INPUT" && e.target.tagName !== "BUTTON" && e.target.tagName !== "A") next();
  });

  function open(n, onlyThis) {
    single = !!onlyThis;
    acctChoice = window.BunniAuth.mode() === "user" ? "user" : null;
    Array.prototype.forEach.call($("ob-acct-opts").children, function (b) { b.classList.remove("on"); });
    authForm.hidden = true;
    window.BunniTheme.renderPicker($("ob-theme"));
    ob.hidden = false;
    document.body.classList.add("ob-open");
    show(n || 0);
    setTimeout(function () { nextBtn.focus(); }, 50);
  }

  /* Setup from the start always opens with the intro trailer: on the first visit, with ?setup,
     and from Settings → "Run setup again". (?nointro or Settings → Motion → Intro turns it off.) */
  function start() {
    if (window.BunniSettings) window.BunniSettings.close();
    if (window.BunniIntro && window.BunniIntro.wanted() && !/[?&]nointro\b/.test(location.search)) window.BunniIntro.play(function () { open(0, false); });
    else open(0, false);
  }

  window.BunniOnboarding = { open: open, start: start };

  var done = false;
  try { done = !!localStorage.getItem(DONE_KEY); } catch (e) {}
  if (!done || /[?&]setup\b/.test(location.search)) start();
})();
