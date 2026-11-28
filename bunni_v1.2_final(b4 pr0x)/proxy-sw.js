/* Bunni service-worker proxy bridge.
 * Intercepts /__bunni_proxy__/<encOrigin>/<path> and relays over WebSocket.
 *
 * PROTOCOL ADAPTER — if itcode.vip expects a different envelope,
 * change encodeReq() and decodeRes() only.
 *
 *  out: { id, type:"fetch", url, method, headers, body }
 *  in : { id, type:"response", status, headers, body, encoding? }
 *       encoding:"base64" for binary; omitted for text
 */

const PREFIX = "/__bunni_proxy__/";
const WSS    = "wss://itcode.vip/api/";

let ws = null;
let seq = 0;
const pending = new Map();

function connect() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
    return Promise.resolve(ws);
  }
  return new Promise((resolve, reject) => {
    const s = new WebSocket(WSS);
    s.binaryType = "arraybuffer";
    s.onopen  = () => { ws = s; resolve(s); };
    s.onerror = (e) => reject(e);
    s.onclose = () => { ws = null; };
    s.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      const p = m && pending.get(m.id);
      if (!p) return;
      pending.delete(m.id);
      p(m);
    };
  });
}

function encodeReq(id, url, init) {
  return JSON.stringify({
    id, type: "fetch", url,
    method: init.method || "GET",
    headers: init.headers || {},
    body: init.body || null
  });
}

async function relay(target, init) {
  const s = await connect();
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, resolve);
    s.send(encodeReq(id, target, init));
    setTimeout(() => {
      if (pending.has(id)) { pending.delete(id); reject(new Error("proxy timeout")); }
    }, 30000);
  });
}

/* decode <encOrigin>/<path> -> absolute target URL */
function resolveTarget(pathname) {
  const after = pathname.slice(PREFIX.length);
  const slash = after.indexOf("/");
  const enc   = slash === -1 ? after : after.slice(0, slash);
  const rest  = slash === -1 ? ""    : after.slice(slash);
  let base;
  try { base = decodeURIComponent(enc); } catch (e) { return null; }
  if (!/^https?:\/\//i.test(base)) return null;
  return rest ? new URL(rest, base).href : base;
}

function toProxy(u, base) {
  if (/^(data:|blob:|javascript:|#|mailto:|tel:)/i.test(u)) return u;
  let abs;
  try { abs = new URL(u, base); } catch (e) { return u; }
  return PREFIX + encodeURIComponent(abs.origin) + abs.pathname + abs.search + abs.hash;
}

function rewriteAttrs(html, base) {
  return html
    .replace(/\b(src|href|action|poster|data-src|formaction)=(["'])([^"']+)\2/gi,
      (m, a, q, u) => a + "=" + q + toProxy(u, base) + q)
    .replace(/\bsrcset=(["'])([^"']+)\1/gi, (m, q, set) =>
      "srcset=" + q + set.split(",").map(p => {
        const [u, d] = p.trim().split(/\s+/);
        return toProxy(u, base) + (d ? " " + d : "");
      }).join(", ") + q)
    .replace(/url\((["']?)([^)"']+)\1\)/gi, (m, q, u) => {
      if (/^(data:|blob:|#)/i.test(u)) return m;
      return "url(" + q + toProxy(u, base) + q + ")";
    });
}

function injectBase(html, base) {
  const tag = '<base href="' + PREFIX + encodeURIComponent(new URL(base).origin) + '/">';
  if (/<head[^>]*>/i.test(html))  return html.replace(/<head[^>]*>/i, m => m + tag);
  if (/<html[^>]*>/i.test(html))  return html.replace(/<html[^>]*>/i, m => m + "<head>" + tag + "</head>");
  return tag + html;
}

function decodeBody(m) {
  if (!m.body) return null;
  if (m.encoding === "base64") {
    const bin = atob(m.body);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return m.body;
}

self.addEventListener("install",  () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const u   = new URL(req.url);
  if (u.origin !== self.location.origin || !u.pathname.startsWith(PREFIX)) return;

  event.respondWith((async () => {
    const target = resolveTarget(u.pathname + u.search);
    if (!target) return new Response("bad proxy url", { status: 400 });

    const init = {
      method: req.method,
      headers: Object.fromEntries(req.headers.entries()),
      body: (req.method === "GET" || req.method === "HEAD") ? null : await req.text()
    };
    /* drop cookies in + out so proxied sites can't clobber our own auth */
    delete init.headers["cookie"];
    init.headers["referer"] = target;

    const m = await relay(target, init);
    if (!m || m.type !== "response") return new Response("proxy error", { status: 502 });

    let body = decodeBody(m);
    const ct = (m.headers && (m.headers["content-type"] || m.headers["Content-Type"])) || "";

    if (typeof body === "string" && /text\/html/i.test(ct)) {
      body = injectBase(body, target);
      body = rewriteAttrs(body, target);
    }

    const headers = new Headers(m.headers || {});
    ["content-length","content-encoding","content-security-policy",
     "content-security-policy-report-only","x-frame-options",
     "clear-site-data","set-cookie"].forEach(h => headers.delete(h));
    headers.set("access-control-allow-origin", "*");

    return new Response(body, { status: m.status || 200, headers });
  })());
});