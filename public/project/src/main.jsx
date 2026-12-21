import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import ShinyText from './components/ShinyText/ShinyText';
import VariableProximity from './components/VariableProximity/VariableProximity';
import TextType from './components/TextType/TextType';
import Strands from './components/Strands/Strands';
import ThoughtLine from './components/ThoughtLine/ThoughtLine';
import VoicePill from './components/VoicePill/VoicePill';
import FoldSend from './components/FoldSend/FoldSend';
import SwipeRow from './components/SwipeRow/SwipeRow';
import OrbitImages from './components/OrbitImages/OrbitImages';
import LiquidDrag from './components/LiquidDrag/LiquidDrag';
import BellToggle from './components/BellToggle/BellToggle';
import WakeSlider from './components/WakeSlider/WakeSlider';
import SquishSwitch from './components/SquishSwitch/SquishSwitch';
import PixelSnow from './components/PixelSnow/PixelSnow';
import CurvedLoop from './components/CurvedLoop/CurvedLoop';
import FuzzyText from './components/FuzzyText/FuzzyText';
import { HugeiconsIcon } from '@hugeicons/react';
import { Archive02Icon, Delete02Icon } from '@hugeicons/core-free-icons';
import { installBridge } from './bridge';
import { createNotifications } from './notifications';
import { QUOTA } from './usage.mjs';
import shell from './legacy/shell.html?raw';
import './legacy/sugar.css';
import './integration.css';

