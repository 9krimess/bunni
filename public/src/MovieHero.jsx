import { useEffect, useMemo, useRef, useState } from 'react';
import OrbitImages from './components/OrbitImages/OrbitImages';
import LiquidDrag from './components/LiquidDrag/LiquidDrag';
import './movie-hero.css';

// TMDB backdrops are 16:9. LiquidDrag (unmodified) letterboxes each image into
// a square texture at 0.8 width / 0.45 height and centres it slightly below
// the middle of the canvas. These helpers derive the imageSize prop that makes
// that artwork cover the whole canvas ("object-fit: cover") for the current
// hero aspect, with a small margin for the slide parallax.
const BACKDROP = { w: 0.8, h: 0.45 };
const POSTER = { w: (0.8 * (2 / 3)) / 1.5, h: 0.8 / 1.5 };
function coverSide(aspect, art) {
  const scale = Math.min(1, aspect / 1.9);
  const centreY = 0.59 + 0.02 * (1 - scale);
  const widthNeed = (2 * 0.56 * aspect) / art.w;
  const heightNeed = (2 * (Math.max(centreY, 1 - centreY) + 0.025)) / art.h;
  return Math.max(widthNeed, heightNeed);
}
function coverImageSize(width, height) {
  if (!width || !height) return 3;
  const aspect = width / height;
  const unit = Math.min(1, aspect * 0.8);
  return Math.round((coverSide(aspect, BACKDROP) / (1.094 * unit)) * 100) / 100;
}
const backdropOf = (movie, size = 'w1280') => movie.backdrop_path
  ? `/tmdb-image/${size}${movie.backdrop_path}` : `/tmdb-image/w780${movie.poster_path}`;
const directBackdrop = movie => movie.backdrop_path
  ? `https://image.tmdb.org/t/p/w1280${movie.backdrop_path}` : `https://image.tmdb.org/t/p/w780${movie.poster_path}`;

function Arrow({ step, onClick }) {
  return <button type="button" className={`mvh-arrow liquid-drag__arrow liquid-drag__${step < 0 ? 'prev' : 'next'}`}
    aria-label={step < 0 ? 'Previous slide' : 'Next slide'} onClick={onClick}>
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: step < 0 ? 'rotate(180deg)' : undefined }}>
      <path d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  </button>;
}

// Lightweight stand-in: same artwork, CSS pan + crossfade, same swipe/keys/arrows.
function LightBackdrop({ movies, selected, onSelect }) {
  const host = useRef(null);
  const drag = useRef(null);
  const [trail, setTrail] = useState(() => [{ id: 0, index: selected }]);
  const [shift, setShift] = useState(0);
  const count = movies.length;
  useEffect(() => {
    setTrail(list => list[list.length - 1].index === selected ? list
      : [...list.slice(-1), { id: list[list.length - 1].id + 1, index: selected }]);
  }, [selected]);
  const go = step => count > 1 && onSelect((((selected + step) % count) + count) % count);
  const down = e => {
    if (!e.isPrimary || e.button !== 0 || count < 2 || e.target.closest('button')) return;
    host.current.setPointerCapture(e.pointerId);
    host.current.focus({ preventScroll: true });
    drag.current = { id: e.pointerId, x: e.clientX, time: e.timeStamp, width: host.current.clientWidth };
  };
  const move = e => {
    if (drag.current?.id !== e.pointerId) return;
    setShift(Math.max(-1, Math.min(1, (e.clientX - drag.current.x) / drag.current.width)));
  };
  const up = e => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    const delta = (e.clientX - d.x) / d.width;
    const flick = e.timeStamp - d.time < 260 && Math.abs(delta) > 0.04;
    setShift(0);
    if (e.type === 'pointerup' && (Math.abs(delta) > 0.15 || flick)) go(delta < 0 ? 1 : -1);
  };
  const movie = movies[selected];
  return <div ref={host} className="mvh-light" role="region" aria-roledescription="carousel"
    aria-label="Featured movie selector" tabIndex={0} style={{ touchAction: 'pan-y pinch-zoom' }}
    onKeyDown={e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1); }
    }}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}>
    {trail.map((layer, i) => <div key={layer.id} className={`mvh-light__layer${i === trail.length - 1 ? ' is-current' : ''}`}
      style={i === trail.length - 1 ? { '--mvh-shift': `${shift * 4}%` } : undefined}>
      <img alt="" draggable={false} src={directBackdrop(movies[layer.index])} />
    </div>)}
    <span className="liquid-drag__status mvh-sr" aria-live="polite" aria-atomic="true">{selected + 1} of {count}. {movie.title}</span>
    {count > 1 && [-1, 1].map(step => <Arrow key={step} step={step} onClick={() => go(step)} />)}
  </div>;
}

