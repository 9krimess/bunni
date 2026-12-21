import { createUsageStore, isQuotaError } from './usage.mjs';

const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));
const $ = id => document.getElementById(id);
let installed;

export function installBridge() {
  if (installed) return installed;
  const w = window;
  const usage = createUsageStore();
  let request = null;
  let sequence = 0;
  let archiveView = false;
  const identify = m => (m._sugarId ||= `m${Date.now()}-${++sequence}`);
  const snapshot = () => ({
    messages: w.AIM.map(m => ({ ...m, id: identify(m) })),
    working: w.AIB, request: request ? { ...request } : null,
    conversations: w.AIH.map(c => ({ ...c, msgs: c.msgs.slice() })),
    currentId: w.AIID, archiveView,
  });
  const publish = () => emit('sugar:ai', snapshot());
  const originalApplyLook = w.applyLook;
  w.applyLook = function () {
    originalApplyLook();
    emit('sugar:settings', { ...w.cfg });
  };
  // One React message tree stays mounted while tokens arrive. TextType runs once,
  // on the complete response (including errors), rather than restarting per token.
  w.aiDraw = function () {
    w.aiStatus(); w.aiBtnState(); publish();
    requestAnimationFrame(() => w.aiBottom());
  };
  const originalProvider = w.sugar.ai.provider;
  w.sugar.ai.provider = async function (messages, context = {}) {
    usage.assert();
    const accountedMessages = context.system ? [{ role: 'system', content: context.system }, ...messages] : messages;
    let reported, remote, streamed = '';
    try {
      const provider = originalProvider;
      if (!provider) throw new Error("I'm not connected to a model yet.");
      const reply = await provider(messages, {
        ...context,
        onToken(chunk) { streamed += chunk; context.onToken?.(chunk); },
        onUsage(value, quota) { reported = value; remote = quota; if (quota) usage.sync(quota); context.onUsage?.(value, quota); },
      });
      const full = typeof reply === 'string' ? reply : streamed;
      usage.charge(accountedMessages, full, reported, remote);
      return full;
    } catch (error) {
      if (streamed) usage.charge(accountedMessages, streamed, reported, remote);
      if (isQuotaError(error)) {
        const limit = new Error(usage.block(error)); limit.status = 429; throw limit;
      }
      throw error;
    }
  };
  w.aiRun = async function () {
    if (w.AIB) return;
    w.AIB = true;
    const controller = w.AIC = new AbortController();
    request = { id: ++sequence, steps: ['Sending your question'], working: true };
    w.aiSave(); w.aiDraw();
    let full = '';
    let failure;
    try {
      if (!w.sugar.ai.provider) throw new Error("I'm not connected to a model yet. Connect a provider to answer here.");
      const result = await w.sugar.ai.provider(w.AIM.filter(m => !m.note).map(m => ({ role: m.role, content: m.content })), {
        signal: controller.signal, system: w.sugar.ai.system, model: w.aiModel().id,
        onToken(chunk) {
          full += chunk;
          if (request.steps.length === 1) {
            request.steps = ['Sending your question', 'Receiving the answer'];
            publish();
          }
        },
      });
      if (w.AIC !== controller) return;
      if (typeof result === 'string' && result) full = result;
      if (!full) throw new Error('The provider returned an empty response. Please try again.');
      w.AIM.push({ role: 'assistant', content: full, model: w.aiModel().id });
    } catch (error) {
      if (w.AIC !== controller) return;
      failure = error;
      if (controller.signal.aborted) {
        w.AIM.push({ role: 'assistant', content: full || 'Generation stopped.', note: !full, model: w.aiModel().id });
      } else {
        w.AIM.push({ role: 'assistant', note: true,
          content: isQuotaError(error) ? error.message : 'Something went wrong: ' + (error?.message || error) });
      }
    } finally {
      // A stopped old request must not overwrite a freshly opened conversation.
      if (w.AIC === controller) {
        w.AIB = false; w.AIC = null;
        request = { ...request, working: false };
        w.aiSave(); w.aiDraw();
      }
    }
    if (failure) throw failure;
    return full;
  };
  w.aiSend = function () {
    const text = $('ai-in').value.trim();
    if (!text || w.AIB) return Promise.resolve();
    // A blocked send still produces an animated assistant explanation.
    try { usage.assert(); } catch (error) {
      w.AIM.push({ role: 'assistant', content: error.message, note: true });
      w.aiDraw(); return Promise.reject(error);
    }
    $('ai-in').value = '';
    w.AIM.push({ role: 'user', content: text });
    w.aiFit();
    return w.aiRun();
  };
  w.aiRegen = function () {
    if (w.AIB) return;
    while (w.AIM.length && w.AIM.at(-1).role === 'assistant') w.AIM.pop();
    if (w.AIM.length) w.aiRun().catch(() => {});
  };
  function stopAndClear() {
    w.AIC?.abort();
    w.AIC = null; w.AIB = false; request = null;
  }
  function openConversation(id) {
    const conversation = w.AIH.find(c => c.id === id);
    if (!conversation) return;
    stopAndClear();
    w.AIID = id; w.AIM = conversation.msgs.map(m => ({ ...m }));
    w.aiHSave(); w.aiDraw();
    if (!(w.AIHPIN && innerWidth >= 1100)) $('ai-hist').hidden = true;
  }
  function commitConversation(id, action) {
    const c = w.AIH.find(item => item.id === id);
    if (!c) return;
    if (action === 'archive') c.archived = true;
    else if (action === 'restore') c.archived = false;
    else if (action === 'delete') w.AIH = w.AIH.filter(item => item.id !== id);
    if (id === w.AIID && action !== 'restore') {
      stopAndClear(); w.AIID = ''; w.AIM = [];
    }
    w.aiHSave(); w.aiDraw();
  }
  w.aiHist = function (open) {
    const panel = $('ai-hist');
    panel.hidden = typeof open === 'boolean' ? !open : !panel.hidden;
    publish();
  };
  $('ai-new').onclick = () => {
    stopAndClear(); w.AIID = ''; w.AIM = [];
    w.aiHSave(); w.aiDraw(); $('ai-in').focus();
  };
  // The original key listener remains intact for compatibility. Capture Enter
  // here so keyboard sends pass through FoldSend's actual pending/result states.
  $('ai-in').addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault(); event.stopImmediatePropagation();
      if (!w.AIB) document.querySelector('#sugar-ai-controls .fold-send')?.click();
    }
  }, true);
  $('ai-send').hidden = true;
  $('ai-send').setAttribute('tabindex', '-1');
  w.sugarReactPet = (host, messages, busy) => {
    messages.forEach(identify);
    emit('sugar:pet', { host, messages: messages.map(m => ({ ...m })), busy });
  };
  // A real volume command is sent to BOTH supported player backends.
  let volume = Number(localStorage.getItem('sugar:volume') ?? $('mp-v').value);
  if (!Number.isFinite(volume)) volume = 80;
  function setVolume(value) {
    volume = Math.max(0, Math.min(100, Math.round(value)));
    $('mp-v').value = String(volume);
    w.yc('setVolume', [volume]);
    try { localStorage.setItem('sugar:volume', String(volume)); } catch {}
    emit('sugar:volume', volume);
  }
  $('mp-v').addEventListener('input', event => setVolume(event.target.value));
  const mediaObserver = new MutationObserver(() => {
    document.querySelectorAll('#m-player video, #m-player audio').forEach(media => {
      if (media.dataset.sugarVolume) return;
      media.dataset.sugarVolume = 'true';
      media.volume = volume / 100;
      media.addEventListener('volumechange', () => {
        const next = Math.round(media.volume * 100);
        if (next !== volume) {
          volume = next; $('mp-v').value = String(next);
          try { localStorage.setItem('sugar:volume', String(next)); } catch {}
          emit('sugar:volume', next);
        }
      });
    });
  });
  mediaObserver.observe($('m-player'), { childList: true, subtree: true });
  w.addEventListener('message', event => {
    if (!w.MF || event.source !== w.MF.contentWindow) return;
    try {
      const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      const next = data?.info?.volume;
      if (typeof next === 'number' && Math.round(next) !== volume) {
        volume = Math.round(next); $('mp-v').value = String(volume);
        localStorage.setItem('sugar:volume', String(volume)); emit('sugar:volume', volume);
      }
    } catch {}
  });
  setVolume(volume);
  const originalGo = w.sugarGo;
  const known = new Set(Object.keys(w.VIEWS));
  function routeFromURL() {
    let hash, path;
    try {
      hash = decodeURIComponent(location.hash.slice(1));
      path = decodeURIComponent(location.pathname.replace(/^\/|\/$/g, ''));
    } catch { return '404'; }
    if (hash) return known.has(hash) && (!path || path === 'index.html' || known.has(path)) ? hash : '404';
    return !path || path === 'index.html' ? 'home' : known.has(path) ? path : '404';
  }
  w.sugarGo = w.go = function (name, keep) {
    name = known.has(name) ? name : '404';
    const requestedURL = location.pathname + location.search + location.hash;
    originalGo(name, keep);
    if (name === '404') history.replaceState(null, '', requestedURL);
    else history.replaceState(null, '', '/#' + name);
    emit('sugar:page', name);
  };
  w.addEventListener('hashchange', () => w.sugarGo(routeFromURL()));
  w.addEventListener('popstate', () => w.sugarGo(routeFromURL()));
  installed = {
    usage, snapshot, settings: () => ({ ...w.cfg }), volume: () => volume, setVolume,
    send: () => w.aiSend(), stop: () => w.AIC?.abort(),
    retry() {
      if (w.AIB) return Promise.resolve();
      if (w.AIM.at(-1)?.note) w.AIM.pop();
      return w.aiRun();
    },
    newChat: () => $('ai-new').click(),
    openConversation, commitConversation,
    toggleArchive() { archiveView = !archiveView; publish(); },
    markdown(text) { return w.aiMd(text).innerHTML; },
    note(text) { w.AIM.push({ role: 'assistant', content: text, note: true }); w.aiDraw(); },
    featured: () => w.api('/trending/movie/week').then(result => (result.results || []).filter(m => m.poster_path).slice(0, 8)),
    movieDetails: movie => { w.openDetail(movie.id, 'movie'); emit('sugar:movie-detail', true); },
    playMovie: movie => {
      const loading = w.openDetail(movie.id, 'movie'); emit('sugar:movie-detail', true);
      return loading.then(() => {
        if ($('mv-player')) w.play({ type: 'movie', id: movie.id, title: movie.title, still: movie.backdrop_path });
      });
    },
  };
  w.sugarBridge = installed;
  // Direct callback references in the old movie buttons continue to work;
  // observe detail visibility rather than replacing their callbacks.
  new MutationObserver(() => emit('sugar:movie-detail', !$('mv-detail').hidden))
    .observe($('mv-detail'), { attributes: true, attributeFilter: ['hidden'] });
  w.aiDraw();
  w.sugarGo(routeFromURL());
  return installed;
}
