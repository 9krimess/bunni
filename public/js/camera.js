/* kova/public/js/camera.js — vanilla JS, browser
   live camera preview via getUserMedia; snapshot button writes a PNG straight
   into kova's virtual filesystem (Files app), not the host downloads folder. */

async function renderCameraApp(pane, tab) {
  pane.innerHTML = `
    <div class="kcam">
      <video id="kcam-video" autoplay playsinline muted></video>
      <canvas id="kcam-canvas" hidden></canvas>
      <div class="kcam-bar">
        <select id="kcam-source"><option value="user">Front</option><option value="environment">Back</option></select>
        <button id="kcam-shot">📸 Capture</button>
      </div>
      <div class="kcam-status" id="kcam-status">requesting camera…</div>
    </div>`;

  const video = pane.querySelector("#kcam-video");
  const canvas = pane.querySelector("#kcam-canvas");
  const status = pane.querySelector("#kcam-status");
  let stream = null;

  async function start(facing) {
    if (stream) stream.getTracks().forEach((t) => t.stop());
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: false });
      video.srcObject = stream;
      status.textContent = "live";
    } catch (e) {
      status.textContent = "camera denied or unavailable: " + e.message;
    }
  }
  pane.querySelector("#kcam-source").onchange = (e) => start(e.target.value);
  start("user");

  pane.querySelector("#kcam-shot").onclick = async () => {
    if (!stream) return;
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
    const name = `kova-snap-${Date.now()}.png`;
    await KovaFiles.save(name, blob, { source: "camera" });
    toast(`saved ${name} to Files`);
  };

  // stop the camera stream once this tab is closed, so the hardware light goes off.
  const stopOnClose = () => { if (!tabs.find((t) => t.id === tab.id)) { stream?.getTracks().forEach((t) => t.stop()); } };
  const watcher = setInterval(() => {
    if (!document.body.contains(pane)) { stream?.getTracks().forEach((t) => t.stop()); clearInterval(watcher); }
  }, 1500);
}