export default function MovieHero({ bridge, visible, lightEffects = false }) {
  const [movies, setMovies] = useState([]);
  const [selected, setSelected] = useState(0);
  const [externalSelection, setExternalSelection] = useState(0);
  const liquidKey = useRef('');
  const liquidStart = useRef(0);
  const [error, setError] = useState('');
  const [imageSize, setImageSize] = useState(3);
  const hero = useRef(null);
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
  }, [selected, movies, visible, lightEffects]);
  const ready = visible && !error && movies.length > 0;
  useEffect(() => {
    const node = hero.current;
    if (!ready || !node) return;
    const measure = () => setImageSize(coverImageSize(node.clientWidth, node.clientHeight));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ready]);
  // Artwork is the slide; the title texture is painted fully transparent
  // because the hero's own HTML title already names the movie.
  const items = useMemo(() => movies.map(movie => ({
    title: movie.title, image: backdropOf(movie), alt: '', background: '#0a111d',
    color: 'rgba(0,0,0,0)', imageScale: movie.backdrop_path ? 1 : coverSide(2.6, POSTER) / coverSide(2.6, BACKDROP),
  })), [movies]);
  const orbitImages = useMemo(() => movies.map(item => ({
    src: `https://image.tmdb.org/t/p/w342${item.poster_path}`, alt: item.title })), [movies]);
  const pick = index => { setSelected(index); setExternalSelection(value => value + 1); };
  // LiquidDrag has no controlled index: remount it at the shared selection after an
  // orbit pick, a light/full switch, or returning from details.
  const key = `${externalSelection}:${lightEffects}:${visible}`;
  if (liquidKey.current !== key) { liquidKey.current = key; liquidStart.current = selected; }
  if (!visible) return null;
  if (error) return <p className="mv-note">{error}</p>;
  if (!movies.length) return <p className="mv-note">Loading featured movies…</p>;
  const movie = movies[selected] ?? movies[0];
  return <section ref={hero} className={`sugar-featured hero mvh${lightEffects ? ' mvh--light' : ''}`} aria-label="Featured movies">
    <div className="mvh-stage">
      {lightEffects
        ? <LightBackdrop movies={movies} selected={selected} onSelect={setSelected} />
        : <LiquidDrag key={key} items={items} initialIndex={liquidStart.current}
          duration={0.85} dragSensitivity={1} distortion={1} dispersion={1} shine={1} titleSize={1}
          imageSize={imageSize} rotateImages={false} fontFamily="Manrope, system-ui, sans-serif" fontWeight={700}
          maxDpr={2} draggable keyboard showArrows loop onIndexChange={setSelected}
          className="mvh-liquid" ariaLabel="Featured movie selector" />}
    </div>
    <div className="mvh-scrim" aria-hidden="true" />
    <div className="sugar-featured-copy mvh-copy"><span className="sugar-featured-label">Featured movie</span>
      <h2 data-selected-movie={movie.id}>{movie.title}</h2>
      <p className="sugar-featured-meta">{movie.release_date?.slice(0, 4)} · ★ {movie.vote_average?.toFixed(1)}</p>
      <p className="sugar-featured-overview">{movie.overview}</p>
      <div className="btns"><button type="button" className="btn" onClick={() => bridge.movieDetails(movie)}>Movie details</button>
        <button type="button" className="btn pri" onClick={() => bridge.playMovie(movie)}>Watch options</button></div>
    </div>
    <div className="sugar-movie-orbit mvh-orbit" ref={orbit}><OrbitImages images={orbitImages}
      shape="ellipse" radiusX={340} radiusY={80} rotation={-8} duration={30} itemSize={90} depth={0.6}
      showPath baseWidth={820} height="100%" centerContent={<h2>Movies</h2>} onItemClick={pick} /></div>
    <p className="mvh-count" aria-hidden="true"><b>{String(selected + 1).padStart(2, '0')}</b> / {String(movies.length).padStart(2, '0')}<span>Swipe artwork</span></p>
  </section>;
}
