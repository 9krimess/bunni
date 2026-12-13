/* kova/public/js/devtools.js — vanilla JS, browser
   Code app: HTML/CSS/JS tester with live preview. Editor on the left,
   iframe preview + console on the right. Runs in a sandboxed iframe
   (sandbox="allow-scripts"), capturing console output via postMessage.

   On ".exe runner": a browser sandbox cannot execute Windows binaries —
   by design (security). Closest real equivalent: the JS runner executes
   code in an isolated frame, and the Files app "Run as JS" does the same
   for saved scripts. If you ever need real .exe execution you'd need a
   native wrapper (Electron/Tauri) — a pure web page can never do it. */

const DEV_DEFAULT = `<!DOCTYPE html>
<html>
<head><style>
  body { font-family: system-ui; background: #0d0d0d; color: #fff; display: grid; place-items: center; height: 100vh; margin: 0 }
  .card { text-align: center }
  h1 { color: #8ab4f8 }
  button { padding: 10px 22px; border-radius: 10px; border: 0; background: #fff; font-weight: 700; cursor: pointer }
</style></head>
<body>
  <div class="card">
    <h1>kova code tester</h1>
    <p>edit anything → live preview updates</p>
    <button onclick="console.log('hello from the sandbox!')">log something</button>
  </div>
</body>
</html>`;

function renderDevtools(pane) {
  pane.innerHTML = `
    <div class="dev-shell">
      <div class="dev-editors">
        <div class="dev-tabs">
          <button class="dev-tab active" data-edit="code">index.html</button>
          <button class="dev-tab" data-edit="js">script.js</button>
          <span class="dev-hint">html+css lives in index.html · js lives in script.js</span>
        </div>
        <textarea id="dev-code" class="dev-src" spellcheck="false">${escapeHtmlD(DEV_DEFAULT)}</textarea>
        <textarea id="dev-js" class="dev-src" spellcheck="false" style="display:none" placeholder="// script.js — runs inside the preview&#10;console.log('hi from script.js');"></textarea>
      </div>
      <div class="dev-right">
        <div class="dev-runbar">
          <button id="dev-run" class="dev-runbtn">▶ Run</button>
          <label class="dev-auto"><input type="checkbox" id="dev-autorun" checked> auto-run</label>
          <button id="dev-clear" class="dev-ghost">clear console</button>
        </div>
        <iframe id="dev-preview" class="dev-preview" sandbox="allow-scripts allow-modals"></iframe>
        <div class="dev-consolewrap">
          <div class="dev-console-head">console</div>
          <pre id="dev-console" class="dev-console"></pre>
        </div>
      </div>
    </div>`;

  const codeTa = pane.querySelector("#dev-code");
  const jsTa = pane.querySelector("#dev-js");
  const preview = pane.querySelector("#dev-preview");
  const consoleEl = pane.querySelector("#dev-console");
  let runT = null;

  const log = (kind, parts) => {
    const color = kind === "error" ? "#ff6b6b" : kind === "warn" ? "#e8c547" : "#8be9a8";
    const line = document.createElement("span");
    line.style.color = color;
    line.textContent = "› " + parts.map((p) => { try { return typeof p === "object" ? JSON.stringify(p) : String(p); } catch { return String(p); } }).join(" ") + "\n";
    consoleEl.appendChild(line);
    consoleEl.scrollTop = consoleEl.scrollHeight;
  };

  // capture console output from the sandboxed preview
  window.addEventListener("message", (e) => {
    if (e.data?.kovaDev === true) log(e.data.kind, e.data.parts);
  });

  function buildDoc() {
    const js = jsTa.value.trim();
    let html = codeTa.value;
    if (js) {
      const shim = `<script>
        ["log","warn","error","info"].forEach(k => {
          const orig = console[k];
          console[k] = (...a) => {
            parent.postMessage({ kovaDev: true, kind: k === "info" ? "log" : k, parts: a.map(x => { try { return typeof x === "object" ? JSON.parse(JSON.stringify(x)) : x; } catch { return String(x); } }) }, "*");
            orig?.apply?.(console, a);
          };
        });
        window.onerror = (m) => { parent.postMessage({ kovaDev: true, kind: "error", parts: [m] }, "*"); };
      <\/script>`;
      if (/<\/body>/i.test(html)) html = html.replace(/<\/body>/i, shim + `<script>${js}<\/script></body>`);
      else html += shim + `<script>${js}<\/script>`;
    } else {
      html = html.replace(/<\/body>/i, `<script>
        ["log","warn","error"].forEach(k => { console[k] = (...a) => parent.postMessage({ kovaDev: true, kind: k, parts: a.map(x => { try { return typeof x === "object" ? JSON.parse(JSON.stringify(x)) : x; } catch { return String(x); } }) }, "*"); });
        window.onerror = (m) => parent.postMessage({ kovaDev: true, kind: "error", parts: [m] }, "*");
      <\/script></body>`);
    }
    return html;
  }

  function run() {
    consoleEl.textContent = "";
    preview.srcdoc = buildDoc();
  }

  pane.querySelectorAll(".dev-tab").forEach((t) => t.onclick = () => {
    pane.querySelectorAll(".dev-tab").forEach((x) => x.classList.remove("active"));
    t.classList.add("active");
    codeTa.style.display = t.dataset.edit === "code" ? "" : "none";
    jsTa.style.display = t.dataset.edit === "js" ? "" : "none";
  });

  pane.querySelector("#dev-run").onclick = run;
  pane.querySelector("#dev-clear").onclick = () => (consoleEl.textContent = "");
  const auto = () => { if (pane.querySelector("#dev-autorun").checked) { clearTimeout(runT); runT = setTimeout(run, 600); } };
  codeTa.addEventListener("input", auto);
  jsTa.addEventListener("input", auto);
  run();
}

function escapeHtmlD(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
