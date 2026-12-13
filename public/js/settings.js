/* kova/public/js/settings.js — vanilla JS, browser
   KovaSettings: localStorage-backed settings with instant CSS-variable
   application. "endless customizability" — every render path reads from
   here. Changes save + apply live, no reload. */

const KOVA_SETTING_DEFAULTS = {
  // appearance
  theme: "dark",
  accent: "#8ab4f8",
  fontScale: 100,
  tabWidth: 180,
  animations: true,
  blurEffects: true,
  rounded: true,
  // new tab
  ntColumns: 5,
  ntShowLogos: true,
  ntClock: false,
  // bunniTok
  tokAutoplay: true,
  tokSound: true,   // user asked: sound on by default
  tokRegion: "US",
  tokCount: 15,
  // proxy
  pxAutoFailover: true,
  pxSearchEngine: "duckduckgo",
};

const KovaSettings = {
  data: { ...KOVA_SETTING_DEFAULTS },

  load() {
    try {
      const raw = localStorage.getItem("kova-settings");
      if (raw) this.data = { ...KOVA_SETTING_DEFAULTS, ...JSON.parse(raw) };
    } catch {}
    this.apply();
  },

  set(key, value) {
    this.data[key] = value;
    try { localStorage.setItem("kova-settings", JSON.stringify(this.data)); } catch {}
    this.apply();
    window.dispatchEvent(new CustomEvent("kova-settings-changed", { detail: { key, value } }));
  },

  reset() {
    this.data = { ...KOVA_SETTING_DEFAULTS };
    try { localStorage.setItem("kova-settings", JSON.stringify(this.data)); } catch {}
    this.apply();
  },

  /* apply() translates settings into CSS custom properties + body classes.
     every stylesheet rule reads the variables, so this is the single
     customization entry point. */
  apply() {
    const r = document.documentElement.style;
    const s = this.data;
    document.body.dataset.theme = s.theme;
    document.body.dataset.anims = s.animations ? "on" : "off";
    document.body.dataset.blur = s.blurEffects ? "on" : "off";
    document.body.dataset.rounded = s.rounded ? "on" : "off";
    r.setProperty("--accent", s.accent);
    r.setProperty("--font-scale", s.fontScale + "%");
    r.setProperty("--tab-w", s.tabWidth + "px");
    r.setProperty("--nt-cols", s.ntColumns);
  },
};

window.KovaSettings = KovaSettings;
KovaSettings.load();
