# Sugar — React + Vite

Sugar’s original interface, CSS, icon sprite, wallpapers, navigation, search,
browser, games catalogue, manga, music, chat/account, casino, pet and customization
controllers are retained. React mounts the original shell once and owns the
requested interactive components via portals. This is deliberately an incremental
React conversion, not a redesign or a rewrite of those existing controllers.

## Round 2 — Joshua's preview feedback

- The Sugar title rests in its original icy colour, shines on hover, and has
  enough paint-box depth for the **g** at rest and with VariableProximity.
- The full AI page now uses meowity's contained glass header/messages/composer
  structure. History is an adjacent column on desktop, not an overlay over the
  title; it remains a dismissible drawer on narrow screens. The allowance strip,
  send/voice controls, history rows and notification bell share Sugar's glass.
- Both AI chats have **Skip typing**. The specified 75ms typing speed remains;
  Skip immediately reveals the complete safe Markdown, including links/code.
- LiquidDrag is now the **hero's cinematic background**, not a separate poster
  panel. Drag/swipe exposed artwork to switch movies; orbit, arrows, keyboard,
  looping, title and original movie actions remain synchronized.
- **Settings → Animation performance** has saved Automatic light effects and
  Light effects switches. Automatic is the default. Use Light effects to force
  the lighter path; turning it off requests the full effects. Missing/lost WebGL
  always uses the safe path even when full was requested.

The lighter animated stand-ins are intentional only for constrained devices,
per Joshua's newer feedback. The real unchanged React Bits components remain
the full-effects path. This cannot override school policy that blocks JavaScript,
speech services or external APIs entirely.

## Run

Requires **Node 20.19+** (Node 22 LTS recommended) and npm.

```sh
npm install
npm run dev
```

Production:

```sh
npm run build
npm start
```

`npm start` serves `dist` on `0.0.0.0:$PORT` (default 3000). Unknown Sugar paths
fall back to `index.html`, then Sugar renders the custom 404. Both the existing
`/#ai` style and direct `/ai` routes work; invalid routes do not silently become
Home. Use the 404’s Back to home button to recover.

### Northflank

1. Replace the site source with this project, keeping any existing separate
   `games/` directory (see below).
2. Use Node 22. Build command: `npm install && npm run build`.
3. Start command: `npm start`. Expose the service’s `PORT` HTTP port; the server
   binds to `0.0.0.0`. Keep HTTPS enabled for microphone/notification APIs.
4. Do not configure a second server that bypasses `server.mjs`: its narrow
   `/tmdb-image/` proxy is required for LiquidDrag’s real WebGL textures.

**Where to drop your games folder:** put it at **`public/games/`**, with the
existing subfolders unchanged (for example `public/games/ckv/2048.html` and
`public/games/covers/…`). This exact location works with both `npm run dev` and
`npm run build && npm start`.

**Separate game files:** the attached HTML contains the catalogue, not the
referenced `games/` HTML, covers and supporting files. None have been discarded
from the source. Keep the existing sibling `games/` folder on Northflank: the
production server and Vite also serve a sibling project-root `games/` folder
automatically. Alternatively use `public/games/` before building, or set
`SUGAR_GAMES_DIR` to its absolute path for production. This zip cannot contain game files that
were not supplied; without that folder those individual games remain unavailable.

## What is wired

- **ShinyText + VariableProximity:** the existing title uses both genuine source
  components. Original font family/size/position are inherited (overriding
  VariableProximity’s demo-font default). The title effect has a saved, default-on
  Settings toggle. Existing custom name/font settings still apply.
- **TextType:** every assistant response, including provider errors, no-model,
  stopped-generation and quota explanations, and pet replies. Sugar’s safe original
  Markdown parser still creates paragraphs, bold, links and code. Text leaves
  animate in document order; streamed output is buffered until completion, so
  typing does not restart per token. Already-mounted messages are not retyped by
  new incoming tokens. TextType is non-looping for permanent chat messages.
  Both chats have an instant Skip control without losing Markdown; unrevealed
  Markdown blocks do not render ghost boxes while earlier leaves are typing.
- **Strands:** replaces the gradient orbs inside the original 44px header, 92px
  empty state and 30px avatars. Listening and actual WebAudio mic amplitude drive
  the appropriate orb. No enlarged orb.
- **ThoughtLine:** follows real request/stream completion and collapses afterward.
  Its steps say “Sending your question” / “Receiving the answer”; no fictional
  notes search is claimed.
