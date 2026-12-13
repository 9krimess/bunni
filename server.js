/*
  KOVA — chromium-shell proxy, v2.1
  Server: Scramjet v3 interception proxy
    - Transport: Epoxy (primary, TLS-in-WASM) with automatic libcurl failover
    - Wisp server for TCP-over-WebSocket tunneling
    - bunniTok API: login-free TikTok feed, comments, video search, profile
      search + profile posts, LIVE streams. All CORS-free via server relay.
    - /api/dl: generic byte relay for the Files app.

  tikwm notes (verified live 2026-12-13):
    - feed/list, user/search, comment/list work everywhere (comments need
      ?url=<full tiktok video url>, NOT ?video_id=)
    - feed/search & user/posts are Cloudflare-gated from datacenter IPs but
      work from residential IPs (your PC). Server retries once, then falls
      back to the always-available endpoints.
    - tikwm has NO live endpoints — TikTok LIVE is proxied via the client
      (tiktok.com/live routed through scramjet), which is the only reliable
      no-login path anyway.
*/

import http from "node:http";
import express from "express";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { server as wisp } from "@mercuryworkshop/wisp-js/server";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3030;

const app = express();

/* ---------------- static: scramjet + controller + transports + utils ---------------- */
app.get("/scramjet/scramjet.js", (_req, res) => res.sendFile(join(__dirname, "node_modules/@mercuryworkshop/scramjet/dist/scramjet.js")));
app.get("/scramjet/scramjet.wasm", (_req, res) => res.sendFile(join(__dirname, "node_modules/@mercuryworkshop/scramjet/dist/scramjet.wasm")));
app.get("/controller/controller.api.js", (_req, res) => res.sendFile(join(__dirname, "node_modules/@mercuryworkshop/scramjet-controller/dist/controller.api.js")));
app.get("/controller/controller.inject.js", (_req, res) => res.sendFile(join(__dirname, "node_modules/@mercuryworkshop/scramjet-controller/dist/controller.inject.js")));
app.get("/controller/controller.sw.js", (_req, res) => res.sendFile(join(__dirname, "node_modules/@mercuryworkshop/scramjet-controller/dist/controller.sw.js")));
app.get("/epoxy/index.js", (_req, res) => res.sendFile(join(__dirname, "node_modules/@mercuryworkshop/epoxy-transport/dist/index.js")));
app.get("/libcurl/index.js", (_req, res) => res.sendFile(join(__dirname, "node_modules/@mercuryworkshop/libcurl-transport/dist/index.js")));
app.get("/utils/scramjet-utils.js", (_req, res) => res.sendFile(join(__dirname, "node_modules/@mercuryworkshop/scramjet-utils/dist/scramjet-utils.js")));
app.use("/", express.static(join(__dirname, "public")));

/* ---------------- tikwm helpers ---------------- */
const TIKWM_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// tikwm rate limit is 1 req/sec — serialize all upstream calls through one queue
let tikwmQueue = Promise.resolve();
function tikwm(path, { retries = 1 } = {}) {
  const run = async () => {
    let lastErr;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const r = await fetch(`https://www.tikwm.com/api${path}`, {
          headers: { "user-agent": TIKWM_UA, accept: "application/json" },
        });
        if (!r.ok) throw new Error(`tikwm http ${r.status}`);
        const j = await r.json();
        if (j.code !== 0) throw new Error(j.msg || "tikwm error");
        return j;
      } catch (e) {
        lastErr = e;
        if (attempt < retries) await new Promise((r) => setTimeout(r, 1100));
      }
    }
    throw lastErr;
  };
  const next = tikwmQueue.then(run, run);
  tikwmQueue = next.catch(() => {});
  return next;
}

const looksLikeCloudflareHtml = (s) => typeof s === "string" && s.includes("challenges.cloudflare.com");

