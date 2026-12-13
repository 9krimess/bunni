/* kova/public/js/bunnitok.js — vanilla JS, browser
   bunniTok v3: full-screen vertical feed (autoplay + sound-on default per
   settings), working comments (url-based tikwm endpoint), video search,
   profile search with TikTok-style profile pages + grid video tabs, LIVE
   tab that routes tiktok.com/live through the scramjet proxy. */

function fmtN(n) {
  n = Number(n) || 0;
  if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return String(n);
}

function tokVideoUrl(v) {
  return v.video ? `/api/dl?u=${encodeURIComponent(v.video)}` : "";
}

/* ---------------- shell with tabs: For You / Search / Lives ---------------- */
async function renderBunniTok(pane) {
  const s = KovaSettings.data;
  pane.innerHTML = `
    <div class="tok-shell">
      <div class="tok-topbar">
        <div class="tok-brand"><img src="/assets/kova-mark.png">bunniTok</div>
        <div class="tok-search">
          <input id="tok-q" placeholder="Search videos or @profiles…" autocomplete="off" spellcheck="false">
        </div>
        <div class="tok-tabs">
          <button class="tok-tab active" data-view="foryou">For You</button>
          <button class="tok-tab" data-view="search">Search</button>
          <button class="tok-tab" data-view="lives">LIVE</button>
        </div>
      </div>
      <div class="tok-body" id="tok-body"></div>
    </div>`;

  const body = pane.querySelector("#tok-body");
  pane.querySelectorAll(".tok-tab").forEach((b) => {
    b.onclick = () => {
      pane.querySelectorAll(".tok-tab").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      const v = b.dataset.view;
      if (v === "foryou") loadForYou(body);
      if (v === "search") loadSearch(body, "");
      if (v === "lives") loadLives(body);
    };
  });
  pane.querySelector("#tok-q").addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const q = e.target.value.trim();
    pane.querySelector('[data-view="search"]').click();
    loadSearch(body, q);
  });

  loadForYou(body);
}

async function loadForYou(body) {
  const s = KovaSettings.data;
  body.innerHTML = `<div class="tfeed" id="tfeed"><div class="tload">fetching tiktok feed — no login needed…</div></div>`;
  const feed = body.querySelector("#tfeed");
  try {
    const r = await fetch(`/api/tiktok/feed?count=${s.tokCount || 15}`);
    const j = await r.json();
    if (j.error) throw new Error(j.detail || j.error);
    const videos = j.videos || [];
    if (!videos.length) { feed.innerHTML = `<div class="terr">feed came back empty — rate limited, retry in a minute</div>`; return; }
    feed.innerHTML = "";
    videos.forEach((v, i) => feed.appendChild(buildCard(v, i)));
    observeCards(feed);
  } catch (e) {
    feed.innerHTML = `<div class="terr">couldn't reach the tiktok feed<br>${escapeHtml(String(e.message || e))}<br><button id="tretry">Retry</button></div>`;
    feed.querySelector("#tretry").onclick = () => loadForYou(body);
  }
}