const $ = id => document.getElementById(id);
const LegacyShell = memo(() => <div id="sugar-original-shell" dangerouslySetInnerHTML={{ __html: shell }} />);
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.body.appendChild(script);
  });
}
function Orb({ listening = false, level, avatar = false }) {
  return <div className={`ai-orb${avatar ? ' av' : ''}`}><Strands listening={listening}
    level={level} glass={!avatar} energy={0.6} /></div>;
}
function Title({ settings }) {
  const containerRef = useRef(null);
  useEffect(() => {
    containerRef.current?.closest('h1')?.setAttribute('aria-label', settings.brand || 'sugar');
  }, [settings.brand]);
  return <span ref={containerRef} className="sugar-title-container">
    <ShinyText text={settings.brand || 'sugar'} color="#b5b5b5" shineColor="#ffffff"
      speed={2} shineWidth={100} softness={0.8} trigger="hover" delay={0.3} glow={0.85} followPointer>
      {settings.variableProximity !== false ? <VariableProximity label={settings.brand || 'sugar'}
        containerRef={containerRef} fromFontVariationSettings="'wght' 400, 'opsz' 9"
        toFontVariationSettings="'wght' 1000, 'opsz' 40" radius={100} falloff="linear"
        smoothing={0.2} scale={1} lift={0} idleWave={false} style={{ fontFamily: 'inherit' }} /> : settings.brand || 'sugar'}
    </ShinyText>
  </span>;
}
function TypeLeaf({ value, revealed, active, last, onDone }) {
  const host = useRef(null);
  const finished = useRef(false);
  useEffect(() => {
    if (!revealed || !active || last || !host.current || finished.current) return;
    const check = () => {
      const typed = Array.from(host.current.querySelectorAll('.text-type__char'), node => node.textContent).join('');
      if (typed === value && !finished.current) { finished.current = true; onDone(); }
    };
    const observer = new MutationObserver(check);
    observer.observe(host.current, { childList: true, subtree: true, characterData: true });
    check();
    return () => observer.disconnect();
  }, [revealed, active, last, value, onDone]);
  return <span ref={host} className="sugar-type-leaf">{revealed && <TextType as="span" text={[value]}
    typingSpeed={75} pauseDuration={1500} deletingSpeed={50} deleteMode="backspace" typeEffect="fade"
    mistakes={0.2} cursorStyle="bar" cursorGlide showCursor={active} loop={false} />}</span>;
}
// Use Sugar's original safe DOM Markdown parser, then animate its text leaves.
// No innerHTML from the provider is ever trusted. Code, links, bold and paragraphs
// retain their existing structure; the animation never receives streaming tokens.
function AnimatedMarkdown({ text, bridge, animate = true }) {
  const [activeLeaf, setActiveLeaf] = useState(0);
  const nodes = useMemo(() => {
    const template = document.createElement('template');
    template.innerHTML = bridge.markdown(text);
    let leaf = 0;
    const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
    let leafCount = 0;
    while (walker.nextNode()) if (walker.currentNode.textContent) leafCount++;
    function nodeToReact(node, path) {
      if (node.nodeType === Node.TEXT_NODE) {
        const value = node.textContent;
        if (!value) return null;
        if (!animate) return value;
        const index = leaf++;
        return <TypeLeaf key={path} value={value} revealed={index <= activeLeaf} active={index === activeLeaf}
          last={index === leafCount - 1} onDone={() => setActiveLeaf(current => Math.max(current, index + 1))} />;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return null;
      const tag = node.tagName.toLowerCase();
      const attrs = { key: path };
      if (tag === 'a') { attrs.href = node.getAttribute('href'); attrs.target = '_blank'; attrs.rel = 'noopener noreferrer'; }
      return React.createElement(tag, attrs, ...Array.from(node.childNodes, (child, i) => nodeToReact(child, `${path}-${i}`)));
    }
    return Array.from(template.content.childNodes, (node, i) => nodeToReact(node, String(i)));
  }, [text, bridge, animate, activeLeaf]);
  return <div className="sugar-animated-markdown">{nodes}</div>;
}
function Messages({ ai, bridge, listening, micLevel }) {
  const host = $('ai-msgs');
  useEffect(() => { requestAnimationFrame(() => host?.scrollTo({ top: host.scrollHeight })); }, [ai.messages.length, ai.working, host]);
  return <>
    {!ai.messages.length && !ai.working ? <div className="ai-empty">
      <Orb listening={listening} level={micLevel} /><h3>How can I help?</h3>
      <p>Ask a question, brainstorm, or think something through.</p>
      <div className="ai-chips">{['Explain something simply', 'Help me write a message', 'Brainstorm ideas', 'Plan my day'].map(text =>
        <button key={text} type="button" className="ai-chip" onClick={() => {
          $('ai-in').value = text + ': '; $('ai-in').dispatchEvent(new Event('input', { bubbles: true })); $('ai-in').focus();
        }}>{text}</button>)}</div>
    </div> : ai.messages.map(message => <div className={`ai-m ${message.role === 'user' ? 'u' : 'a'}`} key={message.id}>
      {message.role !== 'user' && <Orb avatar />}
      <div><div className="ai-b">{message.role === 'user' ? message.content :
        <AnimatedMarkdown text={message.content} bridge={bridge} />}</div>
        {message.role !== 'user' && <div className="ai-tools">
          <button type="button" aria-label="Copy" onClick={() => navigator.clipboard?.writeText(message.content)}>Copy</button>
          {!message.note && message.id === ai.messages.at(-1)?.id && <button type="button" aria-label="Regenerate"
            disabled={ai.working} onClick={() => window.aiRegen()}>Regenerate</button>}
        </div>}
      </div>
    </div>)}
    {ai.request && <div className="sugar-thought" key={ai.request.id}>
      <ThoughtLine working={ai.working} steps={ai.request.steps} label="Thinking…" doneLabel="Thought for"
        glyph="sparkle" fontSize={16} breathPeriod={1.6} breathDepth={0.45} settleDuration={350}
        settleBlur={2} collapsible collapseOnSettle showTimer />
    </div>}
  </>;
}
function History({ ai, bridge }) {
  const tap = useRef(null);
  const conversations = ai.conversations.filter(c => !!c.archived === ai.archiveView).sort((a, b) => b.at - a.at);
  return <div className="sugar-history">
    <button type="button" className="tb sugar-archive-filter" onClick={() => bridge.toggleArchive()}>
      {ai.archiveView ? '← Active conversations' : `Archived (${ai.conversations.filter(c => c.archived).length})`}
    </button>
    {!conversations.length && <p className="mv-note">{ai.archiveView ? 'No archived chats.' : 'No saved chats yet.'}</p>}
    {conversations.map(conversation => <div key={conversation.id} className="sugar-history-entry"
      onPointerDownCapture={event => {
        tap.current = event.target.closest('.sugar-history-open') ? { x: event.clientX, y: event.clientY } : null;
      }}
      onPointerUpCapture={event => {
        const start = tap.current; tap.current = null;
        if (start && Math.abs(start.x - event.clientX) < 8 && Math.abs(start.y - event.clientY) < 8 &&
            !event.currentTarget.querySelector('.swipe-row')?.hasAttribute('data-open')) {
          bridge.openConversation(conversation.id);
        }
      }}><SwipeRow actions={[
      { id: 'delete', label: 'Delete', icon: <HugeiconsIcon icon={Delete02Icon} size={20} /> },
      { id: ai.archiveView ? 'restore' : 'archive', label: ai.archiveView ? 'Restore' : 'Archive',
        icon: <HugeiconsIcon icon={Archive02Icon} size={20} />, dismiss: true },
    ]} onCommit={action => bridge.commitConversation(conversation.id, action.id)}
    actionColor="#e5484d" drawerColor="#3f3f46" rowColor="#1c1c1e" textColor="#fafafa"
    height={64} radius={16} actionWidth={80} direction="left" snapBounce={0.2} resistance={0.55}
    collapseMs={200} commitAt={0.6} fullSwipe>
      <button type="button" className={`sugar-history-open${conversation.id === ai.currentId ? ' on' : ''}`}
        onClick={event => { if (event.detail === 0) bridge.openConversation(conversation.id); }}>
        <b>{conversation.title || 'New chat'}</b><small>{conversation.msgs.length} messages · {new Date(conversation.at).toLocaleDateString()}</small>
      </button>
    </SwipeRow></div>)}
  </div>;
}
function QuotaMeter({ bridge }) {
  const [snapshot, setSnapshot] = useState(bridge.usage.snapshot());
  useEffect(() => {
    const update = () => setSnapshot(bridge.usage.snapshot());
    const unsub = bridge.usage.subscribe(update);
    const timer = setInterval(update, 30_000);
    return () => { unsub(); clearInterval(timer); };
  }, [bridge]);
  const format = value => value.toLocaleString();
  return <details className="sugar-quota" data-blocked={snapshot.blocked || undefined}>
    <summary>AI usage · {format(snapshot.short.remaining)} / 50,000 left · {format(snapshot.week.remaining)} / 300,000 left
      {' · '}{snapshot.shared ? 'shared server count' : 'this browser only'}
      {snapshot.estimated ? ' · estimated' : !snapshot.shared ? ' · local count' : ''}
      {snapshot.blocked ? ' · limit reached' : ''}</summary>
    <div className="sugar-quota-windows">{[
      ['Five-hour tokens', snapshot.short, QUOTA.fiveHourCap, '5 hours'],
      ['Weekly tokens', snapshot.week, QUOTA.weeklyCap, '7 days'],
    ].map(([label, window, cap, length]) => <div key={label}><span>{label}</span>
      <b>{format(window.remaining)} / {format(cap)} left</b>
      <meter min="0" max={cap} value={window.remaining} />
      <small>{window.resetAt ? `Resets ${new Date(window.resetAt).toLocaleString()}` : `Resets ${length} after first request`}</small>
    </div>)}</div>
    {!snapshot.shared && <p>This meter counts only this browser. Other visitors share the AI key, so the provider may run out sooner.
      {snapshot.estimated && ' Token estimate: about 4 characters per token.'} Local windows start with the first request; Nook’s precise reset rule is unverified.</p>}
  </details>;
}
function Composer({ bridge, ai, onVoice }) {
  const [draft, setDraft] = useState($('ai-in').value);
  const [retry, setRetry] = useState(false);
  const [voiceSession, setVoiceSession] = useState(0);
  const [voiceStatus, setVoiceStatus] = useState('');
  const voice = useRef(null);
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  useEffect(() => {
    const update = () => setDraft($('ai-in').value);
    $('ai-in').addEventListener('input', update);
    update();
    return () => $('ai-in')?.removeEventListener('input', update);
  }, [ai, bridge]);
  function cleanupVoice() {
    const current = voice.current;
    if (!current) return;
    cancelAnimationFrame(current.raf);
    current.stream?.getTracks().forEach(track => track.stop());
    current.context?.close();
    onVoice(false, undefined);
  }
  function stopRecording(reason) {
    const current = voice.current;
    if (!current || current.stopping) return;
    current.stopping = true;
    if (['cancel', 'escape', 'blur', 'mic-denied', 'unmount'].includes(reason)) {
      current.cancelled = true;
      current.recognition.abort();
      $('ai-in').value = current.before;
      $('ai-in').dispatchEvent(new Event('input', { bubbles: true }));
      setVoiceStatus(reason === 'mic-denied' ? 'Microphone permission was not granted.' : 'Dictation cancelled.');
    } else { current.recognition.stop(); setVoiceStatus('Review your dictation before sending.'); }
    cleanupVoice();
  }
  function resetVoice() {
    cleanupVoice(); voice.current = null;
    setVoiceSession(value => value + 1);
  }
  async function startRecording() {
    if (!Recognition) return;
    const recognition = new Recognition();
    const current = voice.current = { recognition, before: $('ai-in').value, cancelled: false };
    recognition.lang = navigator.language || 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = event => {
      if (current.cancelled) return;
      const text = Array.from(event.results, result => result[0].transcript).join(' ');
      $('ai-in').value = [current.before, text].filter(Boolean).join(' ');
      $('ai-in').dispatchEvent(new Event('input', { bubbles: true }));
    };
    recognition.onerror = event => {
      setVoiceStatus(event.error === 'not-allowed' ? 'Microphone permission was not granted.' : `Dictation stopped: ${event.error}.`);
      resetVoice();
    };
    recognition.onend = () => {
      if (!current.cancelled) setVoiceStatus('Review your dictation before sending.');
      if (voice.current === current) resetVoice();
    };
    try {
      recognition.start();
      onVoice(true, 0);
      setVoiceStatus('Listening… tap to finish or slide left to cancel.');
      // SpeechRecognition does not expose its audio stream. This short-lived
      // analyser drives Strands from actual microphone amplitude.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (voice.current !== current || current.stopping) { stream.getTracks().forEach(t => t.stop()); return; }
      current.stream = stream;
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      current.context = new AudioContext();
      const analyser = current.context.createAnalyser();
      analyser.fftSize = 256;
      current.context.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      function tick() {
        if (voice.current !== current || current.stopping) return;
        analyser.getByteTimeDomainData(data);
        const rms = Math.sqrt(data.reduce((total, sample) => total + ((sample - 128) / 128) ** 2, 0) / data.length);
        onVoice(true, Math.min(1, rms * 5));
        current.raf = requestAnimationFrame(tick);
      }
      tick();
    } catch {
      current.cancelled = true;
      recognition.abort();
      setVoiceStatus('Could not start the microphone. Check browser permission and HTTPS.');
      resetVoice();
    }
  }
  useEffect(() => () => { stopRecording('unmount'); }, []);
  return <>
    <span title={Recognition ? 'Dictate; speech stays in the composer until you send.' : 'This browser does not support speech recognition.'}>
      <VoicePill key={voiceSession} accentColor="#fafafa" iconColor="#d4d4d8" background="#1c1c1e" size={28}
        shape="pill" reach={8} showTime waveform slideToCancel cancelDistance={64} attack={40} release={240}
        sensitivity={1} floor={0.1} openDuration={200} pressScale={0.95} mode="auto" holdAfter={300}
        reactive="mic" disabled={!Recognition || ai.working} onStart={startRecording}
        onStop={({ reason }) => stopRecording(reason)} />
    </span>
    <FoldSend onSend={async () => {
      if (draft.trim()) await bridge.send(); else if (retry) await bridge.retry();
      setRetry(false);
    }} onError={() => setRetry(true)} label="Send message" pendingLabel="Sending" successLabel="Sent"
      retryLabel="Try again" background="#242426" color="#fafafa" successColor="#8cd8b6" errorColor="#f29b91"
      width={166} height={50} radius={15} foldDuration={480} flightDuration={570} resetDelay={1700}
      disabled={!draft.trim() && !retry && !ai.working} />
    {ai.working && <button type="button" className="sugar-stop btn" aria-label="Stop generation" onClick={() => bridge.stop()}>Stop</button>}
    {voiceStatus && <span role="status" className="sugar-voice-status">{voiceStatus}</span>}
  </>;
}
function MovieHero({ bridge, visible }) {
  const [movies, setMovies] = useState([]);
  const [selected, setSelected] = useState(0);
  const [externalIndex, setExternalIndex] = useState(0);
  const [externalSelection, setExternalSelection] = useState(0);
  const [error, setError] = useState('');
  const orbit = useRef(null);
  useEffect(() => {
    let live = true;
    bridge.featured().then(items => { if (live) setMovies(items); })
      .catch(() => { if (live) setError('Featured movies could not load. The original catalogue and search are still available below.'); });
    return () => { live = false; };
  }, [bridge]);
  useEffect(() => {
    orbit.current?.querySelectorAll('[data-orbit-item]').forEach((node, index) => {
      node.setAttribute('aria-pressed', String(index === selected));
    });
  }, [selected, movies]);
  const items = useMemo(() => movies.map(movie => ({
    title: movie.title, image: `/tmdb-image/w500${movie.poster_path}`,
    alt: movie.title, background: '#111c2c', color: '#d4efff', imageScale: 0.85,
  })), [movies]);
  if (!visible) return null;
  if (error) return <p className="mv-note">{error}</p>;
  if (!movies.length) return <p className="mv-note">Loading featured movies…</p>;
  const movie = movies[selected];
  return <section className="sugar-featured hero" aria-label="Featured movies"
    style={{ backgroundImage: `linear-gradient(90deg,rgba(8,14,26,.95),rgba(8,14,26,.7)),url(https://image.tmdb.org/t/p/w1280${movie.backdrop_path || movie.poster_path})` }}>
    <div className="sugar-featured-copy"><span className="sugar-featured-label">Featured movie</span>
      <h2 data-selected-movie={movie.id}>{movie.title}</h2>
      <p className="sugar-featured-meta">{movie.release_date?.slice(0, 4)} · ★ {movie.vote_average?.toFixed(1)}</p>
      <p className="sugar-featured-overview">{movie.overview}</p>
      <div className="btns"><button type="button" className="btn" onClick={() => bridge.movieDetails(movie)}>Movie details</button>
        <button type="button" className="btn pri" onClick={() => bridge.playMovie(movie)}>Watch options</button></div>
    </div>
    <div className="sugar-featured-showcase">
      <div className="sugar-movie-orbit" ref={orbit}><OrbitImages
        images={movies.map(item => ({ src: `https://image.tmdb.org/t/p/w342${item.poster_path}`, alt: item.title }))}
        shape="ellipse" radiusX={340} radiusY={80} rotation={-8} duration={30} itemSize={90} depth={0.6}
        showPath baseWidth={820} height="100%" centerContent={<h2>Movies</h2>}
        onItemClick={index => { setSelected(index); setExternalIndex(index); setExternalSelection(value => value + 1); }} /></div>
      <div className="sugar-movie-liquid"><LiquidDrag key={externalSelection} items={items} initialIndex={externalIndex}
        duration={0.85} dragSensitivity={1} distortion={1} dispersion={1} shine={1} titleSize={1}
        imageSize={1} rotateImages={false} fontFamily="Helvetica Neue, Arial, sans-serif" fontWeight={500}
        maxDpr={2} draggable keyboard showArrows loop onIndexChange={setSelected} ariaLabel="Featured movie selector" /></div>
    </div>
  </section>;
}
function NotFound() {
  return <div className="sugar-404-content">
    <CurvedLoop marqueeText="NOT ✦ FOUND ✦ 404 ✦ NOT ✦ FOUND ✦" shape="arc" speed={2} curveAmount={400}
      direction="left" fontSize={96} fontWeight={700} letterSpacing={0} separator="" outline={false}
      scrollBoost={0} edgeFade={0} interactive pauseOnHover={false} />
    <div className="sugar-404-number"><FuzzyText colorSplit={0} trigger="hover" direction="horizontal"
      baseIntensity={0.2} hoverIntensity={0.5} fuzzRange={30} sliceSize={1} fps={60} transitionDuration={0}
      intro introDuration={1400} letterSpacing={0} enableHover clickEffect={false} glitchMode={false}
      glitchInterval={2000} glitchDuration={200}>404</FuzzyText></div>
    <p>This page wandered off.</p><button type="button" className="btn pri" onClick={() => window.sugarGo('home')}>Back to home</button>
  </div>;
}
function App() {
  const [bridge, setBridge] = useState(null);
  const [ai, setAi] = useState(null);
  const [settings, setSettings] = useState({});
  const [switches, setSwitches] = useState([]);
  const [volume, setVolume] = useState(80);
  const [movieVisible, setMovieVisible] = useState(true);
  const [page, setPage] = useState('home');
  const [voice, setVoice] = useState({ listening: false, level: undefined });
  const [pet, setPet] = useState(null);
  const [notifications, setNotifications] = useState(null);
  const [servers, setServers] = useState([]);
  const [notificationHost, setNotificationHost] = useState(null);
  const [failure, setFailure] = useState('');
  useEffect(() => {
    let active = true;
    (async () => {
      const initialURL = location.href;
      for (let i = 0; i < 3; i++) await loadScript(`/legacy-${i}.js`);
      history.replaceState(null, '', initialURL);
      // Prepare React-owned portal hosts before creating the bridge snapshot.
      const title = document.querySelector('.brand h1');
      title.dataset.reactTitle = 'true'; title.setAttribute('aria-label', window.cfg.brand || 'sugar'); title.replaceChildren();
      $('ai-msgs').replaceChildren(); $('ai-hl').replaceChildren();
      const headerOrb = document.querySelector('.ai-h>.ai-orb'); headerOrb.id = 'sugar-header-orb';
      const volumeHost = document.createElement('div'); volumeHost.id = 'sugar-volume';
      $('mp-v').after(volumeHost); $('mp-v').hidden = true;
      const targets = Array.from(document.querySelectorAll('#page-settings input[type="checkbox"]')).map(input => {
        const host = document.createElement('span'); host.className = 'sugar-switch-host';
        host.setAttribute('data-setting', input.closest('label')?.textContent.trim() || input.id);
        input.hidden = true; input.after(host);
        return { input, host, label: input.closest('label')?.textContent.trim() || input.id };
      });
      const adapter = installBridge();
      const manager = createNotifications();
      if (active) {
        setSwitches(targets); setSettings(adapter.settings()); setAi(adapter.snapshot()); setVolume(adapter.volume());
        setPage(document.body.dataset.page); setBridge(adapter); setNotifications(manager);
        document.documentElement.dataset.sugarReady = 'true';
      }
    })().catch(() => setFailure('Sugar could not initialize. Refresh the page or check that all project files were deployed.'));
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!bridge) return;
    const onAi = event => setAi(event.detail);
    const onSettings = event => setSettings(event.detail);
    const onVolume = event => setVolume(event.detail);
    const onPage = event => setPage(event.detail);
    const onPet = event => setPet(event.detail);
    const onDetail = event => setMovieVisible(!event.detail);
    window.addEventListener('sugar:ai', onAi); window.addEventListener('sugar:settings', onSettings);
    window.addEventListener('sugar:volume', onVolume); window.addEventListener('sugar:page', onPage);
    window.addEventListener('sugar:pet', onPet); window.addEventListener('sugar:movie-detail', onDetail);
    return () => {
      window.removeEventListener('sugar:ai', onAi); window.removeEventListener('sugar:settings', onSettings);
      window.removeEventListener('sugar:volume', onVolume); window.removeEventListener('sugar:page', onPage);
      window.removeEventListener('sugar:pet', onPet); window.removeEventListener('sugar:movie-detail', onDetail);
    };
  }, [bridge]);
  useEffect(() => {
    if (!notifications) return;
    function refresh() {
      const side = document.querySelector('#chat-root .c-side');
      let host = side?.querySelector('.sugar-server-notifications');
      if (side && !host) { host = document.createElement('div'); host.className = 'sugar-server-notifications'; side.querySelector('.c-sh')?.after(host); }
      setNotificationHost(host || null);
      setServers(notifications.snapshot());
    }
    const unsub = notifications.subscribe(refresh);
    const onRender = () => { notifications.refresh(); notifications.poll(); };
    window.addEventListener('sugar:chat-render', onRender);
    window.addEventListener('sugar:page', onRender);
    document.addEventListener('visibilitychange', onRender);
    const interval = setInterval(() => notifications.poll(), 15_000);
    refresh(); notifications.poll();
    return () => {
      unsub(); clearInterval(interval);
      window.removeEventListener('sugar:chat-render', onRender); window.removeEventListener('sugar:page', onRender);
      document.removeEventListener('visibilitychange', onRender);
    };
  }, [notifications]);
  const portal = (content, target, key) => target ? createPortal(content, target, key) : null;
  return <><LegacyShell />{failure && <div className="sugar-start-error" role="alert">{failure}</div>}
    {bridge && <>
      {portal(<Title settings={settings} />, document.querySelector('.brand h1'), 'title')}
      {portal(settings.snow !== false && <PixelSnow color="#ffffff" variant="snowflake"
        density={(settings.snowDensity ?? 50) / 100} speed={(settings.snowSpeed ?? 100) / 100}
        wind={0.25} flakeSize={1} pixelSize={3} glow={0.8} opacity={0.28} mouseInteraction />, $('sugar-snow'), 'snow')}
      {portal(page === 'ai' && <Strands listening={voice.listening} level={voice.level} />, $('sugar-header-orb'), 'header-orb')}
      {portal(<Messages ai={ai} bridge={bridge} listening={voice.listening} micLevel={voice.level} />, $('ai-msgs'), 'messages')}
      {portal(<History ai={ai} bridge={bridge} />, $('ai-hl'), 'history')}
      {portal(<QuotaMeter bridge={bridge} />, $('sugar-ai-usage'), 'quota')}
      {portal(<Composer bridge={bridge} ai={ai} onVoice={(listening, level) => setVoice({ listening, level })} />, $('sugar-ai-controls'), 'composer')}
      {portal(<WakeSlider value={volume} min={0} max={100} step={1} bars={32} height={56} restHeight={12}
        gap={4} fillColor="#f5f5f5" trackColor="#27272a" sensitivity={1} reach={6} skew={0.6} glide={0.3}
        smoothing={100} showValue ariaLabel="Music volume" onChange={bridge.setVolume} />, $('sugar-volume'), 'volume')}
      {switches.map(({ input, host, label }) => portal(<SquishSwitch checked={!!input.checked}
        onChange={value => { input.checked = value; input.dispatchEvent(new Event('change', { bubbles: true })); setSettings(bridge.settings()); }}
        ariaLabel={label} trackColor="#252528" trackOnColor="#f5f5f5" width={76} height={38}
        radius={19} speed={50} stretch={36} hoverScale={1.035} colorDuration={320} />, host, label))}
      {portal(page === 'movies' && <MovieHero bridge={bridge} visible={movieVisible} />, $('sugar-movie-hero'), 'movies')}
      {portal(page === '404' && <NotFound />, $('sugar-404'), '404')}
      {portal(servers.map(server => <div className="sugar-server-bell" key={server.id}><span>{server.name}</span>
        <BellToggle pressed={server.enabled} onChange={enabled => notifications.toggle(server.id, enabled)}
          offLabel="Notify me" onLabel="You'll be notified" color="#f5f5f5" background="#1c1c1f"
          onColor="#18181b" onBackground="#f5f5f5" size="md" radius={22} ringAmplitude={17}
          ringPasses={5} ringDecay={1} ringDuration={820} ringPivot={16} crossfadeMs={200} revealBounce={0}
          count={server.unread} badge badgeColor="#ef4444" waves clapper={false} />
      </div>), notificationHost, 'bells')}
      {pet?.host?.isConnected && portal(<>
        {!pet.messages.length && <div className="pet-hi"><AnimatedMarkdown text="Meow! Ask me anything. (im meowity)" bridge={bridge} /></div>}
        {pet.messages.map((message, index) => <div className={`pet-m ${message.role === 'user' ? 'u' : 'a'}`} key={message._sugarId}>
          {message.role === 'user' ? message.content : pet.busy && index === pet.messages.length - 1 ?
            <ThoughtLine working steps={['Asking your provider']} label="Thinking…" fontSize={13} /> :
            <AnimatedMarkdown text={message.content} bridge={bridge} />}
        </div>)}
      </>, pet.host, 'pet')}
    </>}
  </>;
}
createRoot($('root')).render(<App />);
