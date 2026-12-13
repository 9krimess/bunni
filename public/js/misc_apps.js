/* kova/public/js/misc_apps.js — vanilla JS, browser
   chat/news: local apps. games: now external (gn-math.dev) per user, proxied.
   meet: room picker that opens through the proxy, with fullscreen jitsi. */

function renderChat(pane) {
  pane.innerHTML = `
    <div class="chatwrap">
      <div id="chatlog"></div>
      <div class="chatin"><input id="chatmsg" placeholder="Message…" autocomplete="off"><button id="chatsend">Send</button></div>
    </div>`;
  const log = pane.querySelector("#chatlog");
  function add(text, who) {
    const d = document.createElement("div");
    d.className = "msg " + (who === "me" ? "me" : "bot");
    d.textContent = text;
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
  }
  add("welcome to kova chat", "bot");
  const REPLIES = [
    "noted.", "got it.", "kova's listening.", "sent to nowhere in particular — this is a local placeholder.",
    "no backend wired here yet — pure client-side echo.",
  ];
  pane.querySelector("#chatsend").onclick = send;
  pane.querySelector("#chatmsg").addEventListener("keydown", (e) => { if (e.key === "Enter") send(); });
  function send() {
    const input = pane.querySelector("#chatmsg");
    const v = input.value.trim();
    if (!v) return;
    add(v, "me");
    input.value = "";
    setTimeout(() => add(REPLIES[Math.floor(Math.random() * REPLIES.length)], "bot"), 400);
  }
}

function renderNews(pane) {
  const ITEMS = [
    ["proxy", "kova v2.1 ships", "settings with live-applied themes, url-synced tabs that survive refresh, code tester, bunniTok search + profiles + lives, games via gn-math.dev."],
    ["tiktok", "bunniTok v3", "video search, profile search with tiktok-style pages, LIVE tab through the proxy, sound-on default, working comments."],
    ["chromium", "closer to the real thing", "url watcher keeps the omnibox in sync, refresh restores your exact tabs, catch-escaped-links keeps navigation inside kova."],
  ];
  pane.innerHTML = `<div class="panel"><div class="nlist">${ITEMS.map(([tag, title, body]) => `
    <div class="ncard"><div class="ntag">${tag}</div><h4>${title}</h4><p>${body}</p></div>`).join("")}</div></div>`;
}

/* games now opens gn-math.dev/games.html through the scramjet proxy (user spec) */
function renderGames(pane) {
  const tab = tabs.find((t) => t.id === activeTabId);
  navigateTab(tab, "https://gn-math.dev/games.html");
}

/* meet: room picker first (fixes the glitch — jitsi needs a clean room url,
   random suffix, proxied iframe with camera/mic permissions allowed) */
function renderMeet(pane) {
  pane.innerHTML = `
    <div class="panel meetpage">
      <img src="/assets/kova-mark.png" class="meet-logo">
      <h3>Start or join a meeting</h3>
      <p style="color:var(--dim);font-size:13px;max-width:380px;text-align:center">Type a room name or leave it blank for a random one. Meet opens through the kova proxy with camera + mic enabled.</p>
      <input id="mroom" placeholder="room name (blank = random)" autocomplete="off">
      <button id="mgo">Join</button>
      <div class="meet-rooms" id="mrecent"></div>
    </div>`;
  const recent = JSON.parse(localStorage.getItem("kova-meet-recent") || "[]");
  const recEl = pane.querySelector("#mrecent");
  if (recent.length) {
    recEl.innerHTML = `<div class="meet-rt">recent rooms</div>` + recent.map((r) => `<button class="meet-rroom" data-room="${escapeHtml(r)}">${escapeHtml(r)}</button>`).join("");
    recEl.querySelectorAll(".meet-rroom").forEach((b) => b.onclick = () => joinMeet(b.dataset.room));
  }
  function joinMeet(room) {
    let r = (room || "").trim().replace(/[^a-zA-Z0-9-]/g, "") || "kova-" + Math.random().toString(36).slice(2, 8);
    const updated = [r, ...recent.filter((x) => x !== r)].slice(0, 5);
    localStorage.setItem("kova-meet-recent", JSON.stringify(updated));
    const tab = tabs.find((t) => t.id === activeTabId);
    navigateTab(tab, "https://meet.jit.si/" + r);
  }
  pane.querySelector("#mgo").onclick = () => joinMeet(pane.querySelector("#mroom").value);
  pane.querySelector("#mroom").addEventListener("keydown", (e) => { if (e.key === "Enter") joinMeet(e.target.value); });
  pane.querySelector("#mroom").focus();
}