/* ---------------- video card (feed + profile grids reuse it) ---------------- */
function buildCard(v, i) {
  const card = document.createElement("div");
  card.className = "tcard";
  card.dataset.id = v.id;
  const vid = tokVideoUrl(v);
  const soundOn = KovaSettings.data.tokSound !== false;
  card.innerHTML = `
    <video src="${vid}" poster="${v.cover || ""}" playsinline ${soundOn ? "" : "muted"} loop preload="${i < 2 ? "auto" : "metadata"}"></video>
    <div class="tcard-tap"></div>
    <div class="tside">
      <button class="tact tlike" data-liked="0">♡<span>${fmtN(v.likes)}</span></button>
      <button class="tact tcomment">💬<span>${fmtN(v.comments)}</span></button>
      <button class="tact tdl">⬇<span>Save</span></button>
      <button class="tact tmute">${soundOn ? "🔊" : "🔇"}</button>
    </div>
    <div class="tmeta">
      ${v.user ? `<img class="tavatar" src="${v.user.avatar || ""}" onerror="this.style.display='none'">` : ""}
      <div>
        <div class="u">${escapeHtml(v.user ? (v.user.name || "@" + v.user.handle) : "tiktok user")}</div>
        <div class="s">@${escapeHtml(v.user?.handle || "unknown")} · ${v.duration || "?"}s · ▶ ${fmtN(v.plays)}</div>
      </div>
    </div>
    ${v.title ? `<div class="ttitle">${escapeHtml(v.title)}</div>` : ""}
    <div class="tcomments" style="display:none"></div>`;

  const video = card.querySelector("video");
  if (!soundOn) video.muted = true;
  card.querySelector(".tcard-tap").onclick = () => { video.paused ? video.play() : video.pause(); };

  const likeBtn = card.querySelector(".tlike");
  likeBtn.onclick = () => {
    const liked = likeBtn.dataset.liked === "1";
    likeBtn.dataset.liked = liked ? "0" : "1";
    likeBtn.classList.toggle("on", !liked);
    likeBtn.firstChild.textContent = liked ? "♡" : "♥";
    const span = likeBtn.querySelector("span");
    span.textContent = fmtN((v.likes || 0) + (liked ? 0 : 1));
  };

  const muteBtn = card.querySelector(".tmute");
  muteBtn.onclick = () => {
    video.muted = !video.muted;
    muteBtn.textContent = video.muted ? "🔇" : "🔊";
    if (!video.muted) video.play().catch(() => {});
  };

  // clicking the profile row opens the profile page
  const meta = card.querySelector(".tmeta");
  meta.style.cursor = "pointer";
  meta.onclick = (e) => {
    if (e.target.classList.contains("tavatar")) return;
    if (v.user?.handle) openTokProfile(v.user.handle);
  };
  card.querySelector(".tavatar")?.addEventListener("click", (e) => { e.stopPropagation(); if (v.user?.handle) openTokProfile(v.user.handle); });

  card.querySelector(".tcomment").onclick = () => toggleComments(card, v);
  card.querySelector(".tdl").onclick = (e) => downloadVideo(v, e.currentTarget);
  return card;
}

function observeCards(feed) {
  if (!KovaSettings.data.tokAutoplay) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const video = e.target.querySelector("video");
      if (!video) return;
      if (e.isIntersecting && e.intersectionRatio > 0.6) {
        feed.querySelectorAll("video").forEach((v2) => { if (v2 !== video) v2.pause(); });
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    });
  }, { root: feed, threshold: [0, 0.6, 1] });
  feed.querySelectorAll(".tcard").forEach((c) => io.observe(c));
}