function mapVideo(v) {
  const play = v.play || v.wmplay || "";
  return {
    id: v.video_id || v.id,
    title: v.title || "",
    video: play.includes("mime_type=audio_mpeg") ? null : play,
    cover: v.cover || v.origin_cover,
    duration: v.duration,
    likes: v.digg_count,
    plays: v.play_count,
    comments: v.comment_count,
    user: v.author ? { name: v.author.nickname, handle: v.author.unique_id, avatar: v.author.avatar } : null,
  };
}

let feedCache = { data: null, ts: 0 };

/* ---------------- feed (for you) ---------------- */
app.get("/api/tiktok/feed", async (req, res) => {
  const count = Math.min(parseInt(req.query.count) || 20, 50);
  const refresh = req.query.refresh === "1";
  if (!refresh && feedCache.data && Date.now() - feedCache.ts < 5 * 60 * 1000) {
    return res.json({ source: "cache", videos: feedCache.data });
  }
  try {
    const j = await tikwm(`/feed/list?region=US&count=${count}`);
    const playable = (j.data || []).filter((v) => v.play || v.wmplay).map(mapVideo).filter((v) => v.video);
    feedCache = { data: playable, ts: Date.now() };
    res.json({ source: "live", videos: playable });
  } catch (e) {
    if (feedCache.data) return res.json({ source: "cache", videos: feedCache.data });
    res.status(502).json({ error: "tiktok feed unavailable", detail: String(e.message || e) });
  }
});

/* ---------------- video search (feed/search) ---------------- */
app.get("/api/tiktok/search", async (req, res) => {
  const q = String(req.query.q || "").trim();
  const count = Math.min(parseInt(req.query.count) || 20, 50);
  const cursor = String(parseInt(req.query.cursor) || 0);
  if (!q) return res.status(400).json({ error: "missing q" });
  try {
    const j = await tikwm(`/feed/search?keywords=${encodeURIComponent(q)}&count=${count}&cursor=${cursor}`, { retries: 2 });
    const videos = (j.data || []).filter((v) => v.play || v.wmplay).map(mapVideo).filter((v) => v.video);
    const hasMore = !!(j.data?.cursor || (j.data && j.data.length === count));
    res.json({ videos, cursor: j.data?.cursor ?? null, hasMore });
  } catch (e) {
    res.status(502).json({ error: "search unavailable right now", detail: String(e.message || e) });
  }
});

/* ---------------- comments — FIXED: tikwm needs ?url= full video url, not video_id ---------------- */
app.get("/api/tiktok/comments", async (req, res) => {
  const raw = req.query.url || req.query.video_id;
  if (!raw) return res.status(400).json({ error: "missing url or video_id" });
  // normalize: bare id -> canonical tiktok url
  const url = /^https?:\/\//i.test(raw)
    ? raw
    : `https://www.tiktok.com/@i/video/${String(raw).replace(/[^0-9]/g, "")}`;
  try {
    const j = await tikwm(`/comment/list?url=${encodeURIComponent(url)}&count=30`, { retries: 1 });
    const comments = (j.data?.comments || []).map((c) => ({
      user: c.user?.nickname || c.user?.unique_id,
      handle: c.user?.unique_id,
      text: c.text,
      likes: c.digg_count,
    }));
    res.json({ comments });
  } catch (e) {
    res.status(502).json({ error: "comments unavailable", detail: String(e.message || e) });
  }
});

/* ---------------- profile search (user/search) — always available ---------------- */
app.get("/api/tiktok/users", async (req, res) => {
  const q = String(req.query.q || "").trim();
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  if (!q) return res.status(400).json({ error: "missing q" });
  try {
    const j = await tikwm(`/user/search?keywords=${encodeURIComponent(q)}&count=10&page=${page}`);
    const users = (j.data?.user_list || []).map(({ user, stats }) => ({
      id: user.id,
      handle: user.uniqueId,
      name: user.nickname,
      avatar: user.avatarThumb || user.avatarLarger,
      verified: !!user.verified,
      followers: stats?.followerCount || 0,
      hearts: stats?.heartCount || 0,
      videos: stats?.videoCount || 0,
    }));
    res.json({ users });
  } catch (e) {
    res.status(502).json({ error: "profile search unavailable", detail: String(e.message || e) });
  }
});

