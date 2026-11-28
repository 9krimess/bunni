# Bunni: built-in proxy changes

Compared with the uploaded `bunni_proxied (1)/bunni_proxy_clean`. Full instructions are in GUIDE.md (published separately).

## New files
| File | What it does |
|---|---|
| `server.js` | One Node process: serves Bunni's files and runs the Wisp relay at `/wisp/`. Checks the Origin header, limits connections per visitor, blocks private/loopback IPs, allows only web ports, no UDP, doesn't log visitor IPs by default. Only Bunni's public files are served (not `server.js`, `package.json`, `node_modules`, `supabase/`). |
| `sw.js` | The proxy's service worker (replaces the missing/broken `/proxy-sw.js`). Only handles `/~/sj/...` addresses. |
| `package.json`, `package-lock.json` | Exact pinned versions: scramjet 2.1.0, scramjet-controller 0.1.0, libcurl-transport 2.0.6 (libcurl.js 0.7.5), epoxy-transport 3.0.2 (epoxy-tls 2.1.20-1), wisp-js 0.5.3. |
| `scripts/copy-vendor.js` | Runs after `npm install`: copies the pinned browser files into `sj/` and writes `sj/versions.json`. |
| `.gitignore` | Leaves `node_modules/` and `sj/` out of git (both are recreated by `npm install`). |

## Changed files
| File | Change |
|---|---|
| `js/proxy.js` | Rewritten. `BunniProxy.ready / attach(iframe) / fetch(url, init) / wrap(url) / decode(href) / status()`. Registers `/sw.js`, removes the old `/proxy-sw.js`, loads Scramjet + the transport from `/sj/`, Wisp = this site's `/wisp/`. |
| `index.html` | Loads `js/proxy.js` (it was never loaded before, so `BunniProxy` didn't exist). |
| `js/config.js` | `PROXY_WSS` (third-party server) removed. Added `PROXY_ENABLED`, `PROXY_TRANSPORT` ("libcurl"), `PROXY_WISP` (blank = own server), `PROXY_FALLBACK_DIRECT`, `PROXY_ENTERTAINMENT`, `PROXY_ICONS`. |
| `js/apps/browser.js` | zaka/jsDelivr embed and `tuff.mydns.se` removed. One proxied frame per tab; address bar, tab title and back/forward follow navigation inside the page. Search uses the chosen engine. |
| `js/apps/music.js` | zaka embed removed. Search JSON goes through `BunniProxy.fetch`; audio and thumbnails use `BunniProxy.wrap`. The "Open on YouTube" link opens in Bunni's Browser. |
| `js/apps/ai.js` | Bunni AI requests (Supabase function / Pollinations) go through `BunniProxy.fetch`. "Open Akash/Carpathian/Duck.ai" opens them in Bunni's Browser (proxied); the side window is labelled as direct. |
| `js/apps/entertainment.js` | zaka embed removed; sources load through `BunniProxy.attach`. Fixed a crash that was already there: `#ent-newtab` doesn't exist in index.html, so `out.href = ...` threw and the frame never loaded. |
| `js/shell.js`, `js/taskbar.js` | YouTube/Discord/custom link shortcuts open in Bunni's Browser (proxied) unless Settings says links open in a new tab. |

## Removed
`findstr` (an empty file, probably left behind by a mistyped cmd command), `js/config.js.bak`, `js/apps/browser.js.bak`, `js/apps/entertainment.js.bak`, `js/apps/music.js.bak`.

## Licences
Scramjet, scramjet-controller, epoxy-transport/epoxy-tls and libcurl-transport are **AGPL-3.0-only**; wisp-js and libcurl.js are LGPL-3.0. If you publish Bunni with these, AGPL generally means the people using your site must be able to get the source of the AGPL parts you serve, including your changes to them. A public repo link in Settings → About is the usual way to do that. This is not legal advice.

## Static hosting update (ShipStatic and other file-only hosts), see PUBLISH.md
| File | Change |
|---|---|
| `scripts/build-static.js` (new) | `npm run build:static -- wss://YOUR-RELAY/wisp/` writes `dist-static/`: only Bunni's public files plus `sj/` and `sw.js`, with `PROXY_WISP` set to your relay. Refuses `ws://` except for localhost, skips extensions ShipStatic blocks, and warns past ShipStatic's free limits. |
| `relay/` (new) | `relay.js`, `package.json`, `package-lock.json`, `Dockerfile`, `fly.toml`. The Wisp relay on its own (only `/wisp/` and `/healthz`). `ALLOWED_ORIGINS` is required: an empty value refuses every connection. Same limits as server.js. |
| `package.json` | New `build:static` script. |
| `scripts/copy-vendor.js`, `js/proxy.js` | The transports are now copied as `sj/libcurl/index.js` and `sj/epoxy/index.js` instead of `.mjs`, because static hosts don't always serve `.mjs` with a JavaScript type. |
| `server.js` | `TRUST_PROXY=1` now reads the visitor address from the host proxy's `X-Forwarded-For` (last entry) or Fly's `Fly-Client-IP`. Before, it only trusted proxies on 127.0.0.1, so on hosted platforms every visitor shared one per-IP limit. |
| `js/config.js` | Comment on `PROXY_WISP` for static hosting. |
| `.gitignore` | Adds `dist-static`. |

## Container hosting (see HOSTS.md)
| File | Change |
|---|---|
| `Dockerfile` (new) | Runs the one-server Bunni (app + `/wisp/`) on container hosts such as Northflank, Fly.io or a VPS. Uses Node 22, `npm ci`, port 8080 and `TRUST_PROXY=1`. |
| `.dockerignore` (new) | Leaves `node_modules`, `sj`, `dist-static`, `relay`, `.git` and zips out of the image. |

## Front page on cdn.jsdelivr.net (index.xml). See JSDELIVR.md
| File | Change |
|---|---|
| `index.xml` (new, generated) | The same page as `index.html`, written as well-formed XHTML. jsDelivr serves `.xml` as `application/xml`, which browsers render; it serves `.html` as `text/plain`. Loads `js/xml-compat.js` first. Don't edit it by hand. |
| `scripts/build-xml.js` (new) + `npm run build:xml` | Regenerates `index.xml` from `index.html`. It adds the XHTML/SVG namespaces, self-closes void tags, escapes text and wraps inline scripts in CDATA. |
| `js/xml-compat.js` (new) | Only does anything in an XML page. `createElement` makes XHTML elements, and `innerHTML`/`insertAdjacentHTML`/`outerHTML` use the HTML parser. `tagName`/`nodeName` come back upper-case. |
| `js/proxy.js` | Works from a sub-folder: the service worker, its scope and the `~/sj/` prefix sit next to the page. On cdn.jsdelivr.net the Scramjet/controller/libcurl/epoxy files load from jsDelivr's pinned npm copies of the same versions (byte-identical, checked), because `sj/` isn't in git. `PROXY_WISP` is required there. `status()` also reports `vendor` and `base`. |
| `sw.js` | Loads `sj/controller.sw.js` relative to itself. It also accepts `?c=` pointing at a same-origin `/npm/@mercuryworkshop/scramjet-controller@x.y.z/dist/controller.sw.js` and nothing else. |
| `js/config.js` | New `PROXY_VENDOR` setting (default "auto"). `PROXY_WISP` comment covers jsDelivr. |
| `server.js` | Also serves `/index.xml`. |
| `scripts/build-static.js` | Copies `index.xml` as well. |
| `package.json` / lock | `build:xml` script. `htmlparser2` 12.0.0 pinned as devDependency (Scramjet already installs it). |
