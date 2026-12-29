import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { bySlug, iconFile } from '../data/projects';
import { ASTRA_AT, BURPLINGS_AT, CITY_AT, FIRST_PHONE, PHONE_ORDER } from '../hall/layout';
import useMedia, { LOW, UPRIGHT } from '../hooks/useMedia';
import usePageWall from '../hooks/usePageWall';
import useStops from '../hooks/useStops';
import { hasFinePointer, prefersReducedMotion } from '../hooks/useMotion';
import Opening from './Opening';
import StillWalk from './StillWalk';
import Words from './Words';

// How tall each stretch of the walk is, in screens.
const measure = (lengths) => ({
  lengths,
  total: lengths.reduce((sum, length) => sum + length, 0),
  starts: lengths.map((_, index) => lengths.slice(0, index).reduce((sum, length) => sum + length, 0)),
});
const WIDE = measure([1.1, 1.9, ...PHONE_ORDER.map(() => 0.75), 2.1, 1.25, 2, 1.5]);
const PHONE = measure([0.9, 1.15, ...PHONE_ORDER.map(() => 0.8), 1.25, 1, 1.35, 1]);

// On phones a swipe comes to rest at one of these places.
const STOPS = [0, 1.4, ...PHONE_ORDER.map((_, index) => FIRST_PHONE + index + 0.49), ASTRA_AT + 0.6, BURPLINGS_AT + 0.48, CITY_AT + 0.6];

const screensTo = ({ lengths, starts }, u) => {
  const index = Math.min(Math.floor(u), lengths.length - 1);
  return starts[index] + (u - index) * lengths[index];
};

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

// Height of the bar on top on phones, plus some air.
const BAR = 62;

const matches = (query) => window.matchMedia(query).matches;

// Some visitors asked their device for less motion or less data.
const wantsStill = () => prefersReducedMotion() || Boolean(navigator.connection?.saveData);

export default function Walk() {
  const [still, setStill] = useState(wantsStill);
  return still ? <StillWalk /> : <LiveWalk onFail={() => setStill(true)} />;
}