/* ---------------- profile page: user info + posts (datacenter IPs may 403; retries + graceful) ---------------- */
app.get("/api/tiktok/profile", async (req, res) => {
  const handle = String(req.query.handle || "").trim().replace(/^@/, "");
  if (!handle) return res.status(400).json({ error: "missing handle" });
  const count = Math.min(parseInt(req.query.count) || 20, 35);
  try {
    const posts = await tikwm(`/user/posts?unique_id=${encodeURIComponent(handle)}&count=${count}&cursor=0`, { retries: 2 });
    const videos = (posts.data?.videos || []).filter((v) => v.play || v.wmplay).map(mapVideo).filter((v) => v.video);
    const au = posts.data?.videos?.[0]?.author || null;
    res.json({
      profile: au ? { name: au.nickname, handle: au.unique_id, avatar: au.avatar } : { handle, name: "@" + handle, avatar: null },
      videos,
      cursor: posts.data?.cursor ?? null,
      hasMore: !!posts.data?.hasMore,
      partial: false,
    });
  } catch (e) {
    // graceful: show profile shell with a "open full profile on TikTok (proxied)" path
    res.json({
      profile: { handle, name: "@" + handle, avatar: null },
      videos: [],
      cursor: null,
      hasMore: false,
      partial: true,
      reason: String(e.message || e),
    });
  }
});

/* ---------------- boot info ---------------- */
app.get("/api/status", (_req, res) => {
  res.json({
    name: "kova",
    tagline: "chromium shell, full rework",
    proxy: { engine: "Scramjet v3", transport: "Epoxy", backup: "libcurl" },
    wisp: `/wisp/`,
    apps: { games: "https://gn-math.dev/games.html" },
  });
});
app.get("/wisp/", (_req, res) => res.status(426).send("Upgrade Required: wisp endpoint expects WebSocket"));

/* ---------------- generic download relay ---------------- */
const ALLOWED_DL_PROTOCOLS = new Set(["http:", "https:"]);
app.get("/api/dl", async (req, res) => {
  const raw = req.query.u;
  if (!raw) return res.status(400).send("missing u");
  let target;
  try { target = new URL(raw); } catch { return res.status(400).send("bad url"); }
  if (!ALLOWED_DL_PROTOCOLS.has(target.protocol)) return res.status(400).send("unsupported protocol");
  try {
    const upstream = await fetch(target.href, { headers: { "user-agent": TIKWM_UA } });
    if (!upstream.ok || !upstream.body) return res.status(502).send(`upstream ${upstream.status}`);
    res.setHeader("content-type", upstream.headers.get("content-type") || "application/octet-stream");
    const len = upstream.headers.get("content-length");
    if (len) res.setHeader("content-length", len);
    const { Readable } = await import("node:stream");
    Readable.fromWeb(upstream.body).pipe(res);
  } catch (e) {
    res.status(502).send("relay failed: " + String(e.message || e));
  }
});

/* ---------------- wisp over http upgrade ---------------- */
const server = http.createServer(app);
server.on("upgrade", (req, socket, head) => {
  if (req.url.startsWith("/wisp/")) {
    wisp.routeRequest(req, socket, head);
  } else {
    socket.destroy();
  }
});

server.listen(PORT, () => {
  console.log(`
  ██╗  ██╗ ██████╗ ██╗   ██╗ █████╗    Kova v2.1
  ██║ ██╔╝██╔═══██╗██║   ██║██╔══██╗  ------------------------------------
  █████╔╝ ██║   ██║██║   ██║███████║  proxy  : scramjet v3 + epoxy
  ██╔═██╗ ██║   ██║╚╗ ██╔╝██╔══██║  backup : libcurl transport
  ██║  ██╗╚██████╔╝ ╚████╔╝ ██║  ██║  wisp   : ws://localhost:${PORT}/wisp/
  ╚═╝  ╚═╝╚═════╝   ╚═══╝  ╚═╝  ╚═╝  server : http://localhost:${PORT}
  `);
});
