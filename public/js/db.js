/* kova/public/js/db.js — vanilla JS, browser, Kova virtual filesystem
   stores downloaded/captured files INSIDE kova (IndexedDB), not on the host OS.
   this is the backing store for: Files app, bunniTok downloader, Camera app. */

const KOVA_DB_NAME = "kova-files";
const KOVA_DB_VER = 1;
const KOVA_STORE = "files";

function kovaOpenDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(KOVA_DB_NAME, KOVA_DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(KOVA_STORE)) {
        const store = db.createObjectStore(KOVA_STORE, { keyPath: "id" });
        store.createIndex("by_date", "created", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function kovaExt(name) {
  const m = /\.([a-z0-9]+)$/i.exec(name || "");
  return m ? m[1].toLowerCase() : "";
}

function kovaIconFor(ext) {
  const map = {
    txt: "📄", json: "🧾", js: "📜", md: "📝", csv: "📊",
    png: "🖼️", jpg: "🖼️", jpeg: "🖼️", gif: "🖼️", webp: "🖼️",
    mp4: "🎬", webm: "🎬", mov: "🎬",
    mp3: "🎵", wav: "🎵",
    zip: "🗜️", rar: "🗜️", "7z": "🗜️",
    pdf: "📕",
  };
  return map[ext] || "📦";
}

// RUNNABLE_EXTS: the only type the Files app lets you "Run" in-app (sandboxed JS runner).
// everything else is download-only — matches the spec: ".txt can run, non-runnables download only".
const KOVA_RUNNABLE_EXTS = new Set(["txt", "js"]);

const KovaFiles = {
  async save(name, blob, meta = {}) {
    const db = await kovaOpenDb();
    const rec = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name,
      ext: kovaExt(name),
      size: blob.size,
      type: blob.type || "application/octet-stream",
      created: Date.now(),
      source: meta.source || "unknown", // "bunniTok" | "camera" | "proxy" | "import"
      blob,
    };
    await new Promise((res, rej) => {
      const tx = db.transaction(KOVA_STORE, "readwrite");
      tx.objectStore(KOVA_STORE).put(rec);
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    db.close();
    window.dispatchEvent(new CustomEvent("kova-files-changed"));
    return rec.id;
  },

  async list() {
    const db = await kovaOpenDb();
    const out = await new Promise((res, rej) => {
      const tx = db.transaction(KOVA_STORE, "readonly");
      const idx = tx.objectStore(KOVA_STORE).index("by_date");
      const items = [];
      idx.openCursor(null, "prev").onsuccess = (e) => {
        const cur = e.target.result;
        if (cur) { items.push(cur.value); cur.continue(); } else res(items);
      };
      tx.onerror = () => rej(tx.error);
    });
    db.close();
    return out;
  },

  async get(id) {
    const db = await kovaOpenDb();
    const rec = await new Promise((res, rej) => {
      const tx = db.transaction(KOVA_STORE, "readonly");
      const req = tx.objectStore(KOVA_STORE).get(id);
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => rej(req.error);
    });
    db.close();
    return rec;
  },

  async remove(id) {
    const db = await kovaOpenDb();
    await new Promise((res, rej) => {
      const tx = db.transaction(KOVA_STORE, "readwrite");
      tx.objectStore(KOVA_STORE).delete(id);
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    db.close();
    window.dispatchEvent(new CustomEvent("kova-files-changed"));
  },

  async totalBytes() {
    const items = await this.list();
    return items.reduce((s, f) => s + (f.size || 0), 0);
  },

  // pulls a URL through the server-side relay (CORS-free) and stores the bytes as a kova file.
  // used by bunniTok's downloader for cross-origin CDN video URLs the browser can't fetch directly.
  async saveFromUrl(url, name, meta = {}) {
    const r = await fetch(`/api/dl?u=${encodeURIComponent(url)}`);
    if (!r.ok) throw new Error(`relay fetch failed: ${r.status}`);
    const blob = await r.blob();
    return this.save(name, blob, meta);
  },
};

function kovaFmtBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(1)} GB`;
}

window.KovaFiles = KovaFiles;
window.kovaIconFor = kovaIconFor;
window.kovaFmtBytes = kovaFmtBytes;
window.kovaExt = kovaExt;
window.KOVA_RUNNABLE_EXTS = KOVA_RUNNABLE_EXTS;
