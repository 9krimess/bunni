# Round 2 verification — 21 December 2026

This is the current revision. `../README.md` and its original logs/screenshots
record the earlier conversion; they are retained as historical evidence.
Everything below ran on a separate Linux worker with real headless Chromium.
No live Northflank, Supabase database/function or preview deployment was changed.

## Final source checks

- `npm install`, `npm run check`, `npm test`: pass, **16/16 unit tests**
  (the original ten plus six capability/performance-policy tests).
- `npm run build`: pass. Vite reports only its nonblocking JavaScript chunk
  size warning (>500 kB); no compile errors.
- `npm run dev`: exercised in Chromium.
- An independent clean delivery directory, with no copied `node_modules`,
  repeats install, build, syntax checks and all 16 unit tests. Its built server
  and dev server are opened in Chromium before the zip is made.
- All **16 official React Bits components / 31 JSX+CSS source files** still
  match the pinned upstream SHA-256 hashes. The lighter constrained-device
  effects are separate wrappers, not changes to the genuine implementations.

See the logs and JSON result files in this folder. Tests use explicit Full mode
when checking the genuine effects, rather than accidentally testing automatic
low-hardware fallbacks.

## Final integrated browser suites

`tests/r2-browser.mjs`: **21/21 groups passed in one complete final run**.
`tests/browser.mjs`: **13/13 existing functional groups passed again on the
same final source**, not just on earlier individual implementations.

At **1440×1000 desktop** and **1366×768 Chromebook-size**:

- Title rests brighter, retains its font/size, and the g fits inside its paint
  box at rest, on hover and with VariableProximity enabled.
- Fresh/working/conversation AI layouts keep history beside the glass chat
  panel, not over its header. Header, messages, allowance strip and composer
  stay inside the panel. Narrower mobile/tablet layouts are separately checked.
- Both full AI and meowity show **Skip typing**; clicking it immediately
  reveals all the response, including bold, code and working link markup.
  The actual TextType speed remains 75ms. Unrevealed Markdown does not leave
  ghost code/list boxes. The footer reserves its space when Skip disappears.
- BellToggle uses a compact frosted surface and persisted per-server on/off
  state instead of the previous inverted white pill.
- The genuine visible LiquidDrag WebGL canvas fills the entire movie hero.
  Mouse dragging, orbit selection, arrows, keyboard, looping, original detail
  action and shared selection through Full/Light switches are exercised.
  Mid-drag screenshots show the actual shader distortion, not a CSS imitation.
- Both Animation performance switches work and survive reload.
- No uncaught browser page errors or horizontal document overflow.

The retained regression suite also re-exercises SSE buffering and Markdown,
FoldSend pending/success/retry, 503/no-model/quota animation, actual request
abort, usage limits, real settings, persisted history archive/restore/delete,
audio volume, recognition cancellation and unread notification accounting.
Those service-specific checks use the fixture boundaries below.

## Constrained-device checks

This is **not a test on a physical managed school Chromebook**.

- Separate Chromium process launched with **GPU, WebGL and WebGL2 disabled**,
  plus **6× CDP CPU throttling**, at both desktop and Chromebook-size.
  Full was requested deliberately; missing WebGL correctly forces Light.
  CSS orb/snow animation current-times advance, the movie background loads
  and swipes with the same selection controls, and the animated readable 404
  returns Home. Nothing relies on a blank failed WebGL canvas.
  Light mode omits Sugar's extra entrance-scale animation to avoid a reproducible
  stale scaled clipping rectangle in Chromium's software compositor; its
  continuous artwork pan/crossfade remain animated.
- Actual `WEBGL_lose_context` on a live canvas switches the integrated app
  safely to Light mode.
- The actual frame sampler was tested with **6× CPU throttling plus a controlled
  80ms requestAnimationFrame delay**. It detects sustained low cadence and
  latches `low-fps`. This controlled-delay test must not be described as proof
  that CPU throttling alone always triggers the threshold.
- Reduced-motion preference selects gently animated fallbacks.
- At **390×844 touch/mobile**, real CDP touch swipes change the hero selection
  in both Full and Light modes, without overlapping Sugar's fixed corner buttons.

Pure unit tests additionally cover hardware hints, foreground frame sampling,
manual preference precedence and invalid stored values. They are unit checks,
not claims of testing real Chromebook hardware.

The policy is automatic by default. A manual Full request overrides soft
hardware/frame hints, but never unavailable/lost WebGL. Low-FPS latches until
reload. Context-loss handling is deliberately conservative; a detached lost
canvas remains unsafe unless restored, and reload re-probes capabilities.
The mode cannot bypass school restrictions that block JavaScript or services
altogether. The React application still requires JavaScript.

## Production and clean-copy browser smoke

`PORT=4173 npm start` serves the built current project. The clean delivery
directory repeats production on its own port and dev on its own port.
At desktop, Chromebook-size, tablet (768×1024) and mobile (390×844):

- Home, direct AI/movie routes, unknown-path SPA fallback, custom 404 and Home
  recovery work.
- AI sends through the existing controller to a controlled provider response;
  Skip preserves formatted content.
- The genuine full-hero liquid shader loads through the same-origin TMDB
  artwork proxy; the arrow changes the selected movie.
- Original Watch options opens the original player. Since the supplied site
  has no configured external player URL, its **“No player source”** explanation
  remains; no replacement player was invented.
- A temporary separate `games/` fixture is served by both dev and production,
  then removed. Opening 2048 without Joshua's actual games tree displays
  **“This game asset was not included” inside the original game frame**, not
  a recursively embedded Sugar app.

## Screenshots and interpretations

`../screenshots-r2/` contains matched `before-*` / `after-*` desktop and
Chromebook-size images for title rest/hover, fresh/working/conversation AI,
meowity typing, server bell, movie hero and Settings performance controls.
Before means the unchanged **Round 1** build Joshua tried, not the original
single-file HTML. Original-HTML seven-page comparisons remain in
`../screenshots/`.

The current pairs were visually reviewed as well as DOM-tested. Screenshots
alone do not establish microphone, notifications or provider functionality.
Mid-gesture hero screenshots intentionally show an in-progress distortion;
the no-WebGL images show settled CSS fallback artwork.

Interpretations of Joshua's short feedback: “like meowity” means its contained
glass header/message/composer structure on the full AI page; Skip was added to
the full AI page as well as his named meowity widget. His brighter-title
feedback overrides the old #b5b5b5 rest colour. His school-device request is the
explicit permission for lighter animated stand-ins only when constrained or
manually selected. Genuine source remains the normal Full path.

## Service boundaries / not re-verified live

- Round 2 AI responses/errors use controlled provider fixtures. The earlier
  conversion's one small unmocked successful endpoint check remains documented
  in `../README.md`; it was **not repeated** and is not fresh Round 2 evidence.
- Speech insertion, cancellation and track cleanup use fake microphone input
  plus a recognition fixture; physical microphone and the real browser speech
  recognition service remain unverified.
- Server preferences/unread schema use authenticated API fixtures and headless
  notification permission; no live account, messages to people or real OS
  notification popup delivery was tested.
- Volume uses a real local HTMLAudioElement fixture through Sugar's original
  controller; audible live YouTube playback remains unverified.
- The separate games files were never supplied. They are not in the zip.
- Optional shared quota SQL/edge function remains undeployed. Its earlier
  standalone checks are historical; source is unchanged in Round 2.
- A real managed Chromebook, school policy/network and Windows physical
  microphone/notification behavior require Joshua's own device check.
