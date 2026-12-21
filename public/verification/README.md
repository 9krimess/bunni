> Historical Round 1 record. For the current Round 2 checks, see [r2/README.md](r2/README.md).

# Verification — 21 December 2026

This records what ran, not just what compiled. Tests/builds and Chromium ran on
a separate Linux worker. No live site, database or edge function was deployed.

## Install, build and source integrity

| Check | Result |
| --- | --- |
| `npm install` | PASS; lockfile included |
| `npm run check` | PASS; server/bridge/notifications/usage syntax |
| `npm test` | PASS, 10 tests |
| `npm run build` | PASS, 473 modules, Vite 7.3.8 |
| `npm run dev -- --port 5173` | Ran and exercised in Chromium |
| `PORT=4173 npm start` | Ran and exercised in Chromium against built `dist` |
| Official React Bits source hashes | PASS, 16 components / 31 unchanged JSX+CSS files |

Environment: Node **v22.23.5**, npm **11.21.2**. Build logs are included here.
The sole build warning is a nonblocking minified JS chunk over 500 kB
(628.68 kB, gzip 214.35 kB). CSS is 130.59 kB, gzip 26.64 kB.

The genuine component source revision, upstream registry URLs and SHA-256 hashes
are in `../licenses/react-bits-provenance.json`. Eight original inline base64
assets became ordinary files under `public/assets/`.

## Exercised in the browser

The reproducible `tests/browser.mjs` suite passed **13/13 groups**. Start the dev
server, install Playwright Chromium if needed, then run `npm run test:browser`.
It deliberately uses controlled provider/account/speech/media fixtures where
listed below; it never creates accounts or posts chat messages.

- Enter invokes the original real send adapter through FoldSend; pending,
  success and retry reflect the awaited request.
- A fixture SSE response arrives in separate chunks. No TextType is mounted
  for intermediate tokens; the final Markdown is typed once, with bold
  formatting preserved and leaves advancing in order. ThoughtLine follows
  request completion. Geometry checks ensure pinned history cannot cover replies.
- Provider 503, disconnected/no-model and 429/quota explanations use TextType.
  Retry calls the actual send path. Stop aborts the actual in-flight fixture
  HTTP request, rather than merely removing a spinner.
- Real returned token usage updates both browser-local windows; exhausted local
  allowance prevents a new request and displays the animated explanation.
- Settings switches change actual stored settings; a blur range changes the
  computed wallpaper variable; VariableProximity preference survives reload.
- Live TMDB data/artwork loads. Orbit selection, LiquidDrag keyboard/arrows,
  mouse dragging and shared selection were exercised. The actual WebGL canvas
  was asserted visible, not the upstream fallback. Production proxy rendering
  and mobile touch dragging were separately exercised.
- WakeSlider changes a real HTMLAudioElement's `volume` through the original
  player controller, saves it, and receives native volume changes back.
  This uses a local audio fixture, not audible YouTube playback verification.
- SwipeRow archives, lists archived conversations, restores, opens and
  full-swipe deletes real locally saved conversations; persistence was checked.
- VoicePill inserts recognized words for review without sending, finishes,
  releases tracks and cancels back to the original draft. This uses Chromium
  fake microphone input plus a SpeechRecognition fixture, not a real speech
  service or physical microphone.
- BellToggle enables/disables and persists server preferences, requests
  notification permission, and tracks unread records in Sugar's actual schema,
  excluding own/current visible-channel messages. This uses authenticated
  account/API fixtures and headless notification permission; it is not a live
  user login or OS popup delivery test.
- Working hash/direct routes, invalid path/hash 404 and Home recovery work.
  Mobile geometry checks keep voice/send above existing floating corner buttons.

### Existing live AI endpoint — separate from fixtures

One small unmocked final smoke request, “Reply with only OK.”, returned **HTTP
200**, a two-character assistant answer, and **20 actual reported tokens**.
The response visibly typed, ThoughtLine settled, FoldSend reached Sent, and
both meter windows updated to 49,980 / 50,000 and 299,980 / 300,000 in that fresh
browser. These are test-session browser-local balances, **not current shared
Nook balances**. See `live-ai-results.json` and
`screenshots/ai-live-provider-check.png`.

### Production and responsive checks

`npm start` was opened in Chromium on the configured `$PORT`. Home rendered,
unknown paths returned the SPA shell and displayed the custom 404, and its Home
button worked. The real LiquidDrag shader loaded through the production artwork
proxy. Hero Watch options called Sugar's original action and opened its original
player: because the attached site has no configured player URL, its existing
“No player source” explanation appeared. No unauthorized player was invented.

Tablet 768×1024 and mobile 390×844 home/AI/movies/settings rendered without
horizontal document overflow. A CDP touch gesture changed the selected movie;
the captured mid-gesture image shows the genuine LiquidDrag distortion.

A temporary project-root `games/` fixture was served by both dev and production,
then removed. Joshua's actual games folder was not supplied. Opening a catalogue
entry without it displayed **“This game asset was not included” inside the
original game frame**, not Sugar nested recursively. Put the real unchanged
folder in **`public/games/`** before building
(recommended), or retain project-root **`games/`**. See the main README.

## Visual comparison

`screenshots/before-*.png` and `after-*.png` contain the requested seven desktop
pairs: home, AI, movies, music, chat, settings and 404. The baseline is the
unchanged original HTML. It has no custom 404, so that baseline returns Home.
Chat's normal comparison is the original signed-out account prompt; the separate
notification screenshot is explicitly an authenticated fixture.

The pairs were visually reviewed in addition to DOM checks. Original Unbounded
display/Manrope text fonts and 88px desktop home heading size were confirmed.
Intended visible differences are the requested genuine components, movie hero,
AI usage/control additions, snow and custom 404. Original wallpaper, glass,
frame, navigation, catalogues and existing controllers remain.

Two narrow integration clearances prevent the original pinned history from
covering animated replies and the existing mobile floating buttons from
covering the newly added mic/send controls. Upstream component files were not
edited to do this.

## Optional shared-quota backend checks — not deployed

- Deno type-check passed:
  `npx --yes deno check --no-lock --node-modules-dir=auto supabase/functions/swift-function/index.ts`
- SQL migration was executed in a separate PGlite test database. Reservation,
  denial, reconciliation, idempotency, independent resets, expired reservation
  accounting, weekly cap and anon-role execute denial passed.
- These checks do **not** establish deployment to live Supabase or
  multi-process PostgreSQL load/concurrency behavior. The SQL uses row locking,
  but no production stress test was performed.

## Still requires Joshua's environment

- The actual separate games files; they cannot be included without the folder.
- Physical microphone, the browser's real speech-recognition service, and
  notification popup delivery on a real supported device over HTTPS.
- A real signed-in Sugar chat account and live messages/unread behavior.
- Audible live YouTube playback and any configured external movie player.
- Review/configuration/deployment of the optional shared quota SQL/function.
  The site still calls the original live function until Joshua deploys it.
- Nook's exact tokenizer, endpoint and rolling/fixed window policy. The local
  rule is explicitly fixed-from-first-request and editable in `src/usage.mjs`;
  the optional backend uses matching first-request fixed windows. Browser
  storage alone cannot enforce a shared API key's quota.

Other original controllers were retained, not claimed exhaustively end-to-end
tested. External API/service availability can change after this check.
