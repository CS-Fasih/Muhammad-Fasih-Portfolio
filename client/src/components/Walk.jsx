import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { bySlug } from '../data/projects';
import { ASTRA_AT, BURPLINGS_AT, CITY_AT, FIRST_PHONE, PHONE_ORDER } from '../hall/layout';
import { hasFinePointer, prefersReducedMotion } from '../hooks/useMotion';
import Access from './Access';
import Opening from './Opening';
import StillWalk from './StillWalk';
import Words from './Words';

// How tall each stretch of the walk is, in screens.
const LENGTHS = [1.1, 1.9, ...PHONE_ORDER.map(() => 0.75), 2.1, 1.25, 2, 1.5];
const TOTAL = LENGTHS.reduce((sum, length) => sum + length, 0);
const STARTS = LENGTHS.map((_, index) => LENGTHS.slice(0, index).reduce((sum, length) => sum + length, 0));

// [scene, wall colour, from, to] in walk units; between scenes no words show.
const SCENES = [
  ['hero', 'sea', -1, 0.34],
  ['karachi-bridge-inspection', 'rust', 0.8, 1.86],
  ['apps', 'ochre', FIRST_PHONE + 0.02, ASTRA_AT - 0.14],
  ['astra-launcher', 'plum', ASTRA_AT + 0.06, ASTRA_AT + 0.96],
  ['burplings', 'plum', BURPLINGS_AT + 0.04, BURPLINGS_AT + 0.86],
  ['geoextract', 'pale', CITY_AT + 0.14, CITY_AT + 0.94],
];

function sceneAt(u) {
  const found = SCENES.find(([, , from, to]) => u >= from && u < to);
  if (found) return found[0];
  return null;
}

// The wall colour changes half way between two scenes, words or not.
function wallAt(u) {
  if (u < 0.55) return 'sea';
  if (u < FIRST_PHONE - 0.08) return 'rust';
  if (u < ASTRA_AT - 0.02) return 'ochre';
  if (u < CITY_AT) return 'plum';
  return 'pale';
}

// Some visitors asked their device for less motion or less data.
const wantsStill = () => prefersReducedMotion() || Boolean(navigator.connection?.saveData);

export default function Walk() {
  const [still, setStill] = useState(wantsStill);
  return still ? <StillWalk /> : <LiveWalk onFail={() => setStill(true)} />;
}