- **VoicePill:** browser SpeechRecognition/webkitSpeechRecognition inserts speech
  into the existing composer for review, never auto-sends; tap/hold, finish,
  Escape and slide cancellation stop recognition and microphone tracks. The
  waveform uses `reactive="mic"` rather than pretending simulated bars are input.
  Unsupported browsers get a disabled voice control with an explanation.
  Its glass composer clears the existing floating corner buttons.
- **FoldSend:** awaits Sugar’s real existing provider request and shows pending,
  success and retry; Enter uses that same button. Stop generation remains a
  separate working abort control.
- **SwipeRow:** actual saved AI conversations; archive, archived access, restore,
  full-swipe delete and keyboard actions all persist. Archive never deletes data.
- **Movies:** live TMDB movie hero with title, overview, year, rating and original
  detail/watch actions; catalogue/search/filter/detail/trailer/bookmarks remain.
  **OrbitImages** uses real posters, and **LiquidDrag** uses the movies' full
  cinematic backdrops as the hero surface, with real shaders, touch/mouse dragging,
  keyboard, arrows and looping. Selection is shared, including light/full mode
  changes. External orbit selection reinitializes LiquidDrag at that selected
  index; internal slide changes do not reset its renderer. The same-origin
  artwork proxy fixes TMDB CDN CORS for WebGL without replacing the component.
- **BellToggle:** per-server notification preferences, actual unread message
  records, persisted cursors/counts, browser notification permission on enable.
  Sugar’s existing live backend currently exposes one server (Sugar HQ); the
  existing offline local-server interface receives one control per local server.
  Sample messages never generate pretend unread notifications. Unread tracking
  starts from the latest message when first enabled on this browser.
- **WakeSlider:** sends actual volume commands to Sugar’s HTML media or YouTube
  backend; native volume changes feed back into the slider. Preference persists.
- **SquishSwitch:** actual Settings booleans, not ranges, colors, text or selects.
- **PixelSnow:** replaces the falling-leaf code entirely. Wallpaper filters remain;
  snow is behind the UI, pointer-transparent, with 0.28 opacity so wallpaper and
  text are not obscured. Its on/off, density and speed settings persist and
  also control the sparse CSS snow used in light mode.
- **CurvedLoop + FuzzyText:** actual custom 404, styled with Sugar’s existing
  wallpaper/font/colors and a working Home return.

## Animation performance / school devices

`src/effects-mode.js` owns the policy. Automatic light mode is selected for
unavailable WebGL, a lost canvas context, reduced-motion preference, reported
device memory ≤4 GB, reported logical cores ≤2, or sustained frame rate below
28 fps (three two-second foreground windows after a three-second warmup).
Unknown hardware values are not treated as failures. Low-frame-rate detection
latches for the page lifetime to avoid flickering between modes.

The manual preference is `sugar:effects-mode:v1` (`auto`, `light`, `full`). Full
overrides the soft hints, never missing/lost graphics. A graphics-loss latch is
conservative; reloading after graphics recover resets the page's capability
probe. Light mode swaps the heavy snow/orb/fuzzy/title/hero effects for sparse
CSS snow, a gently moving CSS orb/title/404, and a panoramic CSS hero with the
same movie selection controls. Wallpaper settings and snow controls still apply.
No upstream React Bits logic is modified. Reduced-motion uses gentle animation
instead of fast distortion.

Chromium checks include WebGL/GPU disabled and 6× CPU throttling. A real managed
school Chromebook and its specific policies are not available here. JavaScript
must still be allowed to run the React application; school blocks of scripts,
TMDB, speech recognition or notifications cannot be bypassed by a motion mode.

## AI usage / Nook limits

The small expandable AI usage meter shows both **50,000 / five-hour** and
**300,000 / weekly** allowances, remaining tokens and reset times. Sending is
blocked when either local window is exhausted; server quota/rate-limit errors
produce the same animated explanation.

**Do not mistake local usage for shared-key enforcement.** Until the optional
server function below is deployed, the meter counts only this browser’s requests.
It uses returned `usage.total_tokens` (or prompt + completion usage) when present;
otherwise it explicitly labels an approximately-four-characters-per-token
estimate. Other visitors can consume the same key’s quota. Storage can be cleared
or edited, so the client guard is a convenience, not a security boundary.

The old “43,225 / 50,000” and “293,225 / 300,000” screenshot is not seeded as a
fictional current shared balance. The exact provider reset policy is unverified.
Constants and the documented `fixed-from-first-request` window rule are in
`src/usage.mjs`; the optional SQL uses matching first-request fixed windows.

