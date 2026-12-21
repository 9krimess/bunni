import React from 'react';
import './light-effects.css';

const clamp = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

/**
 * Mount inside the existing 30/44/92px orb box; fills it, no fixed outer size.
 * level is actual normalized mic amplitude [0,1], not simulated audio.
 * Decorative only: parent owns accessible listening/status copy.
 */
export function LightOrb({ listening = false, level = 0, avatar = false }) {
  const amplitude = listening ? clamp(level, 0, 1, 0) : 0;
  return <span aria-hidden="true" className={`sugar-light-orb${listening ? ' is-listening' : ''}${avatar ? ' is-avatar' : ''}`}
    style={{ '--orb-level': amplitude }}>
    <span className="sugar-light-orb__field" />
    <span className="sugar-light-orb__ring" />
    <span className="sugar-light-orb__core" />
  </span>;
}

/**
 * Same normalized density/speed inputs as PixelSnow integration.
 * density [0,1], default .5 => 16 particles; max 28, 0 => none.
 * speed [0,4], default 1, 0 pauses; opacity default .28; color default white.
 * Fills positioned parent (e.g. #sugar-snow), never intercepts input.
 * Fixed deterministic seeds avoid hydration jitter, no JS animation/timers.
 */
export function LightSnow({ density = 0.5, speed = 1, opacity = 0.28, color = '#ffffff' }) {
  const amount = clamp(density, 0, 1, 0.5);
  const velocity = clamp(speed, 0, 4, 1);
  const count = amount === 0 ? 0 : Math.round(4 + amount * 24);
  return <div className="sugar-light-snow" aria-hidden="true"
    style={{ opacity: clamp(opacity, 0, 1, 0.28), color, '--snow-play': velocity === 0 ? 'paused' : 'running' }}>
    {Array.from({ length: count }, (_, i) => <i key={i} style={{
      left: `${(i * 37.3 + 5) % 100}%`,
      '--snow-size': `${2 + i % 3}px`,
      '--snow-duration': `${(12 + i % 9) / Math.max(0.1, velocity)}s`,
      '--snow-delay': `${-(i * 7.13) % 29}s`,
      '--snow-drift': `${12 + (i % 5) * 10}px`,
    }} />)}
  </div>;
}

/** CSS-only readable replacement for FuzzyText; accepts ordinary span props. */
export function LightFuzzy({ children = '404', className = '', style, ...props }) {
  return <span {...props} className={`sugar-light-fuzzy ${className}`} style={style}>
    <span>{children}</span>
  </span>;
}

/** Optional complete 404, including working navigation (or pass onHome). */
export function Light404({ onHome }) {
  const home = onHome ?? (() => {
    if (typeof window.sugarGo === 'function') window.sugarGo('home');
    else window.location.assign('/');
  });
  return <div className="sugar-404-content sugar-light-404">
    <div className="sugar-light-404__arc" aria-hidden="true">NOT ✦ FOUND ✦ 404 ✦ NOT ✦ FOUND</div>
    <div className="sugar-404-number"><LightFuzzy /></div>
    <p>This page wandered off.</p>
    <button type="button" className="btn pri" onClick={home}>Back to home</button>
  </div>;
}
