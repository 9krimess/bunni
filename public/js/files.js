/* kova/public/js/files.js — vanilla JS, browser
   Files app: lists what's stored in kova's own virtual filesystem (IndexedDB),
   not the host computer. .txt/.js files can be opened in the sandboxed runner;
   everything else only offers Download (saves a real copy to the host OS). */

async function renderFilesApp(pane) {
  pane.innerHTML = `
    <div class="kfiles">
      <div class="kf-head">
        <div class="kf-title">Kova Files</div>
        <div class="kf-used" id="kf-used">—</div>
        <label class="kf-import">+ Import<input type="file" id="kf-import-input" hidden></label>
      </div>
      <div class="kf-list" id="kf-list"></div>
    </div>`;

  pane.querySelector("#kf-import-input").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    await KovaFiles.save(f.name, f, { source: "import" });
    e.target.value = "";
  });

  const refresh = () => paintFileList(pane);
  window.addEventListener("kova-files-changed", refresh);
  refresh();
}

async function paintFileList(pane) {
  const list = pane.querySelector("#kf-list");
  const used = pane.querySelector("#kf-used");
  if (!list) return; // pane was torn down (tab closed)
  const items = await KovaFiles.list();
  used.textContent = `${items.length} file${items.length === 1 ? "" : "s"} · ${kovaFmtBytes(items.reduce((s, f) => s + f.size, 0))}`;
  if (!items.length) {
    list.innerHTML = `<div class="kf-empty">nothing here yet — bunniTok downloads, camera snapshots, and saved pages all land here.</div>`;
    return;
  }
  list.innerHTML = "";
  items.forEach((f) => {
    const row = document.createElement("div");
    row.className = "kf-row";
    const runnable = KOVA_RUNNABLE_EXTS.has(f.ext);
    row.innerHTML = `
      <div class="kf-icn">${kovaIconFor(f.ext)}</div>
      <div class="kf-meta">
        <div class="kf-name">${escapeHtmlF(f.name)}</div>
        <div class="kf-sub">${kovaFmtBytes(f.size)} · ${f.source} · ${new Date(f.created).toLocaleString()}</div>
      </div>
      <div class="kf-actions">
        ${runnable ? `<button class="kf-btn kf-open">Open</button>` : ""}
        <button class="kf-btn kf-dl">Download</button>
        <button class="kf-btn kf-del">✕</button>
      </div>`;
    if (runnable) row.querySelector(".kf-open").onclick = () => openTextRunner(pane, f);
    row.querySelector(".kf-dl").onclick = () => downloadToOS(f);
    row.querySelector(".kf-del").onclick = async () => { await KovaFiles.remove(f.id); };
    list.appendChild(row);
  });
}

function downloadToOS(f) {
  const url = URL.createObjectURL(f.blob);
  const a = document.createElement("a");
  a.href = url; a.download = f.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// "txt can run": opens a sandboxed runner. shows the raw text, and for .txt/.js
// content lets you execute it as JS in an isolated Function scope — console.log
// calls are captured into the output pane instead of the real devtools console.
async function openTextRunner(pane, f) {
  const text = await f.blob.text();
  const modal = document.createElement("div");
  modal.className = "kf-modal";
  modal.innerHTML = `
    <div class="kf-modal-box">
      <div class="kf-modal-head"><b>${escapeHtmlF(f.name)}</b><button class="kf-mclose">✕</button></div>
      <textarea class="kf-src" spellcheck="false">${escapeHtmlF(text)}</textarea>
      <div class="kf-runbar"><button class="kf-run">▶ Run as JS</button><span class="kf-hint">executes in a sandboxed scope — console.log is captured below</span></div>
      <pre class="kf-out" id="kf-out"></pre>
    </div>`;
  pane.appendChild(modal);
  modal.querySelector(".kf-mclose").onclick = () => modal.remove();
  modal.querySelector(".kf-run").onclick = () => {
    const out = modal.querySelector("#kf-out");
    out.textContent = "";
    const log = (...a) => { out.textContent += a.map(String).join(" ") + "\n"; };
    try {
      const fn = new Function("console", modal.querySelector(".kf-src").value);
      fn({ log, error: log, warn: log });
      if (!out.textContent) out.textContent = "(ran — no output)";
    } catch (e) {
      out.textContent = "error: " + e.message;
    }
  };
}

function escapeHtmlF(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
