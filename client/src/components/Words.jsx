import { Link } from 'react-router-dom';
import Access from './Access';

const ACTIONS = { android: 'See the app', games: 'See the game' };

// The text beside an exhibit, or below it on phones, where one sentence has to do.
export default function Words({ project, on, scene = project.slug, className = '', children }) {
  const { slug, name, wall, line, wallNote, group } = project;
  return (
    <article className={`words ${className}`} data-on={on || undefined} data-scene={scene}>
      <div className="words__text" key={slug}>
        <h2>{name}</h2>
        <p className="words__long">{wall}</p>
        <p className="words__short">{line}</p>
      </div>
      <div className="words__row">
        <Access project={project} />
        <Link className="go" to={`/work/${slug}`}>
          <span className="words__long">{`More about ${name}`}</span>
          <span className="words__short">{ACTIONS[group] ?? 'See more'}<span className="sr-only">{`: ${name}`}</span></span>
        </Link>
      </div>
      {wallNote && <p className="words__note">{wallNote}</p>}
      {children}
    </article>
  );
}
