/**
 * Sugar effects policy, v1. No upstream sources or DOM attributes are changed.
 *
 * useEffectsMode() => { light, mode, setMode, reasons }. Mount at the root BEFORE
 * heavy effects. Root owns data-effects="light|full" and conditional replacement.
 * mode: "auto" (default), "light", "full"; setMode(value) returns false if invalid.
 * Persistence: localStorage["sugar:effects-mode:v1"] = the plain mode string.
 * Blocked/corrupt storage is harmless; same-tab hooks and other tabs stay synced.
 *
 * window "sugar:effects-mode-set": CustomEvent detail {mode} changes preference.
 * window "sugar:effects-mode-change": detail {light,mode,reasons} on each change
 * (and first subscription). Do not mutate event detail. Native "storage" supported.
 * reasons are observed signals, including advisory signals overridden by "full":
 * manual-light, webgl-unavailable, webgl-context-lost, reduced-motion,
 * low-memory, low-cores, low-fps.
 *
 * Auto thresholds: deviceMemory <= 4 GiB or hardwareConcurrency <= 2, when known;
 * prefers-reduced-motion:reduce; or <28fps for THREE consecutive >=2s foreground
 * windows after a 3s warmup. Frame gaps >1s reset the sample (tab suspension).
 * low-fps latches for this page lifetime, preventing oscillation. Manual full
 * bypasses soft signals, NEVER absent WebGL or a lost live context.
 *
 * One synchronous WebGL probe per module/page, before heavy effects first mount;
 * its context is immediately released. Context loss/restore on real DOM canvases
 * is captured on document. Lost canvases stay unsafe until their restore event;
 * unmount alone deliberately does not declare the GPU recovered. No retry loop.
 * FPS sampling stops in light mode/hidden tabs/without subscribers. Preferences,
 * media query, and context events remain reactive while subscribed.
 * SSR returns auto/full without probing; client evaluates its own capability.
 */
import { useSyncExternalStore } from 'react';