/* ---------------- comments — now uses the fixed url-based endpoint ---------------- */
async function toggleComments(card, v) {
  const box = card.querySelector(".tcomments");
  if (box.style.display !== "none") { box.style.display = "none"; return; }
  box.style.display = "block";
  box.innerHTML = `<div class="tcload">loading comments…</div>`;
  try {
    const r = await fetch(`/api/tiktok/comments?url=${encodeURIComponent(`https://www.tiktok.com/@${v.user?.handle || "i"}/video/${v.id}`)}`);
    const j = await r.json();
    if (j.error || !j.comments?.length) { box.innerHTML = `<div class="tcload">no comments</div>`; return; }
    box.innerHTML = j.comments.slice(0, 15).map((c) => `
      <div class="tcrow"><b>${escapeHtml(c.user || "user")}</b> ${escapeHtml(c.text || "")}
      <span class="tcheart">♥ ${fmtN(c.likes || 0)}</span></div>`).join("");
  } catch (e) {
    box.innerHTML = `<div class="tcload">comment fetch failed</div>`;
  }
}

/* ---------------- search: videos + profiles ---------------- */
async function loadSearch(body, q) {
  body.innerHTML = `
    <div class="tok-searchpage">
      <div class="tok-sbar">
        <input id="tok-sq" placeholder="Search videos or profiles…" value="${escapeHtml(q || "")}" autocomplete="off">
      </div>
      <div class="tok-seg">
        <button class="tok-segbtn active" data-seg="videos">Videos</button>
        <button class="tok-segbtn" data-seg="users">Profiles</button>
      </div>
      <div id="tok-sresults" class="tok-sresults"><div class="tcload">type something and press Enter — videos and profiles both search</div></div>
    </div>`;

  const input = body.querySelector("#tok-sq");
  const results = body.querySelector("#tok-sresults");
  let seg = "videos";

  const segBtns = body.querySelectorAll(".tok-segbtn");
  segBtns.forEach((b) => b.onclick = () => {
    segBtns.forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    seg = b.dataset.seg;
    if (input.value.trim()) runSearch();
  });

  async function runSearch() {
    const query = input.value.trim();
    if (!query) return;
    results.innerHTML = `<div class="tcload">searching ${seg}…</div>`;
    if (seg === "videos") {
      try {
        const r = await fetch(`/api/tiktok/search?q=${encodeURIComponent(query)}&count=24`);
        const j = await r.json();
        if (j.error) throw new Error(j.detail || j.error);
        if (!j.videos?.length) { results.innerHTML = `<div class="tcload">no videos found — or tikwm search is Cloudflare-blocked on this host (works from home IPs)</div>`; return; }
        results.innerHTML = `<div class="tok-vgrid"></div>`;
        const grid = results.querySelector(".tok-vgrid");
        j.videos.forEach((v) => grid.appendChild(buildSearchCard(v)));
      } catch (e) {
        results.innerHTML = `<div class="tcload">search failed: ${escapeHtml(String(e.message || e))}</div>`;
      }
    } else {
      try {
        const r = await fetch(`/api/tiktok/users?q=${encodeURIComponent(query)}`);
        const j = await r.json();
        if (j.error) throw new Error(j.detail || j.error);
        if (!j.users?.length) { results.innerHTML = `<div class="tcload">no profiles found</div>`; return; }
        results.innerHTML = `<div class="tok-ugrid"></div>`;
        const grid = results.querySelector(".tok-ugrid");
        j.users.forEach((u) => {
          const el = document.createElement("div");
          el.className = "tok-user";
          el.innerHTML = `
            <img src="${u.avatar || ""}" onerror="this.style.visibility='hidden'">
            <div class="tok-umeta">
              <div class="tok-uname">${escapeHtml(u.name)}${u.verified ? ' <span class="tok-verif">✔</span>' : ""}</div>
              <div class="tok-uhandle">@${escapeHtml(u.handle)}</div>
              <div class="tok-ustats">${fmtN(u.followers)} followers · ${fmtN(u.hearts)} hearts · ${u.videos} videos</div>
            </div>
            <button class="tok-uview">View</button>`;
          el.querySelector(".tok-uview").onclick = () => openTokProfile(u.handle);
          grid.appendChild(el);
        });
      } catch (e) {
        results.innerHTML = `<div class="tcload">profile search failed: ${escapeHtml(String(e.message || e))}</div>`;
      }
    }
  }

  input.addEventListener("keydown", (e) => { if (e.key === "Enter") runSearch(); });
  input.focus();
  if (q) runSearch();
}

function buildSearchCard(v) {
  const el = document.createElement("div");
  el.className = "tok-vcard";
  const vid = tokVideoUrl(v);
  el.innerHTML = `
    <div class="tok-vthumb"><video src="${vid}" poster="${v.cover || ""}" playsinline muted loop preload="none"></video><span class="tok-vdur">${v.duration || "?"}s</span></div>
    <div class="tok-vtitle">${escapeHtml(v.title || "")}</div>
    <div class="tok-vuser">@${escapeHtml(v.user?.handle || "?")} · ♥ ${fmtN(v.likes)}</div>`;
  el.querySelector(".tok-vthumb").onclick = () => {
    const feed = document.createElement("div");
    feed.className = "tfeed tok-single";
    feed.appendChild(buildCard(v, 0));
    const body = el.closest(".tok-body") || el.closest(".tok-shell")?.querySelector("#tok-body");
    if (body) { body.innerHTML = ""; body.appendChild(feed); observeCards(feed); }
  };
  return el;
}

/* ---------------- profile page (tiktok-style) ---------------- */
async function openTokProfile(handle) {
  const tab = tabs.find((t) => t.id === activeTabId);
  tab.title = "@" + handle; tab.icn = "👤"; tab.kind = "app"; tab.appId = "tokprofile";
  const pane = ensurePane(tab);
  renderTabStrip(); persistSession();
  pane.innerHTML = `<div class="tcload" style="padding-top:60px">loading @${escapeHtml(handle)}'s profile…</div>`;

  let data;
  try {
    const r = await fetch(`/api/tiktok/profile?handle=${encodeURIComponent(handle)}`);
    data = await r.json();
  } catch (e) {
    pane.innerHTML = `<div class="terr" style="padding-top:60px">profile load failed: ${escapeHtml(String(e.message || e))}</div>`;
    return;
  }

  const p = data.profile || { handle, name: "@" + handle };
  pane.innerHTML = `
    <div class="tok-profile">
      <div class="tok-phead">
        <button class="tok-back" id="tok-pback">←</button>
        <div class="tok-pbio">
          <img class="tok-pavatar" src="${p.avatar || ""}" onerror="this.style.visibility='hidden'">
          <div class="tok-pinfo">
            <div class="tok-pname">${escapeHtml(p.name || p.handle)} <button class="tok-popen">Open on TikTok ↗</button></div>
            <div class="tok-phandle">@${escapeHtml(handle)}</div>
          </div>
        </div>
      </div>
      <div class="tok-pgrid" id="tok-pgrid"></div>
      ${data.partial ? `<div class="tcload" style="padding:30px;text-align:center">tikwm couldn't serve this profile's posts from this server's IP (Cloudflare).<br>Tap "Open on TikTok ↗" to browse the full profile through the proxy.</div>` : ""}
    </div>`;

  pane.querySelector("#tok-pback").onclick = () => { const a = KOVA_APPS.find((x) => x.id === "bunniTok"); if (a) openApp(a, tab); };
  pane.querySelector(".tok-popen").onclick = () => navigateTab(tab, `https://www.tiktok.com/@${handle}`);
  const grid = pane.querySelector("#tok-pgrid");
  if (data.videos?.length) {
    data.videos.forEach((v) => {
      const el = document.createElement("div");
      el.className = "tok-vcard";
      el.innerHTML = `
        <div class="tok-vthumb"><video src="${tokVideoUrl(v)}" poster="${v.cover || ""}" playsinline muted loop preload="none"></video><span class="tok-vdur">${v.duration || "?"}s</span></div>
        <div class="tok-vtitle">${escapeHtml(v.title || "")}</div>
        <div class="tok-vuser">♥ ${fmtN(v.likes)} · ▶ ${fmtN(v.plays)}</div>`;
      el.querySelector(".tok-vthumb").onclick = () => {
        const feed = document.createElement("div");
        feed.className = "tfeed tok-single";
        data.videos.forEach((vv, i) => feed.appendChild(buildCard(vv, i)));
        feed.insertBefore(buildCard(v, 0), feed.firstChild);
        pane.innerHTML = ""; pane.appendChild(feed);
        observeCards(feed);
      };
      grid.appendChild(el);
    });
  } else if (!data.partial) {
    grid.innerHTML = `<div class="tcload" style="padding:30px">no videos</div>`;
  }
}

/* ---------------- lives: tiktok live, proxied (only reliable no-login path) ---------------- */
function loadLives(body) {
  // tikwm has no live API — route TikTok LIVE through the scramjet proxy.
  const tab = tabs.find((t) => t.id === activeTabId);
  body.innerHTML = `<div class="tcload" style="padding-top:80px">opening TikTok LIVE through the proxy…</div>`;
  navigateTab(tab, "https://www.tiktok.com/live");
}

/* ---------------- downloader ---------------- */
async function downloadVideo(v, btn) {
  if (!v.video) { toast("no direct video url for this clip"); return; }
  const original = btn.innerHTML;
  btn.innerHTML = "⏳<span>Saving</span>";
  btn.disabled = true;
  try {
    const name = `tiktok_${v.user?.handle || "user"}_${v.id}.mp4`;
    await KovaFiles.saveFromUrl(v.video, name, { source: "bunniTok" });
    btn.innerHTML = "✅<span>Saved</span>";
    toast(`saved to Files — ${name}`);
  } catch (e) {
    btn.innerHTML = "⚠<span>Retry</span>";
    toast("download failed: " + (e.message || e));
  } finally {
    btn.disabled = false;
    setTimeout(() => { btn.innerHTML = original; }, 2200);
  }
}

function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
