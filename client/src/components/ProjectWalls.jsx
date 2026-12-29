import { Link } from 'react-router-dom';
import { groups, iconFile, projects } from '../data/projects';

// Which projects have a square picture in public/work/thumbs.
const PICTURED = new Set(projects.filter(({ page, picture, icon }) => !icon && (page || picture)).map(({ slug }) => slug));

const Lock = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2M3.25 7h9.5v7h-9.5z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);

function Picture({ project }) {
  const { slug, icon, access } = project;
  if (icon) return <img className="tile" src={iconFile(icon)} width="72" height="72" alt="" loading="lazy" />;
  if (PICTURED.has(slug)) return <img className="tile" src={`/work/thumbs/${slug}.webp`} width="72" height="72" alt="" loading="lazy" />;
  // No picture: a doorway, closed for private code and open for public code.
  return <span className="tile tile--door" data-access={access} aria-hidden="true">{access === 'private' && <Lock />}</span>;
}

function Row({ project }) {
  const { slug, name, line, status, year, page, repo, access, live } = project;
  return (
    <li className="brick">
      <Picture project={project} />
      <div>
        <h4>
          {page && <Link to={`/work/${slug}`}>{name}</Link>}
          {!page && repo && <a href={repo} target="_blank" rel="noopener noreferrer">{name}</a>}
          {!page && !repo && name}
        </h4>
        <p>{line}</p>
        <p className="brick__facts">
          {access === 'private' ? <span><Lock />Private</span> : <span>Open source</span>}
          <span>{status === 'In development' ? status : year}</span>
          {live && <a href={live} target="_blank" rel="noopener noreferrer">Live site</a>}
        </p>
      </div>
    </li>
  );
}

// The project index on phones: one coloured wall per group, which opens.
export default function ProjectWalls() {
  return (
    <section className="walls" id="work">
      <h2>Every project</h2>
      <p>{projects.length} projects. A lock means private code.</p>
      {groups.map(({ id, name }, index) => {
        const members = projects.filter((project) => project.group === id);
        return (
          <details key={id} id={`group-${id}`} data-group={id} open={index === 0}>
            <summary>
              <h3>{name}</h3>
              <span>{members.length}</span>
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9.5l6 6 6-6" /></svg>
            </summary>
            <ul>{members.map((project) => <Row key={project.slug} project={project} />)}</ul>
          </details>
        );
      })}
    </section>
  );
}