export const EFFECTS_MODE_KEY = 'sugar:effects-mode:v1';
export const EFFECTS_SET_EVENT = 'sugar:effects-mode-set';
export const EFFECTS_CHANGE_EVENT = 'sugar:effects-mode-change';
export const EFFECTS_THRESHOLDS = Object.freeze({
  memoryGB: 4, cores: 2, fps: 28, windowMs: 2000, lowWindows: 3, warmupMs: 3000,
});
const valid = mode => ['auto', 'light', 'full'].includes(mode);
export function readEffectsMode(storage) {
  try { const mode = storage?.getItem(EFFECTS_MODE_KEY); return valid(mode) ? mode : 'auto'; }
  catch { return 'auto'; }
}
export function persistEffectsMode(storage, mode) {
  if (!valid(mode)) return false;
  try { storage?.setItem(EFFECTS_MODE_KEY, mode); return Boolean(storage); }
  catch { return false; }
}
export function decideEffectsMode({
  mode = 'auto', webgl = true, contextLost = false, reducedMotion = false,
  deviceMemory, cores, lowFps = false,
} = {}) {
  if (!valid(mode)) mode = 'auto';
  const reasons = [];
  if (mode === 'light') reasons.push('manual-light');
  if (!webgl) reasons.push('webgl-unavailable');
  if (contextLost) reasons.push('webgl-context-lost');
  if (reducedMotion) reasons.push('reduced-motion');
  if (Number.isFinite(deviceMemory) && deviceMemory > 0 && deviceMemory <= EFFECTS_THRESHOLDS.memoryGB) reasons.push('low-memory');
  if (Number.isFinite(cores) && cores > 0 && cores <= EFFECTS_THRESHOLDS.cores) reasons.push('low-cores');
  if (lowFps) reasons.push('low-fps');
  return Object.freeze({
    mode, light: !webgl || contextLost || mode === 'light' || (mode === 'auto' && reasons.length > 0),
    reasons: Object.freeze(reasons),
  });
}
function probeWebGL() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl || gl.isContextLost()) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch { return false; }
}
const serverSnapshot = decideEffectsMode();
let store;
function createStore() {
  const listeners = new Set();
  const lost = new Set();
  const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let storage;
  try { storage = window.localStorage; } catch { /* private browsing */ }
  let mode = readEffectsMode(storage);
  const webgl = probeWebGL();
  let lowFps = false;
  let snapshot;
  let raf = null;
  let warmup, start, last, frames, badWindows;
  const resetSample = () => {
    warmup = null; start = null; last = null; frames = 0; badWindows = 0;
  };
  const sampling = () => listeners.size > 0 && !snapshot.light && !lowFps && !document.hidden;
  function schedule() {
    if (sampling()) {
      if (raf === null && typeof window.requestAnimationFrame === 'function') raf = window.requestAnimationFrame(tick);
    } else {
      if (raf !== null) window.cancelAnimationFrame(raf);
      raf = null;
      resetSample();
    }
  }
  function publish(announce = false) {
    const next = decideEffectsMode({
      mode, webgl, contextLost: lost.size > 0, reducedMotion: media?.matches,
      deviceMemory: navigator.deviceMemory, cores: navigator.hardwareConcurrency, lowFps,
    });
    const changed = !snapshot || next.mode !== snapshot.mode || next.light !== snapshot.light ||
      next.reasons.join('|') !== snapshot.reasons.join('|');
    if (changed) snapshot = next;
    schedule();
    if (changed) for (const notify of listeners) notify();
    if ((changed || announce) && listeners.size) {
      window.dispatchEvent(new CustomEvent(EFFECTS_CHANGE_EVENT, {
        detail: { ...snapshot, reasons: [...snapshot.reasons] },
      }));
    }
  }
  function tick(now) {
    raf = null;
    if (!sampling()) return;
    if (last !== null && now - last > 1000) resetSample();
    last = now;
    if (warmup === null) warmup = now;
    if (now - warmup >= EFFECTS_THRESHOLDS.warmupMs) {
      if (start === null) { start = now; frames = 0; }
      else frames++;
      if (now - start >= EFFECTS_THRESHOLDS.windowMs) {
        const fps = frames * 1000 / (now - start);
        badWindows = fps < EFFECTS_THRESHOLDS.fps ? badWindows + 1 : 0;
        start = now; frames = 0;
        if (badWindows >= EFFECTS_THRESHOLDS.lowWindows) {
          lowFps = true;
          publish();
        }
      }
    }
    schedule();
  }
  function setMode(next) {
    if (!valid(next)) return false;
    mode = next;
    persistEffectsMode(storage, mode);
    publish();
    return true;
  }
  const storageChanged = event => {
    if (event.key !== null && event.key !== EFFECTS_MODE_KEY) return;
    if (event.storageArea && event.storageArea !== storage) return;
    mode = readEffectsMode(storage);
    publish();
  };
  const modeRequested = event => setMode(event.detail?.mode);
  const onMedia = () => publish();
  const onVisibility = () => { resetSample(); schedule(); };
  const onLost = event => {
    if (event.target?.tagName !== 'CANVAS') return;
    // Required for browsers to attempt restoration; no WebGL commands here.
    event.preventDefault();
    lost.add(event.target);
    publish();
  };
  const onRestored = event => {
    if (lost.delete(event.target)) { resetSample(); publish(); }
  };
  resetSample();
  publish();
  return {
    getSnapshot: () => snapshot,
    setMode,
    subscribe(notify) {
      listeners.add(notify);
      if (listeners.size === 1) {
        window.addEventListener('storage', storageChanged);
        window.addEventListener(EFFECTS_SET_EVENT, modeRequested);
        document.addEventListener('webglcontextlost', onLost, true);
        document.addEventListener('webglcontextrestored', onRestored, true);
        document.addEventListener('visibilitychange', onVisibility);
        if (media?.addEventListener) media.addEventListener('change', onMedia);
        else media?.addListener?.(onMedia);
        // Retain this tab's in-memory choice if persistence is blocked.
        try {
          if (storage) {
            const saved = storage.getItem(EFFECTS_MODE_KEY);
            mode = valid(saved) ? saved : 'auto';
          }
        } catch { /* in-memory preference remains authoritative */ }
        publish(true);
      }
      return () => {
        listeners.delete(notify);
        if (listeners.size) return;
        window.removeEventListener('storage', storageChanged);
        window.removeEventListener(EFFECTS_SET_EVENT, modeRequested);
        document.removeEventListener('webglcontextlost', onLost, true);
        document.removeEventListener('webglcontextrestored', onRestored, true);
        document.removeEventListener('visibilitychange', onVisibility);
        if (media?.removeEventListener) media.removeEventListener('change', onMedia);
        else media?.removeListener?.(onMedia);
        schedule();
      };
    },
  };
}
const noopSubscribe = () => () => {};
export function useEffectsMode() {
  const active = typeof window === 'undefined' ? null : (store ??= createStore());
  const snapshot = useSyncExternalStore(active?.subscribe ?? noopSubscribe,
    active?.getSnapshot ?? (() => serverSnapshot), () => serverSnapshot);
  return { ...snapshot, setMode: active?.setMode ?? (() => false) };
}
