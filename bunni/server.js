// Bunni server: one Node process that serves Bunni's files AND the proxy's Wisp endpoint.
//
//   http(s)://your-site/          -> Bunni (index.html, css/, js/, fonts/ ...)
//   http(s)://your-site/sj/...    -> pinned proxy files copied from node_modules (scripts/copy-vendor.js)
//   http(s)://your-site/sw.js     -> the proxy's service worker
//   ws(s)://your-site/wisp/       -> Wisp server (the browser's libcurl/epoxy transport talks to this)
//
// The browser does the TLS itself (libcurl / epoxy run inside the page), so this server only
// relays encrypted TCP bytes; it never sees page contents, cookies or passwords.
//
// Settings (environment variables, all optional):
//   PORT=8080                 port to listen on (hosts like Render/Railway/Fly set this for you)
//   HOST=0.0.0.0              address to listen on
//   ALLOWED_ORIGINS=          extra comma-separated origins allowed to open /wisp/
//                             (your own site's origin is always allowed)
//   TRUST_PROXY=1             set this when you run behind a host's proxy (Render, Railway, Fly,
//                             Cloudflare...) so per-visitor limits use the real visitor address
//   MAX_WS_PER_IP=12          open /wisp/ connections allowed per visitor address
//   BLOCKED_HOSTS=            extra comma-separated hostnames the proxy must refuse (and subdomains)
//   WISP_LOG=WARN             DEBUG | INFO | WARN | ERROR | NONE (INFO logs every visitor IP)

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { server as wisp, logging } from "@mercuryworkshop/wisp-js/server";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = +(process.env.PORT || 8080);
const HOST = process.env.HOST || "0.0.0.0";
const TRUST_PROXY = process.env.TRUST_PROXY === "1";
const MAX_WS_PER_IP = +(process.env.MAX_WS_PER_IP || 12);
const EXTRA_ORIGINS = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
const BLOCKED = (process.env.BLOCKED_HOSTS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

/* ---------------- Wisp (the proxy's network relay) ---------------- */
logging.set_level(logging[(process.env.WISP_LOG || "WARN").toUpperCase()] ?? logging.WARN);
Object.assign(wisp.options, {
  allow_udp_streams: false,          // web pages only need TCP
  allow_private_ips: false,          // never reach 10.x / 192.168.x / cloud metadata etc.
  allow_loopback_ips: false,         // never reach this machine itself
  allow_direct_ip: true,
  port_whitelist: [80, 443, 8080, 8443], // web ports only: blocks SMTP spam, SSH scanning and so on
  stream_limit_total: 200,           // streams per visitor connection
  parse_real_ip: false, // done in visitorIp() below
  hostname_blacklist: BLOCKED.length
    ? BLOCKED.map((h) => new RegExp("(^|\\.)" + h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$", "i"))
    : null,
});

/* ---------------- static files ---------------- */
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
  ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff", ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8", ".xml": "application/xml",
};
// Only these files/folders are public. server.js, package.json, node_modules, supabase/ ... are not served.
const PUBLIC_FILES = new Set(["/index.html", "/index.xml", "/chat.html", "/favicon.svg", "/robots.txt", "/sw.js"]);
const PUBLIC_DIRS = ["/css/", "/js/", "/fonts/", "/sj/", "/img/", "/images/", "/assets/"];

function isPublic(p) {
  return PUBLIC_FILES.has(p) || PUBLIC_DIRS.some((d) => p.startsWith(d));
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", ...headers });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Method not allowed");
  let p;
  try { p = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { return send(res, 400, "Bad request"); }
  if (p === "/") p = "/index.html";
  if (p === "/healthz") return send(res, 200, "ok");
  if (p.includes("\0") || p.includes("..") || !isPublic(p)) return send(res, 404, "Not found");

  const file = path.join(ROOT, p);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, "Not found");
    const ext = path.extname(file).toLowerCase();
    const headers = {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Length": st.size,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      // pinned, versioned proxy files can be cached; everything else revalidates so updates show up
      "Cache-Control": p.startsWith("/sj/") ? "public, max-age=86400" : "no-cache",
    };
    if (p === "/sw.js") headers["Service-Worker-Allowed"] = "/";
    res.writeHead(200, headers);
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  });
});

/* ---------------- WebSocket upgrade: /wisp/ only ---------------- */
const openPerIp = new Map();

function visitorIp(req) {
  if (TRUST_PROXY) {
    // Fly sets FLY_APP_NAME itself; only there is Fly-Client-IP written by the host (elsewhere it could be faked)
    const fly = process.env.FLY_APP_NAME && req.headers["fly-client-ip"];
    if (fly) return String(fly).trim();
    const xff = req.headers["x-forwarded-for"];
    // the LAST entry is the one added by the host's own proxy; earlier ones can be faked by the client
    if (xff) return String(xff).split(",").pop().trim();
  }
  return req.socket.remoteAddress || "";
}

function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return false; // browsers always send Origin on WebSocket; scripts/bots often don't
  if (EXTRA_ORIGINS.includes(origin)) return true;
  try {
    const host = req.headers["x-forwarded-host"] && TRUST_PROXY ? req.headers["x-forwarded-host"] : req.headers.host;
    return new URL(origin).host === host;
  } catch { return false; }
}

server.on("upgrade", (req, socket, head) => {
  let p = "";
  try { p = new URL(req.url, "http://x").pathname; } catch {}
  if (p !== "/wisp/") return socket.destroy();
  if (!originAllowed(req)) {
    socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    return;
  }
  const ip = visitorIp(req);
  const n = openPerIp.get(ip) || 0;
  if (n >= MAX_WS_PER_IP) {
    socket.end("HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n");
    return;
  }
  openPerIp.set(ip, n + 1);
  socket.once("close", () => {
    const m = (openPerIp.get(ip) || 1) - 1;
    if (m <= 0) openPerIp.delete(ip); else openPerIp.set(ip, m);
  });
  wisp.routeRequest(req, socket, head);
});

server.listen(PORT, HOST, () => {
  if (!fs.existsSync(path.join(ROOT, "sj", "scramjet.js"))) {
    console.warn("bunni: sj/ is missing. Run  npm install  (it copies the proxy files) before starting.");
  }
  console.log(`bunni: http://localhost:${PORT}/  (Wisp at ws://localhost:${PORT}/wisp/)`);
});
