// Bunni relay: ONLY the Wisp endpoint, for when Bunni's files live on a static host (ShipStatic...).
//
//   wss://your-relay/wisp/   -> Wisp (the page's libcurl/epoxy transport talks to this)
//   https://your-relay/healthz -> "ok"
//
// The browser does the TLS itself, so this relay only passes encrypted TCP bytes along; it never
// sees page contents, cookies or passwords. It does see which hosts are visited and visitor IPs.
//
// Settings (environment variables):
//   ALLOWED_ORIGINS=https://bunni.shipstatic.com   REQUIRED. Comma-separated site addresses allowed
//                             to use this relay (exactly as the browser shows them, no trailing /).
//                             Empty = every connection is refused.
//   PORT=8080                 port to listen on
//   TRUST_PROXY=1             behind a host's proxy (Fly, Render, Cloudflare...): read the visitor
//                             address from Fly-Client-IP / X-Forwarded-For so per-visitor limits work
//   MAX_WS_PER_IP=12          open connections allowed per visitor address
//   BLOCKED_HOSTS=            extra comma-separated hostnames to refuse (and their subdomains)
//   WISP_LOG=WARN             DEBUG | INFO | WARN | ERROR | NONE (INFO logs every visitor IP)
import http from "node:http";
import { server as wisp, logging } from "@mercuryworkshop/wisp-js/server";

const PORT = +(process.env.PORT || 8080);
const HOST = process.env.HOST || "0.0.0.0";
const TRUST_PROXY = process.env.TRUST_PROXY === "1";
const MAX_WS_PER_IP = +(process.env.MAX_WS_PER_IP || 12);
const ORIGINS = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
const BLOCKED = (process.env.BLOCKED_HOSTS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

logging.set_level(logging[(process.env.WISP_LOG || "WARN").toUpperCase()] ?? logging.WARN);
Object.assign(wisp.options, {
  allow_udp_streams: false,
  allow_private_ips: false,
  allow_loopback_ips: false,
  allow_direct_ip: true,
  port_whitelist: [80, 443, 8080, 8443],
  stream_limit_total: 200,
  parse_real_ip: false, // done below in visitorIp()
  hostname_blacklist: BLOCKED.length
    ? BLOCKED.map((h) => new RegExp("(^|\\.)" + h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$", "i"))
    : null,
});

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

const server = http.createServer((req, res) => {
  const p = (req.url || "/").split("?")[0];
  if (p === "/healthz") { res.writeHead(200, { "Content-Type": "text/plain" }); return res.end("ok"); }
  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("Not found");
});

const openPerIp = new Map();
server.on("upgrade", (req, socket, head) => {
  const p = (req.url || "").split("?")[0];
  if (p !== "/wisp/") return socket.destroy();
  const origin = req.headers.origin;
  if (!origin || !ORIGINS.includes(origin)) {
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
  if (!ORIGINS.length) console.warn("bunni-relay: ALLOWED_ORIGINS is empty, so every connection will be refused.");
  console.log(`bunni-relay: ws://localhost:${PORT}/wisp/  allowed origins: ${ORIGINS.join(", ") || "(none)"}`);
});