function LiveWalk({ onFail }) {
  const phone = useMedia(`${UPRIGHT}, ${LOW}`);
  const plan = phone ? PHONE : WIDE;
  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const hallRef = useRef(null);
  const crackRef = useRef(null);
  const steelRef = useRef(null);
  const uRef = useRef(0);
  const dragRef = useRef(null);
  const navigate = useNavigate();
  const onFailRef = useRef(onFail);
  const planRef = useRef(plan);
  const [mode, setMode] = useState('loading');
  const [at, setAt] = useState({ scene: 'hero', wall: 'sea', app: 0, out: false });

  const read = useCallback(() => {
    const root = rootRef.current;
    if (!root) return 0;
    const { lengths, starts, total } = plan;
    // Measured from the section itself: on phones the window height changes
    // whenever the address bar slides away, and the camera would jump.
    const screens = -root.getBoundingClientRect().top / (root.offsetHeight / total);
    let index = lengths.length - 1;
    while (index > 0 && screens < starts[index]) index -= 1;
    return index + Math.min(Math.max((screens - starts[index]) / lengths[index], index ? 0 : -1), 1);
  }, [plan]);

  const go = (u) => {
    const root = rootRef.current;
    const top = window.scrollY + root.getBoundingClientRect().top;
    window.scrollTo({ top: top + screensTo(plan, u) * (root.offsetHeight / plan.total), behavior: 'smooth' });
  };

  const getStops = useCallback(() => {
    const root = rootRef.current;
    const top = window.scrollY + root.getBoundingClientRect().top;
    return STOPS.map((u) => top + screensTo(PHONE, u) * (root.offsetHeight / PHONE.total));
  }, []);
  useStops(phone, getStops);

  // On phones the exhibits are fitted into the space the words leave free:
  // above them when the screen is upright, beside them when it is not.
  const setFrame = useCallback(() => {
    const words = stageRef.current?.querySelector('.words');
    if (!words || !hallRef.current) return;
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = words;
    if (matches(UPRIGHT)) hallRef.current.setFrame({ left: 0, top: BAR, bottom: offsetTop - 10 });
    else if (matches(LOW)) hallRef.current.setFrame({ left: offsetLeft + offsetWidth + 20, top: offsetTop + 4, bottom: offsetTop + offsetHeight });
    else hallRef.current.setFrame(null);
  }, []);

  // Words and colours follow the scroll position.
  useEffect(() => {
    let frame = 0;
    let width = window.innerWidth;
    const update = () => {
      frame = 0;
      const root = rootRef.current;
      if (!root) return;
      const u = read();
      uRef.current = u;
      hallRef.current?.setTarget(Math.max(0, u));
      const next = {
        // Past the building: the page below has its own colours.
        out: root.getBoundingClientRect().bottom < 90,
        scene: sceneAt(u),
        wall: wallAt(u),
        app: Math.min(Math.max(Math.floor(u - FIRST_PHONE + 0.08), 0), PHONE_ORDER.length - 1),
      };
      setAt((current) => (Object.keys(next).every((key) => current[key] === next[key]) ? current : next));
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    // Turning the phone keeps the exhibit that was in view.
    const stay = () => {
      const root = rootRef.current;
      const u = uRef.current;
      if (!root || u <= 0 || u >= plan.lengths.length) return;
      const top = window.scrollY + root.getBoundingClientRect().top;
      window.scrollTo({ top: top + screensTo(plan, u) * (root.offsetHeight / plan.total), behavior: 'instant' });
    };
    const resized = () => {
      setFrame();
      // The address bar changes only the height, and nothing may move then.
      if (window.innerWidth !== width) stay();
      width = window.innerWidth;
      schedule();
    };
    if (planRef.current !== plan) stay();
    planRef.current = plan;
    setFrame();
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', resized);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', resized);
    };
  }, [plan, read, setFrame]);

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
      setFrame();
      hall.jump(Math.max(0, uRef.current));
      watcher = new IntersectionObserver(([entry]) => (entry.isIntersecting ? hall.start() : hall.stop()));
      watcher.observe(rootRef.current);
      if (import.meta.env.DEV) {
        window.hall = hall;
        window.walkTo = (u) => { const root = rootRef.current; window.scrollTo(0, screensTo(planRef.current, u) * (root.offsetHeight / planRef.current.total)); };
      }
    }).catch(fail);

    return () => {
      cancelled = true;
      watcher?.disconnect();
      hallRef.current = null;
      hall?.dispose();
    };
  }, [setFrame]);

  // Pointer position on the stage, from -1 to 1, y up.
  const locate = ({ clientX, clientY, currentTarget }) => {
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    return [((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2];
  };

  const handleMove = (event) => {
    if (!hallRef.current) return;
    // On phones a finger dragged sideways walks round the exhibit. Up and down
    // stays with the page, see touch-action in walk.css.
    if (event.pointerType === 'touch') {
      const start = dragRef.current;
      if (start === null || !phone) return;
      const across = (event.clientX - start) / (Math.min(event.currentTarget.clientWidth, 480) * 0.42);
      hallRef.current.setPointer(Math.min(Math.max(-across, -1.5), 1.5), 0);
      return;
    }
    if (!hasFinePointer()) return;
    const [x, y] = locate(event);
    hallRef.current.setPointer(x, -y);
    event.currentTarget.style.cursor = hallRef.current.hit(x, y) ? 'pointer' : '';
  };

  const handleDown = (event) => { if (event.pointerType === 'touch') dragRef.current = event.clientX; };
  const handleUp = (event) => {
    if (event.pointerType !== 'touch') return;
    dragRef.current = null;
    if (phone) hallRef.current?.setPointer(0, 0);
  };

  const handleClick = (event) => {
    if (!hallRef.current || event.target.closest('a, button')) return;
    const slug = hallRef.current.hit(...locate(event));
    if (slug) navigate(`/work/${slug}`);
  };

  usePageWall(at.out ? null : at.wall);

  const app = bySlug[PHONE_ORDER[at.app]];

  return (
    <section className="walk" ref={rootRef} aria-label="Selected work" style={{ height: `${plan.total * 100}vh` }}>
      {/* The canvas repeats what the words say, so a click on a phone is only a shortcut. */}
      <div className="walk__stage" ref={stageRef} data-wall={at.wall} data-mode={mode} onPointerDown={handleDown} onPointerMove={handleMove} onPointerUp={handleUp} onPointerCancel={handleUp} onClick={handleClick}>
        <picture className="walk__poster" aria-hidden="true">
          <source media={UPRIGHT} srcSet="/hall/still-hero-tall.webp" />
          <source media={LOW} srcSet="/hall/still-hero-low.webp" />
          <img src="/hall/still-hero.webp" alt="" fetchPriority="high" />
        </picture>
        <canvas ref={canvasRef} aria-hidden="true" />

        <div className="walk__labels" aria-hidden="true">
          <span ref={crackRef}>Crack, 0.98 m</span>
          <span ref={steelRef}>Exposed steel, 0.6 × 1.2 m</span>
        </div>

        <Opening on={at.scene === 'hero'} onEnter={() => go(1.12)} />

        <Words project={bySlug['karachi-bridge-inspection']} on={at.scene === 'karachi-bridge-inspection'} />

        <Words project={app} scene="apps" className="words--apps" on={at.scene === 'apps'}>
          <nav className="dock" aria-label="Apps in this room">
            {PHONE_ORDER.map((slug, index) => (
              <button key={slug} type="button" onClick={() => go(FIRST_PHONE + index + 0.49)} aria-current={index === at.app || undefined}>
                <img src={iconFile(bySlug[slug].icon)} width="40" height="40" alt="" />
                <span>{bySlug[slug].name}</span>
              </button>
            ))}
          </nav>
        </Words>

        <Words project={bySlug['astra-launcher']} on={at.scene === 'astra-launcher'} />
        <Words project={bySlug.burplings} on={at.scene === 'burplings'} />
        <Words project={bySlug.geoextract} on={at.scene === 'geoextract'} />
      </div>
    </section>
  );
}
