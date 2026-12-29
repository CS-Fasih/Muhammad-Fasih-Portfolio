import { Link } from 'react-router-dom';
import { bySlug } from '../data/projects';
import Access from './Access';

// The text beside an exhibit.
export default function Words({ slug, on }) {
  const project = bySlug[slug];
  return (
    <article className="words" data-on={on || undefined} data-scene={slug}>
      <h2>{project.name}</h2>
      <p>{project.wall}</p>
      <Access project={project} />
      <Link className="go" to={`/work/${slug}`}>{`More about ${project.name}`}</Link>
      {project.wallNote && <p className="words__note">{project.wallNote}</p>}
    </article>
  );
}
