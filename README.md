# Kova v2.1 — chromium-shell proxy

Chromium-style tab strip + omnibox. Real Scramjet v3 interception proxy with
Epoxy transport (TLS-in-WASM) primary, libcurl automatic failover, wisp
tunneling. Every external site routes through the same createFrame path.

## What's in v2.1

- **Settings** (⚙ in toolbar) — 4 themes, accent color, font scale, tab width,
  animation/blur/rounding toggles, new-tab layout, bunniTok region/sound,
  proxy failover toggle, omnibox search engine. Everything applies live.
- **URL sync** — omnibox + tab titles track navigation inside proxied pages
  (UrlWatcherPlugin). Refresh restores your exact tabs, not "back".
- **Code tester** — HTML/CSS/JS editor with live sandboxed preview + console
  capture. (.exe can never run in a web page — browsers can't execute
  binaries; the JS runner is the closest safe equivalent.)
- **bunniTok v3** — For You feed, video search, profile search, TikTok-style
  profile pages, LIVE tab (proxied tiktok.com/live), sound ON by default,
  working comments (fixed: tikwm needs the full video URL), downloads to Files.
- **Games** → gn-math.dev/games.html (proxied). **Meet** → room picker +
  recent rooms, jitsi proxied. **Movies/Music** → daoban.lol / ytify proxied.
- **New tab** — opens a proper new-tab page, not home. Ctrl+T / Ctrl+W.
- Boot dots fixed (ring positioning race), chromium polish + animations.

## Run

```
npm install
npm start        # http://localhost:3030
```

## Notes

- tikwm's feed/search endpoints are Cloudflare-gated from datacenter IPs;
  profile/video search works fine from residential IPs (your PC). Feed,
  profile search, and comments work everywhere.
- daoban.lol is behind Cloudflare — the proxy loads it, but if Cloudflare
  throws an interactive challenge at the iframe, use the proxy's real
  browser-fingerprint (epoxy) and try again; there's no reliable "bypass"
  for a JS challenge in an automated frame.
- Deploy (Northflank etc.): Node service, expose port 3030, HTTPS, forward
  WebSocket upgrades for /wisp/. GitHub >100MB file limit: your repo is well
  under. If you ever hit it, use git-lfs or GitHub Releases.
