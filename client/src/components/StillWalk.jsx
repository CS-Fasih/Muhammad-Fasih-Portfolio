import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { bySlug } from '../data/projects';
import { PHONE_ORDER } from '../hall/layout';
import { LOW, UPRIGHT } from '../hooks/useMedia';
import usePageWall from '../hooks/usePageWall';
import Access from './Access';
import Opening from './Opening';
import Words from './Words';

// The same rooms as pictures, one below the other. Shown to people who asked
// for less motion or less data, and where WebGL is not available.
const ROOMS = [
  ['bridge', 'rust', 'karachi-bridge-inspection'],
  ['apps', 'ochre', null],
  ['astra', 'plum', 'astra-launcher'],
  ['burplings', 'plum', 'burplings'],
  ['city', 'pale', 'geoextract'],
];

function Picture({ name, first }) {
  return (
    <picture className="walk__poster" aria-hidden="true">
      <source media={UPRIGHT} srcSet={`/hall/still-${name}-tall.webp`} />
      {name === 'hero' && <source media={LOW} srcSet="/hall/still-hero-low.webp" />}
      <img src={`/hall/still-${name}.webp`} alt="" loading={first ? undefined : 'lazy'} />
    </picture>
  );
}

export default function StillWalk() {
  const rootRef = useRef(null);

  const [wall, setWall] = useState('sea');

  useEffect(() => {
    const update = () => {
      if (!rootRef.current) return;
      const behind = [...rootRef.current.children].findLast((room) => room.getBoundingClientRect().top <= 40);
      const out = rootRef.current.getBoundingClientRect().bottom < 90;
      setWall(out ? null : behind?.dataset.wall ?? 'sea');
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  usePageWall(wall);

  return (
    <section className="walk walk--still" ref={rootRef} aria-label="Selected work">
      <div className="walk__stage" data-wall="sea">
        <Picture name="hero" first />
        <Opening on onEnter={() => rootRef.current.children[1].scrollIntoView()} />
      </div>
      {ROOMS.map(([name, wall, slug]) => (
        <div key={name} className="walk__stage" data-wall={wall}>
          <Picture name={name} />
          {slug ? <Words project={bySlug[slug]} on /> : (
            <article className="words words--apps" data-on>
              <h2>Seven Android apps</h2>
              <ul>
                {PHONE_ORDER.map((id) => (
                  <li key={id}>
                    <Link to={`/work/${id}`}>{bySlug[id].name}</Link>
                    <Access project={bySlug[id]} short />
                  </li>
                ))}
              </ul>
            </article>
          )}
        </div>
      ))}
    </section>
  );
}