function LiveWalk({ onFail }) {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const hallRef = useRef(null);
  const crackRef = useRef(null);
  const steelRef = useRef(null);
  const uRef = useRef(0);
  const navigate = useNavigate();
  const onFailRef = useRef(onFail);
  const [mode, setMode] = useState('loading');
  const [at, setAt] = useState({ scene: 'hero', wall: 'sea', app: 0 });

  const read = useCallback(() => {
    const root = rootRef.current;
    if (!root) return 0;
    // Measured from the section itself: on phones the window height changes
    // whenever the address bar slides away, and the camera would jump.
    const screens = -root.getBoundingClientRect().top / (root.offsetHeight / TOTAL);
    let index = LENGTHS.length - 1;
    while (index > 0 && screens < STARTS[index]) index -= 1;
    return index + Math.min(Math.max((screens - STARTS[index]) / LENGTHS[index], index ? 0 : -1), 1);
  }, []);

  const go = useCallback((u) => {
    const index = Math.min(Math.floor(u), LENGTHS.length - 1);
    const root = rootRef.current;
    const top = window.scrollY + root.getBoundingClientRect().top;
    window.scrollTo({ top: top + (STARTS[index] + (u - index) * LENGTHS[index]) * (root.offsetHeight / TOTAL), behavior: 'smooth' });
  }, []);

  // Words and colours follow the scroll position.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const u = read();
      uRef.current = u;
      hallRef.current?.setTarget(Math.max(0, u));
      const next = {
        scene: sceneAt(u),
        wall: wallAt(u),
        app: Math.min(Math.max(Math.floor(u - FIRST_PHONE + 0.1), 0), PHONE_ORDER.length - 1),
      };
      setAt((current) => (current.scene === next.scene && current.wall === next.wall && current.app === next.app ? current : next));
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [read]);

  // The 3D part is its own download and starts after the first paint.
  useEffect(() => {
    let cancelled = false;
    let hall = null;
    let watcher = null;
    // A picture missing later on is no reason to give up on a running scene.
    let live = false;
    const ready = () => {
      live = true;
      if (!cancelled) setMode('live');
    };
    const fail = () => { if (!cancelled && !live) onFailRef.current(); };

    import('../hall/scene').then(({ default: createHall }) => {
      if (cancelled) return;
      hall = createHall({ canvas: canvasRef.current, onReady: ready, onError: fail });
      hallRef.current = hall;
      hall.setLabel('crack', crackRef.current);
      hall.setLabel('steel', steelRef.current);
      hall.jump(Math.max(0, uRef.current));
      watcher = new IntersectionObserver(([entry]) => (entry.isIntersecting ? hall.start() : hall.stop()));
      watcher.observe(rootRef.current);
      if (import.meta.env.DEV) window.hall = hall;
    }).catch(fail);

    return () => {
      cancelled = true;
      watcher?.disconnect();
      hallRef.current = null;
      hall?.dispose();
    };
  }, []);

  // Pointer position on the stage, from -1 to 1, y up.
  const locate = ({ clientX, clientY, currentTarget }) => {
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    return [((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2];
  };

  const handleMove = (event) => {
    if (!hallRef.current || !hasFinePointer()) return;
    const [x, y] = locate(event);
    hallRef.current.setPointer(x, -y);
    event.currentTarget.style.cursor = hallRef.current.hit(x, y) ? 'pointer' : '';
  };

  const handleClick = (event) => {
    if (!hallRef.current || event.target.closest('a, button')) return;
    const slug = hallRef.current.hit(...locate(event));
    if (slug) navigate(`/work/${slug}`);
  };

  // The bar on top takes its colour from the wall behind it.
  useEffect(() => {
    document.documentElement.dataset.wall = at.wall;
    return () => { delete document.documentElement.dataset.wall; };
  }, [at.wall]);

  const app = bySlug[PHONE_ORDER[at.app]];

  return (
    <section className="walk" ref={rootRef} aria-label="Selected work" style={{ height: `${TOTAL * 100}vh` }}>
      {/* The canvas repeats what the words say, so a click on a phone is only a shortcut. */}
      <div className="walk__stage" data-wall={at.wall} data-mode={mode} onPointerMove={handleMove} onClick={handleClick}>
        <picture className="walk__poster" aria-hidden="true">
          <source media="(max-aspect-ratio: 9/10)" srcSet="/hall/still-hero-tall.webp" />
          <img src="/hall/still-hero.webp" alt="" fetchPriority="high" />
        </picture>
        <canvas ref={canvasRef} aria-hidden="true" />

        <div className="walk__labels" aria-hidden="true">
          <span ref={crackRef}>Crack, 0.98 m</span>
          <span ref={steelRef}>Exposed steel, 0.6 × 1.2 m</span>
        </div>

        <Opening on={at.scene === 'hero'} onEnter={() => go(1.12)} />

        <Words slug="karachi-bridge-inspection" on={at.scene === 'karachi-bridge-inspection'} />

        <article className="words words--apps" data-on={at.scene === 'apps' || undefined}>
          <h2>{app.name}</h2>
          <p>{app.wall}</p>
          <Access project={app} />
          <Link className="go" to={`/work/${app.slug}`}>{`More about ${app.name}`}</Link>
          <nav aria-label="Apps in this room">
            {PHONE_ORDER.map((slug, index) => (
              <button key={slug} type="button" onClick={() => go(FIRST_PHONE + index + 0.4)} aria-current={index === at.app || undefined}>
                {bySlug[slug].name}
              </button>
            ))}
          </nav>
        </article>

        <Words slug="astra-launcher" on={at.scene === 'astra-launcher'} />
        <Words slug="burplings" on={at.scene === 'burplings'} />
        <Words slug="geoextract" on={at.scene === 'geoextract'} />
      </div>
    </section>
  );
}
