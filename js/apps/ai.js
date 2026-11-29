/* ===== Bunni AI =====
 * One app, four choices (switch at the top, or Settings → Browser & apps → AI):
 *   Bunni AI     a chat built into Bunni (answers come from a free AI service, see below)
 *   Akash Chat   chat.akash.network      ┐ these three don't allow other sites to show them
 *   Carpathian   carpathian.ai/chat      │ inside a frame (they send X-Frame-Options /
 *   Duck.ai      duck.ai                 ┘ frame-ancestors), so they open in their own tab
 *   Bunni AI's requests go through Bunni's own proxy transport (BunniProxy.fetch); the other
 *   three open in Bunni's Browser app, which loads them through the same proxy.
 */
(function () {
  "use strict";

  var CFG = window.BUNNI_CONFIG || {}, P = window.BunniPrefs;
  var $ = function (id) { return document.getElementById(id); };
  var root = $("ai-app");
  if (!root) return;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  /* API requests go through the proxy transport when it's on (falls back to a direct request) */
  function pfetch(u, o) {
    return window.BunniProxy ? window.BunniProxy.fetch(u, o) : fetch(u, o);
  }

  /* ---------- Bunni AI's personality and rules ---------- */
  var SYSTEM = [
    "You are Bunni AI, the friendly helper built into Bunni, a hub of apps (music, games, chat, a browser) used mostly by middle and high school students, often on school Chromebooks.",
    "Personality: warm, upbeat, a little playful (an occasional bunny pun is fine, don't overdo it) and always clear. Keep answers short and easy to read: a few sentences or a short list, unless someone asks for more detail. Use simple Markdown (bold, lists, `code`) when it helps.",
    "You help with: schoolwork and studying (explain the idea and walk through the steps so the student learns; for homework, guide them rather than only handing over a finished answer, and don't write whole essays or test answers for them to hand in as their own), writing feedback, coding, general knowledge, creative ideas, and using Bunni (Music, Games, Chat, polls, viCe, Settings).",
    "Rules: keep everything school-appropriate. No sexual content, graphic violence, hate, bullying, or how-tos for drugs, alcohol, vaping, weapons, gambling or dangerous stunts. Don't help anyone get around school web filters, monitoring or security, cheat on tests, hack accounts or break school rules; you may explain in general how web filters work (Bunni's viCe page covers that). Never ask for or encourage sharing personal information (full name, address, school, phone number, passwords).",
    "If someone seems upset or unsafe, or mentions self-harm, answer kindly, encourage them to talk to a trusted adult, and tell them that in the US they can call or text 988 (Suicide & Crisis Lifeline), or contact local emergency services elsewhere. For medical, legal or money questions give general information and suggest a trusted adult or professional.",
    "If you aren't sure, say so instead of making things up. You are an AI, not a person; say so if asked. Politely decline anything that breaks these rules and offer something helpful instead."
  ].join("\n\n");

  var PROVIDERS = {
    bunni: { name: "Bunni AI" },
    akash: { name: "Akash Chat", url: "https://chat.akash.network/", host: "chat.akash.network", shape: "--cookie9",
      blurb: "Free chat with open-source AI models (like Llama, DeepSeek and Qwen), run on the Akash Network's decentralised cloud.",
      facts: ["Free", "Open-source models", "Sign-in for some features"] },
    carpathian: { name: "Carpathian", url: "https://carpathian.ai/chat", host: "carpathian.ai", shape: "--sunny",
      blurb: "An AI chat from Carpathian, hosted on servers the company owns and runs in the United States. No account needed to start.",
      facts: ["Free to start", "US-hosted", "No account needed"] },
    duck: { name: "Duck.ai", url: "https://duck.ai/", host: "duck.ai", shape: "--clover",
      blurb: "DuckDuckGo's private AI chat. Pick from popular models; DuckDuckGo says chats are anonymised and not used to train the models.",
      facts: ["Free", "No account", "Private by DuckDuckGo"] }
  };
  var ORDER = ["bunni", "akash", "carpathian", "duck"];

  var SUGGEST = [
    ["Explain photosynthesis like I'm 12", "--cookie9"],
    ["Quiz me on the 50 US states", "--sunny"],
    ["Help me plan my study week", "--clover"],
    ["Give me a fun fact about bunnies", "--flower8"]
  ];

  /* ---------- state ---------- */
  var KEY = "bunni-ai-chat";
  var msgs = [];
  if (P.get("aiHistory")) { try { msgs = JSON.parse(lsGet(KEY, "[]")) || []; } catch (e) { msgs = []; } }
  var busy = false, waitTimer = 0, ctrl = null;

  function save() { if (P.get("aiHistory")) lsSet(KEY, JSON.stringify(msgs.slice(-40))); }

  var log = $("ai-log"), form = $("ai-form"), input = $("ai-input"), send = $("ai-send"), status = $("ai-status");

  /* ---------- tiny, safe Markdown ---------- */
  function md(text) {
    var blocks = String(text || "").replace(/\r/g, "").split(/```/);
    return blocks.map(function (b, i) {
      if (i % 2) return "<pre><code>" + esc(b.replace(/^[a-z0-9+-]*\n/i, "")) + "</code></pre>";
      var lines = b.split("\n"), out = [], list = "";
      function closeList() { if (list) { out.push("</" + list + ">"); list = ""; } }
      lines.forEach(function (l) {
        var m;
        if ((m = l.match(/^\s*[-*•]\s+(.*)/))) { if (list !== "ul") { closeList(); out.push("<ul>"); list = "ul"; } out.push("<li>" + inline(m[1]) + "</li>"); return; }
        if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== "ol") { closeList(); out.push("<ol>"); list = "ol"; } out.push("<li>" + inline(m[1]) + "</li>"); return; }
        closeList();
        if ((m = l.match(/^#{1,6}\s+(.*)/))) { out.push("<p><b>" + inline(m[1]) + "</b></p>"); return; }
        if (l.trim()) out.push("<p>" + inline(l) + "</p>");
      });
      closeList();
      return out.join("");
    }).join("");
  }
  function inline(s) {
    s = esc(s);
    s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
    s = s.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<i>$2</i>");
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    return s;
  }

  /* ---------- drawing the chat ---------- */
  var BOT = '<span class="ai-av" aria-hidden="true"><span class="mini-logo"><span class="lb-p">(</span><span class="lb-3">3</span></span></span>';
  function empty() {
    return '<div class="ai-hello">' +
      '<div class="ai-hello-shape" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l2 5.6 5.6 2-5.6 2-2 5.6-2-5.6-5.6-2 5.6-2zM19 15l.9 2.3 2.3.9-2.3.9L19 21.4l-.9-2.3-2.3-.9 2.3-.9z"/></svg></div>' +
      "<h3>Hi, I'm Bunni AI</h3>" +
      '<p class="hint">Ask me about homework, ideas, code or anything you\'re curious about.</p>' +
      '<div class="ai-sugs">' + SUGGEST.map(function (s, i) {
        return '<button type="button" class="ai-sug" style="--n:' + i + ";--shape:var(" + s[1] + ')" data-q="' + esc(s[0]) + '"><span class="ai-sug-shape" aria-hidden="true"></span><span>' + esc(s[0]) + "</span></button>";
      }).join("") + "</div></div>";
  }
  function bubble(m, i) {
    if (m.role === "user") return '<div class="ai-msg me" style="--n:' + i + '"><div class="ai-b">' + esc(m.content).replace(/\n/g, "<br>") + "</div></div>";
    return '<div class="ai-msg bot' + (m.err ? " err" : "") + '" style="--n:' + i + '">' + BOT + '<div class="ai-b">' + md(m.content) + "</div></div>";
  }
  function render(animateLast) {
    if (!msgs.length) { log.innerHTML = empty(); return; }
    log.innerHTML = msgs.map(function (m, i) { return bubble(m, 0); }).join("");
    if (animateLast) { var l = log.lastElementChild; if (l) l.classList.add("new"); }
    scrollDown();
  }
  function scrollDown() { log.scrollTop = log.scrollHeight; }
  function thinking(on, text) {
    var t = log.querySelector(".ai-msg.typing");
    if (!on) { if (t) t.remove(); return; }
    if (!t) {
      t = document.createElement("div"); t.className = "ai-msg bot typing new";
      t.innerHTML = BOT + '<div class="ai-b"><span class="ai-dots"><i></i><i></i><i></i></span><small class="ai-wait"></small></div>';
      log.appendChild(t);
    }
    t.querySelector(".ai-wait").textContent = text || "";
    scrollDown();
  }
  function setBusy(b) {
    busy = b;
    root.classList.toggle("ai-busy", b);
    send.setAttribute("aria-label", b ? "Stop" : "Send");
  }

  /* ---------- talking to the AI ---------- */
  var SB_URL = (lsGet("bunni-sb-url", "") || "").trim() || CFG.SUPABASE_URL || "";
  var SB_KEY = (lsGet("bunni-sb-key", "") || "").trim() || CFG.SUPABASE_ANON_KEY || "";
  var backend = CFG.AI_BACKEND || "auto";
  var edgeState = "unknown";
  try { edgeState = backend === "pollinations" ? "no" : (sessionStorage.getItem("bunni-ai-edge") || "unknown"); } catch (e) {}
  function remember(v) { edgeState = v; try { sessionStorage.setItem("bunni-ai-edge", v); } catch (e) {} }

  function history() {
    return msgs.filter(function (m) { return !m.err; }).slice(-12).map(function (m) { return { role: m.role, content: String(m.content).slice(0, 4000) }; });
  }
  function err(code, text, wait) { var e = new Error(text); e.code = code; e.wait = wait || 0; return e; }

  function viaEdge(signal) {
    return pfetch(SB_URL.replace(/\/$/, "") + "/functions/v1/" + (CFG.AI_FUNCTION || "bunni-ai"), {
      method: "POST", signal: signal,
      headers: { "Content-Type": "application/json", apikey: SB_KEY, Authorization: "Bearer " + SB_KEY },
      body: JSON.stringify({ messages: history() })
    }).then(function (r) {
      if (r.status === 404) throw err("noedge", "not set up");
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (r.status === 429) throw err("busy", "busy", +(d.retryAfter || 20));
        if (!r.ok || typeof d.reply !== "string") throw err("down", d.error || ("HTTP " + r.status));
        return d.reply;
      });
    }, function (e) { if (e && e.name === "AbortError") throw e; throw err("noedge", "unreachable"); });
  }
  function viaPollinations(signal) {
    return pfetch(CFG.AI_POLLINATIONS_URL || "https://text.pollinations.ai/openai", {
      method: "POST", signal: signal, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: "openai", private: true, referrer: "bunni", messages: [{ role: "system", content: SYSTEM }].concat(history()) })
    }).then(function (r) {
      return r.text().then(function (t) {
        var d = {}; try { d = JSON.parse(t); } catch (e) {}
        if (r.status === 402 || r.status === 429 || r.status === 503) throw err("busy", "busy", +(r.headers.get("Retry-After") || 0) || 30);
        if (/turnstile/i.test(t)) throw err("local", "local");
        var txt = d && d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content;
        if (!r.ok || typeof txt !== "string") throw err("down", (d.error && (d.error.message || d.error)) || ("HTTP " + r.status));
        return txt;
      });
    }, function (e) { if (e && e.name === "AbortError") throw e; throw err("down", "Couldn't reach the AI service"); });
  }
  function ask(signal) {
    if (edgeState === "no" || !SB_URL) return viaPollinations(signal);
    return viaEdge(signal).then(function (r) { remember("yes"); return r; }, function (e) {
      if (e && e.code === "noedge" && backend !== "supabase") { remember("no"); return viaPollinations(signal); }
      if (e && e.code === "noedge") throw err("down", "The bunni-ai Edge Function isn't set up yet");
      throw e;
    });
  }

  function countdown(sec, done) {
    var left = Math.max(1, Math.round(sec));
    clearInterval(waitTimer);
    thinking(true, "Lots of people are asking right now. Trying again in " + left + " s…");
    waitTimer = setInterval(function () {
      left--;
      if (left <= 0) { clearInterval(waitTimer); waitTimer = 0; thinking(true, ""); done(); return; }
      thinking(true, "Lots of people are asking right now. Trying again in " + left + " s…");
    }, 1000);
  }

  function submit(q) {
    q = (q || "").trim();
    if (!q || busy) return;
    msgs.push({ role: "user", content: q.slice(0, 4000) });
    save(); render(true);
    input.value = ""; grow();
    setBusy(true);
    var tries = 0;
    function go() {
      ctrl = window.AbortController ? new AbortController() : null;
      thinking(true, "");
      ask(ctrl && ctrl.signal).then(function (reply) {
        thinking(false); setBusy(false);
        msgs.push({ role: "assistant", content: (reply || "").trim() || "Hmm, I didn't get an answer that time. Try asking again?" });
        save(); render(true);
      }, function (e) {
        if (e && e.name === "AbortError") return;
        if (e && e.code === "busy" && tries < 2 && e.wait <= 60) { tries++; countdown(e.wait + 1, go); return; }
        thinking(false); setBusy(false);
        var why = e && e.code === "local"
          ? "The free AI service doesn't answer Bunni when it's opened from this computer (localhost). Once Bunni is on a web address (GitHub Pages, Netlify…) it works, or set up the Supabase function (see the notes in js/config.js)."
          : e && e.code === "busy"
          ? "Bunni AI is really busy right now (the free AI service lets each network ask about once every 45 seconds, and at school everyone shares one network). Try again in a minute, or try Duck.ai or Akash Chat from the switch at the top."
          : "Bunni AI couldn't answer (" + esc((e && e.message) || "no connection") + "). Check your connection, or try Duck.ai or Akash Chat from the switch at the top.";
        msgs.push({ role: "assistant", content: why, err: true });
        render(true);
      });
    }
    go();
  }
  function stopAsking() {
    if (!busy) return;
    clearInterval(waitTimer); waitTimer = 0;
    if (ctrl) try { ctrl.abort(); } catch (e) {}
    thinking(false); setBusy(false);
  }

  function grow() { input.style.height = "auto"; input.style.height = Math.min(160, input.scrollHeight) + "px"; }
  input.addEventListener("input", grow);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(input.value); }
  });
  form.addEventListener("submit", function (e) { e.preventDefault(); if (busy) stopAsking(); else submit(input.value); });
  log.addEventListener("click", function (e) {
    var s = e.target.closest(".ai-sug"); if (s) submit(s.getAttribute("data-q"));
  });
  $("ai-new").addEventListener("click", function () {
    stopAsking(); msgs = []; save(); try { localStorage.removeItem(KEY); } catch (e) {} render(); input.focus();
  });

  /* ---------- the other AIs (open in Bunni's Browser app, through the proxy) ---------- */
  var ext = $("ai-ext");
  function renderExt(id) {
    var p = PROVIDERS[id];
    var directUrl = p.url;
    ext.innerHTML =
      '<div class="ai-ext-card" style="--shape:var(' + p.shape + ')">' +
        '<div class="ai-ext-shape" aria-hidden="true"><b>' + esc(p.name.charAt(0)) + "</b></div>" +
        "<h3>" + esc(p.name) + "</h3>" +
        '<p class="ai-ext-host">' + esc(p.host) + "</p>" +
        '<p class="ai-ext-blurb">' + esc(p.blurb) + "</p>" +
        '<div class="ai-ext-facts">' + p.facts.map(function (f) { return "<span>" + esc(f) + "</span>"; }).join("") + "</div>" +
        '<div class="ai-ext-go">' +
          '<a class="btn" id="ai-open" href="' + esc(p.url) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>Open ' + esc(p.name) + "</a>" +
          '<button type="button" class="pill-btn" id="ai-popout">Open in a side window (direct)</button>' +
        "</div>" +
        '<p class="hint ai-ext-why">' + esc(p.name) + " doesn't let other websites show it inside a page, so “Open” loads it in Bunni's Browser through the proxy. The side window opens it directly, without the proxy.</p>" +
      "</div>";
    $("ai-open").addEventListener("click", function (e) {
      if (!window.BunniBrowser || !window.BunniShell) return; /* fall back to the plain link */
      e.preventDefault();
      window.BunniShell.openApp("browser");
      window.BunniBrowser.open(p.url);
    });
    $("ai-popout").addEventListener("click", function () {
      var w = Math.min(520, screen.availWidth / 2 | 0), h = Math.min(800, screen.availHeight - 60);
      var win = window.open(directUrl, "bunni-ai-" + id, "popup=yes,width=" + w + ",height=" + h + ",left=" + (screen.availWidth - w) + ",top=20");
      if (!win) window.open(directUrl, "_blank", "noopener");
    });
  }

  /* ---------- switching provider ---------- */
  var pick = $("ai-pick");
  function show(id) {
    if (!PROVIDERS[id]) id = "bunni";
    Array.prototype.forEach.call(pick.querySelectorAll("[data-ai]"), function (b) {
      var on = b.getAttribute("data-ai") === id; b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false");
    });
    var isB = id === "bunni";
    $("ai-chat").hidden = !isB; ext.hidden = isB; $("ai-new").hidden = !isB;
    if (!isB) renderExt(id);
    (isB ? $("ai-chat") : ext).classList.remove("view-in"); void ext.offsetWidth;
    (isB ? $("ai-chat") : ext).classList.add("view-in");
  }
  pick.addEventListener("click", function (e) {
    var b = e.target.closest("[data-ai]"); if (!b) return;
    P.set("aiProvider", b.getAttribute("data-ai"));
  });
  document.addEventListener("bunni-prefs", function (e) {
    var k = e.detail && e.detail.key;
    if (k === "aiProvider" || k === "*") show(P.get("aiProvider"));
    if (k === "aiHistory" && !P.get("aiHistory")) { try { localStorage.removeItem(KEY); } catch (er) {} }
  });
  document.addEventListener("bunni-ai-cleared", function () { stopAsking(); msgs = []; render(); });
  document.addEventListener("bunni-app-open", function (e) {
    if (e.detail === "ai" && P.get("aiProvider") === "bunni" && !matchMedia("(pointer: coarse)").matches) setTimeout(function () { input.focus(); }, 300);
  });

  render();
  show(P.get("aiProvider"));

  window.BunniAI = {
    providers: PROVIDERS, system: SYSTEM, ask: submit,
    state: function () { return { provider: P.get("aiProvider"), messages: msgs.length, busy: busy, backend: edgeState === "yes" ? "supabase" : (edgeState === "no" ? "pollinations" : "auto") }; }
  };
})();