### Optional shared Supabase enforcement — NOT deployed

Included files:

- `supabase/migrations/20261221000000_shared_ai_quota.sql`
- `supabase/functions/swift-function/index.ts`

These are an optional replacement for the currently called edge function. The
site continues to work against the existing live function without this deployment.
**Nothing in this project deploys a function or modifies the live database.**

When you decide to deploy:

1. Review/apply the SQL migration to your own Supabase project.
2. Set edge secrets using Supabase’s secure secret tooling:
   - `UPSTREAM_URL`: your provider’s **OpenAI-compatible chat-completions URL**.
     No Nook endpoint has been guessed.
   - `UPSTREAM_API_KEY`: the upstream AI key, server-side only.
   - `SUGAR_CLIENT_APIKEY`: the existing public client key accepted by your
     current function, if different from Supabase’s anon key.
   - Optional `UPSTREAM_MAX_OUTPUT_TOKENS` (2048), `SUGAR_QUOTA_KEY`
     (`sugar-shared-ai-key`), and comma-separated `SUGAR_ALLOWED_ORIGINS`.
   - Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
3. Deploy `swift-function` with JWT gateway verification disabled **only because
   this function explicitly validates the incoming `apikey` header**, matching
   the existing frontend’s request format.
4. Verify your upstream accepts `max_tokens` and returns OpenAI `choices` and
   preferably `usage`. Adapt the upstream adapter/tokenizer for a different API.

The SQL service-role-only RPCs lock the shared quota row, reserve in-flight
budgets atomically, reconcile actual usage, reject exhausted windows and account
conservatively for expired/unknown requests. No browser receives a service-role
key or upstream key. The server response includes shared remaining/reset data,
which the frontend automatically uses and labels as shared. Missing upstream
usage remains labeled estimated, even on the server.

The replacement deliberately returns complete JSON (the current frontend also
supports SSE). It is a reviewable deployment starting point, not a claim that
Nook's tokenizer/window semantics were independently verified.

## Sources, organization and licenses

All **16** names were found in the official `DavidHDev/react-bits` repository.
No component was omitted; the full-effects path uses the actual implementations.
The explicitly requested light path uses separate wrappers, not modified source.
JS + CSS registry sources are copied
unchanged under `src/components/<Name>/`, pinned to commit
`7fe393495a743d9ffa48665818c5a60ff99b77bc` (2026-12-21).
The supplied props exist in this revision. Integration-only choices above include
TextType `loop={false}`, VoicePill real microphone input, inherited title font,
and translucent background snow.

`licenses/react-bits-provenance.json` records upstream paths, dependencies and
SHA-256 hashes. `licenses/react-bits-LICENSE.md` retains the upstream MIT +
Commons Clause notice. Components are used as part of Sugar, not redistributed
as a component-library product. Original Oneko attribution remains in its source.

```
src/main.jsx           React component wiring / portals
src/MovieHero.jsx      Full-hero liquid artwork / synchronized light fallback
src/effects-mode.js    Saved mode and automatic capability/performance policy
src/LightEffects.jsx   Lightweight animated stand-ins for constrained devices
src/bridge.js          Narrow adapters to Sugar's existing controllers
src/usage.mjs          Editable quotas, token accounting and browser persistence
src/notifications.js   Real unread tracking and notification preferences
src/components/       The 16 official implementations, unchanged
src/legacy/           Preserved Sugar HTML shell and CSS
public/legacy-*.js    Preserved controllers with small integration patches
public/assets/        Extracted original wallpapers, logo and cat sprites
server.mjs            Production HTTP server + SPA/artwork handling
tests/                Unit checks and reproducible real-browser fixture checks
```

Client-side TMDB/YouTube/Supabase/edge-function configuration remains as it was in
the supplied site. Do not put upstream private credentials into frontend files.

## Verification

```sh
npm test
npm run build
# With the dev server running, optionally:
npx playwright install chromium
node tests/browser.mjs
node tests/r2-browser.mjs
```

See `verification/README.md` for exactly what was exercised, fixture boundaries,
build outputs and remaining browser/service limitations. Seven desktop original
and converted page screenshots are supplied alongside the zip.
Round-two before/after evidence at desktop and 1366×768 Chromebook size is in
`verification/screenshots-r2/`; see `verification/r2/README.md` for the new
checks and the distinction between device emulation and a real school device.
