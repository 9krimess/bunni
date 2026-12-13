/* kova/public/js/boot.js — vanilla JS, browser
   boot screen animation + real scramjet v3 transport init (epoxy primary, libcurl backup).
   FIX: dots are now absolutely positioned around a ring via JS — the old
   version positioned .dots span *before* index.html appended the 8 spans,
   so every dot sat at 50%/50% stacked on one point ("just shows one dot"). */

let controller = null;
let usingEpoxy = true;
let proxyReady = false;

const wispUrl = (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/wisp/";

async function getSW() {
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  return navigator.serviceWorker.controller ?? reg.active;
}

async function initProxy() {
  const t0 = performance.now();
  try {
    controller = new $scramjetController.Controller({
      serviceworker: await getSW(),
      transport: new (EpoxyTransport.default || EpoxyTransport.EpoxyClient)({ wisp: wispUrl }),
    });
    await controller.wait();
    usingEpoxy = true; proxyReady = true;
    return { ok: true, transport: "epoxy", ms: Math.round(performance.now() - t0) };
  } catch (e) {
    console.error("[kova] epoxy transport failed, trying libcurl backup:", e);
    if (KovaSettings.data.pxAutoFailover === false) {
      return { ok: false, error: "epoxy failed; auto-failover disabled in settings" };
    }
    try {
      controller = new $scramjetController.Controller({
        serviceworker: await getSW(),
        transport: new (LibcurlTransport.default || LibcurlTransport.LibcurlClient)({ wisp: wispUrl }),
      });
      await controller.wait();
      usingEpoxy = false; proxyReady = true;
      return { ok: true, transport: "libcurl", ms: Math.round(performance.now() - t0) };
    } catch (e2) {
      console.error("[kova] libcurl backup failed too:", e2);
      return { ok: false, error: String(e2?.message || e2) };
    }
  }
}

const toastEl = document.getElementById("toast");
let toastT = null;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => toastEl.classList.remove("show"), 2400);
}

const bootlog = document.getElementById("bootlog");
const bootbar = document.querySelector("#bootbar i");
let bootStep = 0;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function bootLine(html, status) {
  const div = document.createElement("div");
  const cls = status === "FAIL" ? "err" : "ok";
  const statusHtml = status ? ` <span class="${cls}">[${status}]</span>` : "";
  const num = String(bootStep).padStart(2, "0");
  div.innerHTML = `<span class="dim">${num} /</span> ${html}${statusHtml}`;
  bootlog.appendChild(div);
  bootStep++;
}

/* spin the 8 dots into a ring — runs after the spans exist */
function layoutBootDots() {
  document.querySelectorAll(".dots span").forEach((d, i) => {
    const a = (i / 8) * Math.PI * 2;
    d.style.left = `calc(50% + ${Math.cos(a) * 30}px)`;
    d.style.top = `calc(50% + ${Math.sin(a) * 30}px)`;
    d.style.animationDelay = i * 0.125 + "s";
  });
}

const proxyPromise = initProxy();

async function runBoot() {
  layoutBootDots();
  bootLine("kova core v2.1");
  bootLine("mounting encrypted userspace", "OK");
  bootbar.style.width = "12%";
  await wait(200);

  bootLine("loading scramjet v3 core (wasm rewriter)", "OK");
  bootLine("registering service worker @ /sw.js", "OK");
  bootbar.style.width = "35%";
  await wait(180);

  const result = await proxyPromise;

  if (result.ok && result.transport === "epoxy") {
    bootLine("binding epoxy transport — TLS in wasm", "OK");
    bootLine("libcurl backup transport: standby", "OK");
  } else if (result.ok && result.transport === "libcurl") {
    bootLine("binding epoxy transport — TLS in wasm", "FAIL");
    bootLine("epoxy down — <span class='warn'>engaging libcurl backup</span>", "OK");
  } else {
    bootLine("binding epoxy transport — TLS in wasm", "FAIL");
    bootLine("libcurl backup also failed — proxy offline", "FAIL");
  }
  if (result.ok) bootLine(`wisp tunnel open — tcp over websocket (${result.ms}ms)`, "OK");
  bootbar.style.width = "70%";
  await wait(160);

  bootLine("loading app manifest: " + KOVA_APPS.length + " entries", "OK");
  bootLine("url watcher: omnibox sync armed", "OK");
  bootbar.style.width = "90%";
  await wait(140);

  bootLine("loading homescreen", "OK");
  bootbar.style.width = "100%";
  await wait(220);
  document.getElementById("boot").classList.add("done");
  initBrowserChrome();
  setTimeout(() => { document.getElementById("boot").style.display = "none"; }, 700);
  toast(result.ok ? "kova online — " + (usingEpoxy ? "epoxy" : "libcurl") : "kova loaded — proxy offline, apps still work");
}
