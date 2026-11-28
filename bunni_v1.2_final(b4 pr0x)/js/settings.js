/* ===== Bunni Settings =====
 * A full-height Material You sheet: section list on the left, settings on the right,
 * and a search box that looks through every setting at once.
 * Values are stored by BunniPrefs (js/prefs.js). To add a setting: add its default
 * in prefs.js, then a row below.
 */
(function () {
  "use strict";

  var P = window.BunniPrefs, T = window.BunniI18n.t, CFG = window.BUNNI_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function ico(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>"; }
  var SI = {
    appearance: ico('<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.9 1.2-1.8-.5-1.1.2-2.2 1.4-2.2H17a4 4 0 0 0 4-4c0-5-4-10-9-10z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="11" cy="7" r="1.2"/><circle cx="15.5" cy="8" r="1.2"/>'),
    home: ico('<path d="M4 11l8-7 8 7v8.5a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 19.5z"/><path d="M9 21v-6h6v6"/>'),
    taskbar: ico('<rect x="3" y="15" width="18" height="5" rx="2.5"/><path d="M7 17.5h.01M11 17.5h.01M15 17.5h.01"/><path d="M5 11h14" opacity=".45"/>'),
    location: ico('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
    motion: ico('<path d="M4 17c3-8 6-8 8-4s5 4 8-4"/><circle cx="20" cy="9" r="1.4"/>'),
    apps: ico('<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="3.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="3.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>'),
    language: ico('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9S14.6 18.4 12 21c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>'),
    accessibility: ico('<circle cx="12" cy="4.5" r="1.8"/><path d="M5 8.5l7 1.5 7-1.5M12 10v4.5l-3 6M12 14.5l3 6"/>'),
    account: ico('<circle cx="12" cy="8.5" r="4"/><path d="M4 20.5c1.4-3.6 4.4-5.5 8-5.5s6.6 1.9 8 5.5"/>'),
    keyboard: ico('<rect x="2.5" y="6" width="19" height="12" rx="3"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7.5 14h9"/>'),
    data: ico('<path d="M12 3l7 3v5.5c0 4.4-3 8-7 9.5-4-1.5-7-5.1-7-9.5V6z"/><path d="M9 12l2 2 4-4"/>'),
    about: ico('<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r="1" fill="currentColor"/>'),
    admin: ico('<path d="M12 3l7 3v5.5c0 4.4-3 8-7 9.5-4-1.5-7-5.1-7-9.5V6z"/><path d="M9 12l2 2 4-4"/>'),
    notifications: ico('<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/>')
  };

  var APP_NAMES = function () { return (window.BunniTaskbarApps || []).map(function (id) { return [id, T(id)]; }); };

  /* ---------- the settings themselves ---------- */
  var SECTIONS = [
    { id: "appearance", name: "Appearance", sub: "Theme, colour, shapes, wallpaper, seasonal", groups: [
      { title: "Theme", rows: [
        { type: "custom", label: "Dark or light, and accent colour", search: "theme dark light accent colour color custom", render: function (h) { window.BunniTheme.renderPicker(h); } },
        { type: "switch", k: "followSystem", label: "Match my device", sub: "Switch between dark and light with your device's setting" }
      ] },
      { title: "Colour", rows: [
        { type: "seg", k: "contrast", label: "Contrast", opts: [["standard", "Standard"], ["medium", "Medium"], ["high", "High"]] },
        { type: "seg", k: "tileStyle", label: "Shortcut colours", opts: [["colourful", "Colourful"], ["tonal", "Tonal"], ["mono", "Mono"]] },
        { type: "switch", k: "glass", label: "Frosted glass", sub: "Blur behind the taskbar, pop-ups and the setup card" }
      ] },
      { title: "Shape & text", rows: [
        { type: "seg", k: "shape", label: "Corner style", opts: [["sharp", "Sharp"], ["round", "Rounded"], ["extra", "Extra round"]] },
        { type: "slider", k: "textSize", label: "Text size", min: 85, max: 130, step: 5, unit: "%" },
        { type: "select", k: "font", label: "Font", opts: [["nunito", "Nunito (Bunni)"], ["system", "System"], ["serif", "Serif"], ["mono", "Monospace"]] },
        { type: "switch", k: "displayHeadings", label: "Bubbly headings", sub: "Use the Lilita One logo font for titles" }
      ] },
      { title: "Wallpaper", rows: [
        { type: "seg", k: "wallpaper", label: "Background", opts: [["shapes", "Shapes"], ["mesh", "Gradient"], ["dots", "Dots"], ["plain", "Plain"], ["image", "Image"]] },
        { type: "seg", k: "wallpaperSrc", label: "Picture from", sub: "A link to a picture online, or one from this device", opts: [["url", "Link"], ["upload", "Upload"]], when: function () { return P.get("wallpaper") === "image"; } },
        { type: "text", k: "wallpaperUrl", label: "Image address", sub: "Paste a link to a picture", ph: "https://…/picture.jpg", when: function () { return P.get("wallpaper") === "image" && P.get("wallpaperSrc") !== "upload"; } },
        { type: "custom", label: "Your picture", sub: "JPG, PNG, WebP or GIF up to 30 MB. Bunni shrinks it to fit your screen and keeps it only on this device.", search: "wallpaper upload picture photo image file background custom device", when: function () { return P.get("wallpaper") === "image" && P.get("wallpaperSrc") === "upload"; }, render: wallUpload },
        { type: "switch", k: "bgSpin", label: "Spinning shapes", sub: "Slowly rotate the background shapes" }
      ] },
      { title: "Seasonal effects", rows: [
        { type: "select", k: "fx", label: "Falling across the screen", sub: "Auto picks by the date: leaves in autumn, Halloween candy in late October, turkeys around Thanksgiving, snow in winter, confetti at New Year", opts: [["auto", "Auto (by date)"], ["leaves", "Falling leaves"], ["snow", "Snow"], ["turkey", "Turkeys"], ["halloween", "Halloween candy"], ["newyear", "New Year confetti"], ["off", "Off"]] },
        { type: "seg", k: "fxAmount", label: "How many", opts: [["few", "A few"], ["normal", "Normal"], ["lots", "Lots"]], when: function () { return P.get("fx") !== "off"; } },
        { type: "seg", k: "fxWhere", label: "Where", sub: "Everywhere skips Games and Entertainment so they stay fast", opts: [["home", "Home screen"], ["everywhere", "Everywhere"]], when: function () { return P.get("fx") !== "off"; } },
        { type: "custom", live: true, label: "", search: "seasonal effects snow leaves turkey halloween candy new year confetti fireworks falling", render: function (h) {
          var S = window.BunniSeasonal, lite = P.lite && P.lite(), red = P.get("motion") !== "full";
          h.innerHTML = '<p class="hint">Right now: <b>' + esc(S ? S.label() : "—") + "</b>" + (red ? ". Animations are reduced, so they hold still." : lite ? ". Lite mode is on, so there are fewer of them." : ".") + " They never get in the way of clicks.</p>";
        } }
      ] }
    ] },
    { id: "home", name: "Home screen", sub: "Clock, weather, greeting, shortcuts", groups: [
      { title: "At a glance", rows: [
        { type: "switch", k: "greeting", label: "Greeting", sub: "“Good evening”, with your name when you're signed in" },
        { type: "switch", k: "clock", label: "Clock" },
        { type: "seg", k: "clockFormat", label: "Clock format", opts: [["auto", "Auto"], ["12", "12-hour"], ["24", "24-hour"]] },
        { type: "switch", k: "clockSeconds", label: "Show seconds" },
        { type: "switch", k: "showDate", label: "Date" },
        { type: "switch", k: "weatherWidget", label: "Weather", sub: "Current weather on the home screen. Tap it for the forecast." },
        { type: "seg", k: "homeLayout", label: "Where it sits", opts: [["center", "Above the logo"], ["corner", "Top corner"]] }
      ] },
      { title: "Layout", rows: [
        { type: "switch", k: "homeSearch", label: "Search bar", sub: "A web search box under the logo" },
        { type: "slider", k: "logoSize", label: "Logo size", min: 50, max: 130, step: 5, unit: "%" },
        { type: "seg", k: "tileSize", label: "Shortcut size", opts: [["s", "Small"], ["m", "Medium"], ["l", "Large"]] },
        { type: "switch", k: "tileLabels", label: "Shortcut names" },
        { type: "switch", k: "chatButton", label: "Chat button in the top bar" },
        { type: "action", label: "Reset shortcuts", sub: "Back to Entertainment, Browser, About, Discord, YouTube, Games, Music, Chat, viCe and AI", btn: "Reset", fn: function () {
          if (!confirm("Put the home shortcuts back to the defaults?")) return;
          try { localStorage.removeItem("bunni-shortcuts"); } catch (e) {} window.BunniShell.reloadShortcuts(); toast("Shortcuts reset");
        } }
      ] }
    ] },
    { id: "taskbar", name: "Taskbar", sub: "Position, style, pinned apps", groups: [
      { title: "Taskbar", rows: [
        { type: "switch", k: "taskbar", label: "Show the taskbar" },
        { type: "seg", k: "tbPosition", label: "Position", opts: [["bottom", "Bottom"], ["left", "Left"], ["right", "Right"]] },
        { type: "seg", k: "tbStyle", label: "Style", opts: [["floating", "Floating"], ["docked", "Docked"]] },
        { type: "seg", k: "tbAutoHide", label: "Auto-hide", sub: "Slides away; move the pointer to the edge to bring it back", opts: [["never", "Never"], ["apps", "In apps"], ["always", "Always"]] },
        { type: "seg", k: "tbSize", label: "Size", opts: [["compact", "Compact"], ["comfy", "Comfortable"]] }
      ] },
      { title: "What it shows", rows: [
        { type: "custom", label: "Pinned apps", search: "pinned apps pin taskbar", render: renderPins },
        { type: "switch", k: "tbLabels", label: "App names under icons" },
        { type: "switch", k: "tbRunning", label: "Dots on apps you've opened" },
        { type: "switch", k: "tbWeather", label: "Weather" },
        { type: "switch", k: "tbClock", label: "Clock and date", sub: "Tap the clock for quick settings and a calendar" }
      ] }
    ] },
    { id: "location", name: "Location & weather", sub: "Your place, units, refresh", groups: [
      { title: "Location", rows: [
        { type: "custom", label: "Your location", search: "location city place gps device my location weather", render: renderLocation }
      ] },
      { title: "Weather", rows: [
        { type: "seg", k: "tempUnit", label: "Temperature", opts: [["c", "°C"], ["f", "°F"]] },
        { type: "seg", k: "windUnit", label: "Wind speed", opts: [["kmh", "km/h"], ["mph", "mph"], ["ms", "m/s"]] },
        { type: "select", k: "weatherRefresh", label: "Update every", num: true, opts: [[15, "15 minutes"], [30, "30 minutes"], [60, "hour"], [180, "3 hours"]] },
        { type: "switch", k: "feelsLike", label: "“Feels like” temperature" },
        { type: "switch", k: "weatherAnim", label: "Animated weather icons" },
        { type: "action", label: "Update now", btn: "Refresh", fn: function () { window.BunniWeather.refresh(true); toast("Updating the weather…"); } },
        { type: "note", text: 'Forecasts from <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> (free, no account). Your place stays in this browser.' }
      ] }
    ] },
    { id: "motion", name: "Motion & animation", sub: "Speed, effects, intro", groups: [
      { title: "Animations", rows: [
        { type: "seg", k: "motion", label: "Animations", sub: "Reduced keeps quick fades; Off stops everything", opts: [["full", "Full"], ["reduced", "Reduced"], ["off", "Off"]] },
        { type: "slider", k: "motionSpeed", label: "Animation speed", min: 50, max: 200, step: 10, unit: "%", sub: "Higher is faster" },
        { type: "seg", k: "appAnim", label: "Opening apps", opts: [["grow", "Grow"], ["fade", "Fade"], ["none", "Instant"]] }
      ] },
      { title: "Performance", rows: [
        { type: "seg", k: "perf", label: "Lite mode", sub: "Keeps Bunni smooth on Chromebooks and slower computers: no blur, the background holds still, quicker animations. Auto turns it on for Chromebooks and when Bunni notices low frame rates.", opts: [["auto", "Auto"], ["on", "On"], ["off", "Off"]] },
        { type: "note", text: "Right now: " + ((window.BunniPrefs && window.BunniPrefs.lite && window.BunniPrefs.lite()) ? "Lite mode is <b>on</b>." : "Lite mode is <b>off</b>.") + " On a school Chromebook, also try Animations → Reduced if it still feels slow." }
      ] },
      { title: "Effects", rows: [
        { type: "switch", k: "ripples", label: "Ripples when you tap" },
        { type: "switch", k: "parallax", label: "Background follows the mouse" },
        { type: "switch", k: "sweep", label: "Colour sweep", sub: "New colours spread out from where you clicked" },
        { type: "switch", k: "intro", label: "Intro before setup", sub: "The short trailer that plays before “Let's set you up”" },
        { type: "action", label: "Watch the intro", btn: "Play", fn: function () { close(); window.BunniIntro.play(function () {}); } }
      ] }
    ] },
    { id: "apps", name: "Browser & apps", sub: "Search engine, links, music, AI", groups: [
      { title: "Browser", rows: [
        { type: "select", k: "engine", label: "Search engine", opts: [["duckduckgo", "DuckDuckGo (default)"], ["google", "Google"], ["bing", "Bing"], ["brave", "Brave"], ["startpage", "Startpage"], ["ecosia", "Ecosia"], ["qwant", "Qwant"]] },
        { type: "seg", k: "linksIn", label: "Open website shortcuts in", opts: [["bunni", "Bunni Browser"], ["newtab", "New tab"]] },
        { type: "switch", k: "confirmCloseTabs", label: "Ask before closing a tab" }
      ] },
      { title: "Music", rows: [
        { type: "switch", k: "musicHistory", label: "Remember what I play", sub: "Keeps the Recently played list" },
        { type: "action", label: "Clear recently played", btn: "Clear", fn: function () { try { localStorage.removeItem("bunni-music-recent"); } catch (e) {} document.dispatchEvent(new CustomEvent("bunni-music-cleared")); toast("Music history cleared"); } }
      ] },
      { title: "AI", rows: [
        { type: "select", k: "aiProvider", label: "AI app opens", sub: "Bunni AI chats right here. Akash Chat, Carpathian and Duck.ai don't allow being shown inside other sites, so they open in their own tab.", opts: [["bunni", "Bunni AI (built in)"], ["akash", "Akash Chat"], ["carpathian", "Carpathian"], ["duck", "Duck.ai"]] },
        { type: "switch", k: "aiHistory", label: "Remember my Bunni AI chat", sub: "Keeps the conversation in this browser when you leave the app" },
        { type: "action", label: "Clear Bunni AI chat", btn: "Clear", fn: function () { try { localStorage.removeItem("bunni-ai-chat"); } catch (e) {} document.dispatchEvent(new CustomEvent("bunni-ai-cleared")); toast("AI chat cleared"); } },
        { type: "action", label: "Open AI", btn: "Open", fn: function () { close(); window.BunniShell.openApp("ai"); } }
      ] }
    ] },
    { id: "notifications", name: "Notifications", sub: "Updates, messages, pop-ups", groups: [
      { title: "What you get", rows: [
        { type: "switch", k: "notifMessages", label: "Chat messages", sub: "DMs, group chats, calls and the channel you have open" },
        { type: "switch", k: "notifBg", label: "Messages while Chat is closed", sub: "When you're signed in, Bunni listens for messages in the background" },
        { type: "switch", k: "notifUpdates", label: "Bunni update notes", sub: "What's new when Bunni gets an update" }
      ] },
      { title: "How they show", rows: [
        { type: "switch", k: "notifPopups", label: "Pop-ups", sub: "A bubble in the corner when a message arrives" },
        { type: "switch", k: "notifSound", label: "Sound" },
        { type: "switch", k: "notifBadge", label: "Unread count", sub: "On the bell and the Bunni menu button" },
        { type: "switch", k: "notifHomeBell", label: "Bell on the home screen", sub: "The taskbar always has one, and so does the Bunni menu" }
      ] },
      { title: "Inbox", rows: [
        { type: "action", label: "What's new in v" + (CFG.VERSION || "1.2"), btn: "Open", fn: function () { close(); window.BunniNotify.whatsNew(0); } },
        { type: "action", label: "Mark everything read", btn: "Mark read", fn: function () { window.BunniNotify.markAllRead(); toast("All read"); } },
        { type: "action", label: "Clear notifications", btn: "Clear", fn: function () { window.BunniNotify.clear(); toast("Notifications cleared"); } }
      ] }
    ] },
    { id: "language", name: "Language & region", sub: "Language, date style, week start", groups: [
      { title: "Language", rows: [
        { type: "custom", label: "Language", search: "language english spanish french german portuguese italian", render: renderLang }
      ] },
      { title: "Region", rows: [
        { type: "seg", k: "dateStyle", label: "Date style", opts: [["auto", "Auto"], ["dmy", "27/11"], ["mdy", "11/27"], ["iso", "2026-11-27"]] },
        { type: "seg", k: "weekStart", label: "Week starts on", opts: [["mon", "Monday"], ["sun", "Sunday"]] }
      ] }
    ] },
    { id: "accessibility", name: "Accessibility", sub: "Contrast, focus, bigger buttons", groups: [
      { title: "Reading", rows: [
        { type: "switch", k: "boldText", label: "Bold text" },
        { type: "switch", k: "underlineLinks", label: "Underline links" }
      ] },
      { title: "Using Bunni", rows: [
        { type: "switch", k: "bigTargets", label: "Bigger buttons", sub: "Easier to tap" },
        { type: "switch", k: "focusAlways", label: "Always show the focus ring", sub: "Even when you click with a mouse" },
        { type: "note", text: "Text size, contrast and animations are under Appearance and Motion." }
      ] }
    ] },
    { id: "account", name: "Account", sub: "Profile, status, privacy, password", groups: [
      { title: "Your profile", rows: [
        { type: "custom", label: "", search: "profile picture pfp avatar photo banner bio about me display name colour color", render: function (h) { window.BunniProfile.renderEditor(h); } },
        { type: "note", text: "Your picture, banner and bio show in Chat and on the home screen. Signed in, they're saved to your account and follow you to other devices; as a guest they stay in this browser." }
      ] },
      { title: "Chat & privacy", rows: [
        { type: "custom", label: "", search: "status pronouns dm privacy direct messages who can message online dot presence", render: function (h) { window.BunniProfile.renderChatPrefs(h); } },
        { type: "note", text: "For everyone's safety, Bunni's owner and admins can review chat messages, including DMs and group chats." }
      ] },
      { title: "Security & your data", rows: [
        { type: "custom", label: "", search: "password change security export download my data messages", render: function (h) { window.BunniProfile.renderSecurity(h); } }
      ] },
      { title: "Account", rows: [
        { type: "custom", label: "Account", search: "account sign in log in sign up sign out guest username", render: function (h) { h.innerHTML = '<div id="settings-account" class="settings-account"></div>'; window.BunniShell.renderAccount(); } }
      ] }
    ] },
    { id: "admin", staffOnly: true, name: "Admin panel", sub: "Owner and admins only", groups: [
      { title: "Moderation", rows: [
        { type: "action", label: "Open the admin panel", sub: "People, every DM and group chat, servers and private channels, reports, bans and the mod log", btn: "Open", fn: function () { close(); window.BunniAdmin.open(); } },
        { type: "action", label: "Open reports", btn: "Reports", fn: function () { close(); window.BunniAdmin.open("reports"); } },
        { type: "note", text: "Bot commands in any chat: !mute, !unmute, !warn, !kick, !serverban, !chatban, !ban, !unban, !role, !purge, !whois, !bans. Type ! in the message box to see them." },
        { type: "note", text: "What you can read here is enforced by the database (supabase/bunni_v5_moderation.sql), not just hidden in the page." }
      ] }
    ] },
    { id: "keyboard", name: "Keyboard", sub: "Shortcut keys", groups: [
      { title: "Keyboard", rows: [
        { type: "switch", k: "hotkeys", label: "Keyboard shortcuts" },
        { type: "custom", label: "Shortcut keys", search: "keys keyboard hotkeys alt", render: function (h) {
          h.innerHTML = '<dl class="keys">' + [["Alt H", "Home"], ["Alt S", "Settings"], ["Alt A", "All apps"], ["Alt 1–9", "Apps on the taskbar"], ["/", "Home search (when it's on)"], ["Ctrl L", "Browser address bar"], ["Alt T", "New browser tab"], ["Alt W", "Close browser tab"], ["Esc", "Close pop-ups"]].map(function (k) {
            return "<div><dt>" + k[0].split(" ").map(function (x) { return "<kbd>" + x + "</kbd>"; }).join("") + "</dt><dd>" + k[1] + "</dd></div>";
          }).join("") + "</dl>";
        } }
      ] }
    ] },
    { id: "data", name: "Privacy & data", sub: "Back up, restore, reset", groups: [
      { title: "Backup", rows: [
        { type: "action", label: "Export settings", sub: "Download your settings, shortcuts and theme as a file", btn: "Export", fn: exportData },
        { type: "action", label: "Import settings", sub: "Load a file you exported before", btn: "Import", fn: importData }
      ] },
      { title: "Clear", rows: [
        { type: "action", label: "Forget my location", sub: "Removes the saved place and weather", btn: "Forget", fn: function () { window.BunniWeather.clear(); toast("Location forgotten"); } },
        { type: "action", label: "Reset all settings", sub: "Theme and account stay", btn: "Reset", danger: true, fn: function () { if (confirm("Reset every setting to the default?")) { P.reset(); toast("Settings reset"); renderAll(); } } },
        { type: "action", label: "Reset Bunni completely", sub: "Clears everything Bunni saved in this browser and starts setup again", btn: "Reset all", danger: true, fn: function () {
          if (!confirm("Clear everything Bunni saved in this browser? You'll go through setup again.")) return;
          Object.keys(localStorage).forEach(function (k) { if (/^bunni|^sb-/.test(k)) localStorage.removeItem(k); });
          location.href = location.pathname;
        } },
        { type: "note", text: "Bunni keeps settings in this browser only. Accounts, chat and leaderboard scores are stored with Supabase." }
      ] }
    ] },
    { id: "about", name: "About & community", sub: "Discord, setup, version", groups: [
      { title: "Community", rows: [
        { type: "custom", label: "Discord invite", search: "discord invite community server join", render: function (h) {
          h.innerHTML = '<a class="invite-card" id="settings-discord" target="_blank" rel="noopener" href="' + esc(CFG.DISCORD_INVITE) + '">' + window.BunniShell.icons.discord.replace("<svg", '<svg aria-hidden="true"') +
            '<span><b>' + esc(T("ob_discord")) + "</b><small>" + esc(T("ob_discord_sub")) + '</small></span><span class="ob-discord-go">↗</span></a>';
        } }
      ] },
      { title: "Bunni", rows: [
        { type: "action", label: T("redo_onboarding"), sub: "Theme, account and language again", btn: "Start", fn: function () { close(); window.BunniOnboarding.start(); } },
        { type: "note", text: "Bunni v" + esc(CFG.VERSION || "1.2") + " · Fonts: Lilita One, Nunito · Weather: Open-Meteo" }
      ] }
    ] }
  ];

  /* ---------- custom rows ---------- */
  function renderPins(h) {
    var pins = (P.get("tbPinned") || []).slice();
    h.innerHTML = '<div class="pin-chips">' + APP_NAMES().map(function (a, i) {
      var on = pins.indexOf(a[0]) !== -1;
      return '<button type="button" class="chip-pick' + (on ? " on" : "") + '" data-pin="' + a[0] + '" style="--n:' + i + '"><span class="chip-ico">' + window.BunniShell.icons[a[0]] + "</span>" + esc(a[1]) + "</button>";
    }).join("") + "</div>";
    h.querySelector(".pin-chips").addEventListener("click", function (e) {
      var b = e.target.closest("[data-pin]"); if (!b) return;
      var id = b.getAttribute("data-pin"), list = (P.get("tbPinned") || []).slice(), k = list.indexOf(id);
      if (k === -1) list.push(id); else list.splice(k, 1);
      P.set("tbPinned", list);
      b.classList.toggle("on", k === -1);
    });
  }

  function renderLang(h) {
    var sel = document.createElement("select");
    sel.className = "select"; sel.id = "settings-lang";
    window.BunniI18n.LANGS.forEach(function (l) {
      var o = document.createElement("option");
      o.value = l.id; o.textContent = l.native + (l.native !== l.name ? " — " + l.name : "");
      if (l.id === window.BunniI18n.get()) o.selected = true;
      sel.appendChild(o);
    });
    sel.addEventListener("change", function () { window.BunniI18n.set(this.value); });
    h.appendChild(sel);
    var n = document.createElement("p"); n.className = "hint"; n.textContent = "The main screens are translated; newer settings are in English for now.";
    h.appendChild(n);
  }

  function renderLocation(h) {
    var W = window.BunniWeather;
    function card() {
      var st = W.state(), mode = P.get("locMode"), has = W.hasPlace();
      var top = '<div class="loc-card' + (has ? "" : " empty") + '"><div class="loc-ico">' + (has && st.data ? W.icon(st.data.current.weather_code, st.data.current.is_day) : SI.location) + '</div><div class="loc-txt">' +
        (has ? "<b>" + esc(P.get("locName") || "My location") + "</b><small>" + (mode === "device" ? "From this device" : "Picked by you") + (st.data ? " · " + W.temp(st.data.current.temperature_2m) + " " + W.info(st.data.current.weather_code).t : "") + "</small>"
             : mode === "off" ? "<b>Location is off</b><small>Weather is hidden everywhere</small>" : "<b>No location yet</b><small>Pick one to see the weather</small>") + "</div></div>";
      return top;
    }
    h.innerHTML = '<div class="loc-cardwrap"></div>' +
      '<div class="seg-m3 loc-modes" role="group">' +
        '<button type="button" data-loc="device">' + SI.location + "Use my location</button>" +
        '<button type="button" data-loc="city">⌕ Choose a city</button>' +
        '<button type="button" data-loc="off">Off</button></div>' +
      '<form class="loc-search" hidden autocomplete="off"><input type="search" placeholder="Type a city, e.g. London" aria-label="City"><button class="btn" type="submit">Search</button></form>' +
      '<ul class="loc-results"></ul><p class="form-msg loc-msg"></p>';
    var wrap = h.querySelector(".loc-cardwrap"), form = h.querySelector(".loc-search"), inp = form.querySelector("input"), res = h.querySelector(".loc-results"), msg = h.querySelector(".loc-msg");
    function sync() {
      wrap.innerHTML = card();
      var mode = P.get("locMode");
      h.querySelectorAll("[data-loc]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-loc") === mode); });
    }
    sync();
    W.on(function () { if (h.isConnected) sync(); });
    var deb = 0;
    function doSearch() {
      clearTimeout(deb);
      var q = inp.value;
      deb = setTimeout(function () {
        if (q.trim().length < 2) { res.innerHTML = ""; return; }
        W.search(q).then(function (list) {
          res.innerHTML = list.length ? list.map(function (c, i) {
            return '<li style="--n:' + i + '"><button type="button" data-i="' + i + '"><b>' + esc(c.name) + "</b><small>" + esc(c.region) + "</small></button></li>";
          }).join("") : '<li class="hint">No places found.</li>';
          res.querySelectorAll("button").forEach(function (b) {
            b.addEventListener("click", function () {
              var c = list[+b.getAttribute("data-i")];
              msg.textContent = ""; res.innerHTML = ""; form.hidden = true;
              W.setCity(c).then(sync); sync();
              toast("Location set to " + c.name);
            });
          });
        }).catch(function () { res.innerHTML = '<li class="hint">Couldn\'t search right now.</li>'; });
      }, 250);
    }
    inp.addEventListener("input", doSearch);
    form.addEventListener("submit", function (e) { e.preventDefault(); doSearch(); });
    h.querySelector(".loc-modes").addEventListener("click", function (e) {
      var b = e.target.closest("[data-loc]"); if (!b) return;
      var m = b.getAttribute("data-loc");
      msg.textContent = "";
      if (m === "city") { form.hidden = false; inp.focus(); return; }
      form.hidden = true; res.innerHTML = "";
      if (m === "off") { P.set("locMode", "off"); sync(); return; }
      msg.classList.remove("ok"); msg.textContent = "Asking the browser for your location…";
      W.useDevice().then(function () { msg.classList.add("ok"); msg.textContent = "Location set from this device."; sync(); })
        .catch(function (err) { msg.textContent = err.message; });
    });
  }

  function exportData() {
    var o = {};
    Object.keys(localStorage).forEach(function (k) { if (/^bunni/.test(k) && k !== "bunni-weather-cache") o[k] = localStorage.getItem(k); });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ bunni: 3, saved: new Date().toISOString(), data: o }, null, 2)], { type: "application/json" }));
    a.download = "bunni-settings.json"; document.body.appendChild(a); a.click(); a.remove();
    toast("Settings exported");
  }
  function importData() {
    var f = document.createElement("input"); f.type = "file"; f.accept = "application/json,.json";
    f.addEventListener("change", function () {
      var file = f.files[0]; if (!file) return;
      file.text().then(function (txt) {
        var j = JSON.parse(txt);
        if (!j || !j.data) throw new Error("bad");
        Object.keys(j.data).forEach(function (k) { if (/^bunni/.test(k)) localStorage.setItem(k, j.data[k]); });
        toast("Imported. Reloading…"); setTimeout(function () { location.reload(); }, 700);
      }).catch(function () { toast("That file isn't a Bunni settings file."); });
    });
    f.click();
  }

  /* ---------- rendering ---------- */
  var sheet = $("settings"), scrim = $("settings-scrim"), nav = $("set-nav"), pane = $("set-pane"), search = $("set-search");
  var current = "appearance";

  /* Settings → Wallpaper → Upload: preview + Choose / Remove (storage lives in js/wallpaper.js) */
  function wallUpload(h) {
    var W = window.BunniWallpaper;
    if (!W) { h.innerHTML = '<p class="hint">Uploading isn\'t available in this browser.</p>'; return; }
    function kb(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
    function draw(msg, bad) {
      var i = W.info();
      h.innerHTML = '<div class="wall-up">' +
        '<div class="wall-up-prev' + (i.has ? "" : " empty") + '"' + (i.has ? ' style="background-image:url(&quot;' + esc(i.url) + '&quot;)"' : "") + '>' + (i.has ? "" : '<svg viewBox="0 0 24 24"><path d="M4 16l4.5-4.5 3 3L15 11l5 5M4 5h16v14H4z"/></svg>') + "</div>" +
        '<div class="wall-up-side"><div class="wall-up-btns">' +
        '<button type="button" class="pill-btn wall-pick">' + (i.has ? "Change picture" : "Choose picture") + "</button>" +
        (i.has ? '<button type="button" class="pill-btn ghost wall-del">Remove</button>' : "") + "</div>" +
        '<p class="hint wall-msg' + (bad ? " bad" : "") + '" role="status">' + esc(msg || (i.has ? i.w + " × " + i.h + " · " + kb(i.bytes) + " saved on this device" : "No picture yet")) + "</p></div>" +
        '<input type="file" accept="image/*" hidden></div>';
      var inp = h.querySelector("input[type=file]");
      h.querySelector(".wall-pick").addEventListener("click", function () { inp.click(); });
      inp.addEventListener("change", function () {
        var f = inp.files && inp.files[0]; if (!f) return;
        draw("Shrinking and saving…");
        h.querySelector(".wall-pick").disabled = true;
        W.upload(f).then(function () { draw(); toast("Wallpaper saved"); }, function (e) { draw(e && e.message || "Couldn't use that picture.", true); });
      });
      var del = h.querySelector(".wall-del");
      if (del) del.addEventListener("click", function () { W.remove().then(function () { renderAll(); toast("Picture removed"); }); });
    }
    draw();
  }

  function rowEl(r, n) {
    var el = document.createElement("div");
    el.className = "srow srow-" + r.type;
    el.style.setProperty("--n", n);
    if (r.when && !r.when()) el.hidden = true;
    var lab = r.label ? '<div class="srow-txt"><b>' + esc(r.label) + "</b>" + (r.sub ? "<small>" + esc(r.sub) + "</small>" : "") + "</div>" : "";
    if (r.type === "switch") {
      el.innerHTML = '<label class="srow-hit">' + lab + '<span class="m3-switch"><input type="checkbox" role="switch"' + (P.get(r.k) ? " checked" : "") + '><span class="m3-switch-track"><span class="m3-switch-thumb"><svg viewBox="0 0 24 24"><path class="on" d="M5 12.5l4.5 4.5L19 7.5"/><path class="off" d="M7 7l10 10M17 7L7 17"/></svg></span></span></span></label>';
      el.querySelector("input").addEventListener("change", function () { P.set(r.k, this.checked); });
    } else if (r.type === "seg") {
      el.innerHTML = lab + '<div class="seg-m3" role="radiogroup" aria-label="' + esc(r.label) + '">' + r.opts.map(function (o) {
        return '<button type="button" role="radio" data-v="' + esc(o[0]) + '" aria-checked="' + (String(P.get(r.k)) === String(o[0])) + '"' + (String(P.get(r.k)) === String(o[0]) ? ' class="on"' : "") + '><svg class="seg-tick" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' + esc(o[1]) + "</button>";
      }).join("") + "</div>";
      el.querySelector(".seg-m3").addEventListener("click", function (e) {
        var b = e.target.closest("[data-v]"); if (!b) return;
        this.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", x === b); });
        P.set(r.k, b.getAttribute("data-v"));
        refreshWhen();
      });
    } else if (r.type === "slider") {
      var v = P.get(r.k);
      el.innerHTML = lab + '<div class="m3-slider"><input type="range" min="' + r.min + '" max="' + r.max + '" step="' + r.step + '" value="' + v + '" aria-label="' + esc(r.label) + '"><output>' + v + (r.unit || "") + "</output></div>";
      var rng = el.querySelector("input"), out = el.querySelector("output");
      function fill() { rng.style.setProperty("--f", ((rng.value - r.min) / (r.max - r.min) * 100) + "%"); out.textContent = rng.value + (r.unit || ""); }
      fill();
      rng.addEventListener("input", function () { fill(); P.set(r.k, +rng.value); });
    } else if (r.type === "select") {
      el.innerHTML = lab + '<select class="select" aria-label="' + esc(r.label) + '">' + r.opts.map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (String(P.get(r.k)) === String(o[0]) ? " selected" : "") + ">" + esc(o[1]) + "</option>";
      }).join("") + "</select>";
      el.querySelector("select").addEventListener("change", function () { P.set(r.k, r.num ? +this.value : this.value); refreshWhen(); });
    } else if (r.type === "text") {
      el.innerHTML = lab + '<input class="srow-input" type="url" placeholder="' + esc(r.ph || "") + '" value="' + esc(P.get(r.k)) + '" aria-label="' + esc(r.label) + '">';
      el.querySelector("input").addEventListener("change", function () { P.set(r.k, this.value.trim()); });
    } else if (r.type === "action") {
      el.innerHTML = lab + '<button type="button" class="' + (r.danger ? "pill-btn danger" : "pill-btn") + '">' + esc(r.btn) + "</button>";
      el.querySelector("button").addEventListener("click", r.fn);
    } else if (r.type === "note") {
      el.innerHTML = '<p class="hint">' + r.text + "</p>";
    } else if (r.type === "custom") {
      el.innerHTML = lab;
      var box = document.createElement("div"); box.className = "srow-custom";
      el.appendChild(box);
      r.render(box);
    }
    el._row = r;
    return el;
  }
  function refreshWhen() {
    pane.querySelectorAll(".srow").forEach(function (el) {
      if (el._row && el._row.when) el.hidden = !el._row.when();
      /* live custom rows (like "Right now: Snow") redraw after a change */
      if (el._row && el._row.live) { var b = el.querySelector(".srow-custom"); if (b) el._row.render(b); }
    });
  }

  function visibleSections() {
    return SECTIONS.filter(function (s) { return !s.staffOnly || (window.BunniStaffRank || 0) >= 2; });
  }
  document.addEventListener("bunni-staff", function () { if (!sheet.hidden) renderNav(); });
  function renderNav() {
    nav.innerHTML = visibleSections().map(function (s, i) {
      return '<button type="button" class="set-nav-item' + (s.id === current ? " on" : "") + '" data-sec="' + s.id + '" style="--n:' + i + '"><span class="set-nav-ico">' + SI[s.id] + '</span><span class="set-nav-txt"><b>' + esc(s.name) + "</b><small>" + esc(s.sub) + "</small></span></button>";
    }).join("");
  }
  nav.addEventListener("click", function (e) {
    var b = e.target.closest("[data-sec]"); if (!b) return;
    search.value = "";
    show(b.getAttribute("data-sec"));
  });

  function show(id) {
    current = id;
    nav.querySelectorAll(".set-nav-item").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-sec") === id); });
    var s = visibleSections().filter(function (x) { return x.id === id; })[0] || SECTIONS[0];
    pane.innerHTML = "";
    pane.scrollTop = 0;
    var h = document.createElement("div"); h.className = "set-pane-head";
    h.innerHTML = '<span class="set-pane-ico">' + SI[s.id] + "</span><h3>" + esc(s.name) + "</h3>";
    pane.appendChild(h);
    var n = 0;
    s.groups.forEach(function (g) {
      var t = document.createElement("p"); t.className = "drawer-label"; t.textContent = g.title; pane.appendChild(t);
      var grp = document.createElement("div"); grp.className = "sgroup";
      g.rows.forEach(function (r) { grp.appendChild(rowEl(r, n++)); });
      pane.appendChild(grp);
    });
    pane.classList.remove("swap"); void pane.offsetWidth; pane.classList.add("swap");
    sheet.setAttribute("data-sec", id);
  }

  function doSearch() {
    var q = search.value.trim().toLowerCase();
    if (!q) return show(current);
    pane.innerHTML = "";
    var n = 0, hits = 0;
    visibleSections().forEach(function (s) {
      var rows = [];
      s.groups.forEach(function (g) {
        g.rows.forEach(function (r) {
          var hay = [r.label, r.sub, r.search, g.title, s.name, (r.opts || []).map(function (o) { return o[1]; }).join(" ")].join(" ").toLowerCase();
          if (r.type !== "note" && hay.indexOf(q) !== -1) rows.push(r);
        });
      });
      if (!rows.length) return;
      hits += rows.length;
      var t = document.createElement("p"); t.className = "drawer-label"; t.textContent = s.name; pane.appendChild(t);
      var grp = document.createElement("div"); grp.className = "sgroup";
      rows.forEach(function (r) { grp.appendChild(rowEl(r, n++)); });
      pane.appendChild(grp);
    });
    if (!hits) pane.innerHTML = '<div class="set-empty"><span class="m3-loader small"></span><p class="hint">No settings match “' + esc(search.value) + "”.</p></div>";
    nav.querySelectorAll(".set-nav-item").forEach(function (b) { b.classList.remove("on"); });
  }
  search.addEventListener("input", doSearch);

  function renderAll() { renderNav(); if (search.value) doSearch(); else show(current); }

  function open(sec) {
    if (sec) current = sec;
    search.value = "";
    renderNav(); show(current);
    sheet.hidden = false; scrim.hidden = false;
    document.body.classList.add("set-open");
  }
  function close() { sheet.hidden = true; scrim.hidden = true; document.body.classList.remove("set-open"); }
  $("settings-close").addEventListener("click", close);
  scrim.addEventListener("click", close);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !sheet.hidden) close(); });
  document.addEventListener("bunni-lang", function () { if (!sheet.hidden) renderAll(); });

  /* ---------- toast (M3 snackbar) ---------- */
  var toastEl;
  function toast(text) {
    if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "snackbar"; toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); }
    toastEl.textContent = text;
    toastEl.classList.remove("show"); void toastEl.offsetWidth; toastEl.classList.add("show");
    clearTimeout(toastEl._t); toastEl._t = setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
  }

  /* ---------- global keyboard shortcuts ---------- */
  document.addEventListener("keydown", function (e) {
    if (!P.get("hotkeys")) return;
    var tag = (e.target.tagName || "").toLowerCase(), typing = tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable;
    if (e.altKey && !e.ctrlKey && !e.metaKey) {
      var k = e.key.toLowerCase();
      if (k === "h") { e.preventDefault(); window.BunniShell.goHome(); }
      else if (k === "s") { e.preventDefault(); if (sheet.hidden) open(); else close(); }
      else if (k === "a") { e.preventDefault(); var st = $("tb-start"); if (st) st.click(); }
      else if (/^[1-9]$/.test(e.key)) {
        var apps = document.querySelectorAll("#tb-apps .tb-app");
        var b = apps[+e.key]; if (b) { e.preventDefault(); b.click(); }
      }
    } else if (e.key === "/" && !typing && window.BunniActiveApp === "home" && P.get("homeSearch")) {
      e.preventDefault(); $("home-q").focus();
    }
  });

  window.BunniSettings = { open: open, close: close, toast: toast };
})();
