// Runs sugar locally and forwards AI requests to Nook (browsers can't call Nook directly).
// Put this file next to sugar.html and the games folder, then run:  node server.js
// Open http://localhost:3000  (stop any other server using port 3000 first)
// Key: set NOOK_API_KEY in your environment, or paste it below. This file is never served to the browser.
const http = require("http"), fs = require("fs"), path = require("path");
const KEY = process.env.NOOK_API_KEY || "PASTE_YOUR_NOOK_KEY_HERE";
const PORT = process.env.PORT || 3000, ROOT = __dirname;
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".svg": "image/svg+xml", ".webm": "video/webm", ".mp4": "video/mp4", ".wasm": "application/wasm", ".ico": "image/x-icon", ".woff2": "font/woff2", ".swf": "application/x-shockwave-flash" };
const hits = new Map();
function limited(ip) { const n = Date.now(), a = (hits.get(ip) || []).filter(x => n - x < 60000); a.push(n); hits.set(ip, a); return a.length > 20; }
setInterval(() => { const n = Date.now(); for (const [k, v] of hits) if (!v.some(x => n - x < 60000)) hits.delete(k); }, 60000);
http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname.startsWith("/v1/")) {
    const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
    const deny = (code, msg) => { res.writeHead(code, { "Content-Type": "application/json", "X-Sugar-Proxy": "1" }); res.end(JSON.stringify({ error: { message: msg } })); };
    if (limited(ip)) return deny(429, "Too many requests. Wait a minute and try again.");
    const chunks = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > 100000) return deny(413, "Message too large."); chunks.push(c); }
    const auth = req.headers.authorization || (KEY.startsWith("PASTE_") ? "" : "Bearer " + KEY);
    try {
      const up = await fetch("https://nookaiservices.ridgewoodstem.org" + u.pathname + u.search, { method: req.method, headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}) }, body: req.method === "POST" ? Buffer.concat(chunks) : undefined });
      res.writeHead(up.status, { "Content-Type": up.headers.get("content-type") || "application/json", "Cache-Control": "no-cache", "X-Sugar-Proxy": "1" });
      const rd = up.body.getReader(); for (;;) { const x = await rd.read(); if (x.done) break; res.write(x.value); } res.end();
    } catch (e) { res.writeHead(502, { "Content-Type": "application/json", "X-Sugar-Proxy": "1" }); res.end(JSON.stringify({ error: { message: "Couldn't reach Nook: " + e.message } })); }
    return;
  }
  let p = path.normalize(decodeURIComponent(u.pathname)).replace(/^(\.\.[\/\\])+/, "");
  if (p === "/" || p === "\\") p = "/sugar.html";
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || path.basename(f) === "server.js") { res.writeHead(403); return res.end(); }
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": types[path.extname(f).toLowerCase()] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
}).listen(PORT, () => console.log("sugar running at http://localhost:" + PORT));
