// Builds a static copy of Bunni for hosts that only serve files (ShipStatic, GitHub Pages, ...).
//
//   npm run build:static -- wss://your-relay.example/wisp/
//
// Output: dist-static/  (index.html, chat.html, css/, js/, fonts/, sj/, sw.js, robots.txt, favicon.svg)
// Upload that folder. The relay address is written into dist-static/js/config.js (PROXY_WISP),
// because a static host can't run /wisp/ itself. Run the relay from relay/ on a host that
// supports WebSockets, with ALLOWED_ORIGINS set to the static site's address.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "dist-static");
const relay = (process.argv[2] || process.env.BUNNI_RELAY || "").trim();

function fail(msg) { console.error("bunni build:static: " + msg); process.exit(1); }

if (!relay) fail("give the relay address, e.g.  npm run build:static -- wss://bunni-relay.fly.dev/wisp/");
let u;
try { u = new URL(relay); } catch { fail("not a valid address: " + relay); }
const local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
if (!(u.protocol === "wss:" || (u.protocol === "ws:" && local))) {
  fail("use wss:// (an https site can't open ws:// sockets). ws:// is only allowed for localhost tests.");
}
if (!u.pathname.endsWith("/")) u.pathname += "/";
if (!fs.existsSync(path.join(root, "sj", "scramjet.js"))) fail("sj/ is missing. Run  npm install  first.");

// Same allowlist as server.js: never ship server.js, package.json, node_modules, supabase/, relay/ ...
const FILES = ["index.html", "index.xml", "chat.html", "favicon.svg", "robots.txt", "sw.js"];
const DIRS = ["css", "js", "fonts", "sj", "img", "images", "assets"];
// ShipStatic refuses these extensions (GET https://api.shipstatic.com/limits -> blockedExtensions)
const BLOCKED_EXT = new Set("exe msi dll scr bat cmd com pif deb rpm pkg mpkg dmg iso img cab cpl chm ps1 vbs vbe ws wsf wsc wsh reg jar jnlp apk crx lnk inf hta".split(" "));

fs.rmSync(out, { recursive: true, force: true });
let count = 0, bytes = 0;
function copy(rel) {
  const from = path.join(root, rel);
  if (!fs.existsSync(from)) return;
  const st = fs.statSync(from);
  if (st.isDirectory()) { for (const n of fs.readdirSync(from)) copy(path.join(rel, n)); return; }
  const ext = path.extname(rel).slice(1).toLowerCase();
  if (BLOCKED_EXT.has(ext) || rel.endsWith(".bak")) { console.warn("  skipped " + rel); return; }
  fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true });
  fs.copyFileSync(from, path.join(out, rel));
  count++; bytes += st.size;
}
FILES.forEach(copy);
DIRS.forEach(copy);

const cfgPath = path.join(out, "js", "config.js");
const cfg = fs.readFileSync(cfgPath, "utf8");
const re = /PROXY_WISP:\s*"[^"]*"/;
if (!re.test(cfg)) fail('couldn\'t find PROXY_WISP: "" in js/config.js');
fs.writeFileSync(cfgPath, cfg.replace(re, "PROXY_WISP: " + JSON.stringify(u.href)));

console.log(`bunni: dist-static/ ready (${count} files, ${(bytes / 1048576).toFixed(1)} MB), relay = ${u.href}`);
console.log("  ShipStatic free limits: 500 files, 50 MB total, 20 MB per file.");
if (count > 500 || bytes > 50 * 1048576) console.warn("  WARNING: over ShipStatic's free limits.");
