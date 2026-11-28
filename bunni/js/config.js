/* =====================================================================
 * Bunni settings: the one file to edit for links and sources.
 * ===================================================================== */
window.BUNNI_CONFIG = {

  /* Bunni's version, shown in notifications, Settings → About and the About app. */
  VERSION: "1.2",

  /* Update notes. They show in the notification centre (the bell on the taskbar, in the Bunni
   * menu and on the home screen) until someone reads them. Put the newest first; when VERSION
   * changes, the newest notes show up as unread again for everyone. */
  /* Bump this (2, 3, ...) when you add items to the notes below without changing VERSION:
   * the notes show up as unread again for everyone. */
  NOTES_REV: 5,

  UPDATES: [
    { version: "1.2", date: "2026-11-27", title: "Bunni v1.2 is here", items: [
      "Custom wallpaper: upload a picture from your device, or keep using a link. Settings → Appearance → Wallpaper → Image. Bunni shrinks it to fit your screen and keeps it only on this device.",
      "New: AI. Chat with Bunni AI right inside Bunni (homework help, ideas, code), or switch to Akash Chat, Carpathian or Duck.ai, which open in their own tab. It's on the home screen and the taskbar.",
      "New: seasonal effects. Leaves, Halloween candy, turkeys, snow or New Year confetti drift across the home screen depending on the date. Pick one, turn it down, or switch it off in Settings → Appearance → Seasonal effects. Light on Chromebooks.",
      "Music: songs and mixes (Pop, Hip-hop, Chill, Rock, K-pop, Throwbacks) show as soon as you open it. Search for anything and it plays right inside Bunni, no new tabs. Up next queue, and controls on the taskbar so it keeps playing while you use other apps.",
      "Music: fixed “Video player configuration error 153”. Where YouTube's player can't run, songs now play as sound only (audio mode) instead of failing, and songs that block other sites play that way too.",
      "Polls in chat: tap the chart button next to the message box. One or several answers, anonymous if you like, and an end time.",
      "New: viCe, a guide to school web filters like Lightspeed, GoGuardian, Securly and Gaggle: how they work, the controversies and the latest news, with sources.",
      "Much smoother on school Chromebooks: Lite mode switches on by itself on slower devices (no blur, the background holds still, quicker animations). Settings → Motion & animation → Lite mode.",
      "Music and viCe are on the home screen now, and Music, polls and viCe use the same Material You shapes, colours and motion as the rest of Bunni.",
      "Chat is built into Bunni now, restyled in Material You to match your theme and accent.",
      "Chat: group chats no longer vanish when you open them, voice and video calls ring and connect again (with mute, camera and a call timer), and role tags show for owners, admins and mods.",
      "Every emoji is in the picker now (search, categories, skin tones, recents), plus reactions, pinned messages, search in a chat, @mention suggestions, unread badges, online dots and drafts.",
      "Account: status, pronouns, who can DM you, show-online, password change and a download of your chat data.",
      "Safety: report a message, and the owner and admins have a panel plus Bunni Bot commands (!mute, !kick, !ban…). Owners and admins can review messages to keep Bunni safe.",
      "Your profile lives in Settings → Account: profile picture, banner (picture or colour), bio and name colour.",
      "Notifications: update notes and chat messages all land in one place, the bell in the Bunni menu.",
      "A longer Material You intro plays when setup starts, including Run setup again.",
      "Smoother motion: buttons no longer turn square when pressed, shapes morph between rounded shapes, less waiting.",
      "Every home shortcut now gets the same shape behind it on hover.",
      "From earlier: a taskbar, weather for your location, a clock and greeting on the home screen, and 80+ settings."
    ] }
  ],

  /* Calls: servers that help two devices find each other. STUN is free and works on most home
   * networks. Strict networks (some schools, offices, mobile carriers) also need a TURN server;
   * add yours here, e.g. { urls: "turn:turn.example.com:3478", username: "...", credential: "..." } */
  ICE_SERVERS: [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
    { urls: "stun:stun.cloudflare.com:3478" }
  ],

  /* MUSIC SEARCH
   * Optional but most reliable: a free YouTube Data API key (Google Cloud Console → APIs &
   * Services → enable "YouTube Data API v3" → Credentials → API key; restrict it to your
   * site's address). About 100 searches a day for free. Leave "" to use the free public
   * search servers below (no key, but they're run by volunteers and sometimes go down). */
  YOUTUBE_API_KEY: "",
  /* Public search servers, tried in this order (the one that worked last is tried first). */
  MUSIC_PIPED_APIS: ["https://api.piped.private.coffee", "https://pipedapi.ducks.party", "https://pipedapi.kavin.rocks"],
  /* Invidious servers also power "audio mode": when YouTube's video player can't run on the page
   * (YouTube "Error 153": Bunni opened as a file, inside a sandboxed embed like some site builders,
   * or on a host that hides the page address) songs play as sound through these instead.
   * Add more servers here (they need to allow other sites, "CORS"). */
  MUSIC_INVIDIOUS_APIS: ["https://yt.chocolatemoo53.com"],
  /* true = never use YouTube's video player, always play as sound only (lightest on a Chromebook). */
  MUSIC_AUDIO_ONLY: false,

  /* AI APP (Bunni AI)
   * Where Bunni AI gets its answers. Never put a secret AI key in this file: anyone can read it.
   *  "auto"         uses your Supabase Edge Function "bunni-ai" if it exists
   *                 (supabase/functions/bunni-ai/index.ts: the key is stored as a Supabase secret),
   *                 otherwise Pollinations' free AI (no key, no setup, but shared: about one answer
   *                 every 45 seconds per network, so a busy school network will have to wait)
   *  "supabase"     only the Edge Function
   *  "pollinations" only Pollinations */
  AI_BACKEND: "auto",
  AI_FUNCTION: "bunni-ai",
  AI_POLLINATIONS_URL: "https://text.pollinations.ai/openai",

  /* Your Discord invite. */
  DISCORD_INVITE: "https://discord.gg/tz6RCXxXwt",

  /* Where the Discord shortcut on the home screen goes (just Discord itself).
   * The invite above is shown in onboarding, Settings → Community and About. */
  DISCORD_URL: "https://discord.com/app",

  /* Search engine for the Browser app and the home search box. %s = the search words. */
  SEARCH_URL: "https://duckduckgo.com/?q=%s",
  /* BUILT-IN PROXY (js/proxy.js + server.js)
   * Bunni's Browser, Entertainment, Music search/audio and Bunni AI requests go through Bunni's own
   * proxy: Scramjet in the page, the libcurl transport for HTTP + TLS, and a Wisp relay at /wisp/ on
   * the SAME server that serves Bunni (start it with "npm start"). No third-party proxy server and
   * no CDN scripts are involved. A plain static host (GitHub Pages, Netlify drop...) can't run
   * /wisp/: there Browser/Entertainment pages won't load, and music search + AI fall back to
   * direct requests (PROXY_FALLBACK_DIRECT). Use a host that runs "npm start". */
  PROXY_ENABLED: true,
  /* "libcurl" (default) or "epoxy". Both are pinned in package.json and served from /sj/.
   * Keep libcurl: epoxy 2.1.20-1 fails on www.youtube.com with "Http2 ... PROTOCOL_ERROR"
   * (YouTube's ~20 KB of response headers exceed epoxy's ~16 KB HTTP/2 header limit). */
  PROXY_TRANSPORT: "libcurl",
  /* Leave "" to use this site's own /wisp/ (npm start on a Node host).
   * Static hosting (ShipStatic etc.): "npm run build:static -- wss://YOUR-RELAY/wisp/" writes your
   * relay's address here in the dist-static copy. Only point this at a Wisp relay you run (relay/).
   * cdn.jsdelivr.net (index.xml): REQUIRED. Put your own server's address here, e.g.
   * "wss://YOUR-SERVICE.code.run/wisp/", and on that server set ALLOWED_ORIGINS=https://cdn.jsdelivr.net
   * (on your own server, where index.html is served, "" keeps using its own /wisp/). */
  PROXY_WISP: "wss://api.daylit.net/wisp/",
  /* Where the pinned proxy files (Scramjet, controller, libcurl/epoxy) are loaded from:
   * "auto" (default): jsDelivr's npm copies of the exact same versions when the page is on
   * cdn.jsdelivr.net (sj/ isn't in the git repo), otherwise sj/ next to the page. "local" / "jsdelivr" force one. */
  PROXY_VENDOR: "auto",
  /* true: if the proxy can't start, music search and AI requests go out directly instead of failing. */
  PROXY_FALLBACK_DIRECT: true,
  /* false: Entertainment loads its sources directly instead of through the proxy. */
  PROXY_ENTERTAINMENT: true,
  /* Load browser-tab icons and song thumbnails through the proxy as well. */
  PROXY_ICONS: true,

  /* ---------------------------------------------------------------
   * ENTERTAINMENT SOURCES
   * These are filler entries. Replace each "url" with your own site.
   * Every source has one address per category:
   *   movies_tv  - shown when "Movies & TV" is ticked
   *   anime      - shown when "Anime" is ticked
   * Sites load through Bunni's proxy (see BUILT-IN PROXY above), or straight
   * into the frame when PROXY_ENTERTAINMENT is false.
   * --------------------------------------------------------------- */
  ENTERTAINMENT_SOURCES: [
    /* Movies & TV */
    { id: "flixplus", name: "FlixPlus",
      urls: { movies_tv: "https://flixplus.st/", anime: "" } },
    { id: "movy", name: "Movy",
      urls: { movies_tv: "https://movy.sx/", anime: "" } },
    { id: "aethel", name: "Aethel",
      urls: { movies_tv: "https://tethered-rune-6jug5m2.shipstatic.com/", anime: "" } },

    /* Anime */
    { id: "anipm", name: "ani.pm",
      urls: { movies_tv: "", anime: "https://anipm.pk/" } },
    { id: "hianime", name: "HiAnime",
      urls: { movies_tv: "", anime: "https://hianime.tw/" } },
    { id: "animevillage", name: "AnimeVillage",
      urls: { movies_tv: "", anime: "https://www.animevillage.org/" } }
  ],

  /* Categories in the first dropdown (order = menu order). */
  ENTERTAINMENT_CATEGORIES: [
    { id: "movies_tv", label: "Movies & TV" },
    { id: "anime",     label: "Anime" }
  ],

  /* Sites known to refuse being shown inside another page. Only used when the proxy is OFF:
   * then the Browser offers "Open in a new tab" for these instead of showing a blank frame. */
  NO_EMBED_HOSTS: [
    "google.com", "youtube.com", "duckduckgo.com", "discord.com", "discord.gg",
    "github.com", "x.com", "twitter.com", "instagram.com", "facebook.com",
    "reddit.com", "tiktok.com", "amazon.com", "netflix.com", "twitch.tv",
    "wikipedia.org", "music.youtube.com", "spotify.com", "chatgpt.com",
    "chat.akash.network", "carpathian.ai", "duck.ai"
  ],

  /* Supabase project (same one the original Bunni used for chat, accounts and the leaderboard). */
  SUPABASE_URL: "https://efifjrdhzytsykwqqjer.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVmaWZqcmRoenl0c3lrd3FxamVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUwNTQyNTksImV4cCI6MjExMDYzMDI1OX0.UNeakQd1ErhSky7qDdJI9Gq0VZTN167LTOGjjgNYXz8"
};
