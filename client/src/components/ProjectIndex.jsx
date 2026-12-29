import { useState } from 'react';
import { Link } from 'react-router-dom';
import { groups, iconFile, projects } from '../data/projects';
import Access from './Access';

const inGroup = (id) => projects.filter((project) => project.group === id);
const still = ({ page }) => page?.still && [...page.still, 'wide'];
const firstShot = (project) => project.page?.shots?.[0] ?? project.picture ?? still(project);

function Row({ project, onShow }) {
  const { name, slug, icon, line, stack, status, live, page, repo, year } = project;
  const show = () => { if (firstShot(project)) onShow(project); };
  let title = name;
  if (page) title = <Link to={`/work/${slug}`}>{name}</Link>;
  else if (repo) title = <a href={repo} target="_blank" rel="noopener noreferrer">{name}</a>;

  return (
    <li className="row" data-link={Boolean(page || repo) || undefined} onPointerEnter={show} onFocus={show}>
      <div className="row__icon">
        {icon && <img src={iconFile(icon)} width="52" height="52" alt="" loading="lazy" />}
      </div>
      <div className="row__main">
        <h4>{title}</h4>
        <p>{line}</p>
        <p className="row__stack">{stack}</p>
      </div>
      <div className="row__side">
        <Access project={project} short />
        <span>{status === 'In development' ? 'In development' : year}</span>
        {live && <a className="row__live" href={live} target="_blank" rel="noopener noreferrer">Live site</a>}
      </div>
    </li>
  );
}

export default function ProjectIndex() {
  const [shown, setShown] = useState(() => projects.find((project) => project.slug === 'kingside'));
  const [file, alt, shape] = firstShot(shown);

  return (
    <section className="index" id="work">
      <div className="index__side">
        <h2>Every project</h2>
        <p>Private means the code is closed. Open means you can read it on GitHub.</p>
        <nav aria-label="Project groups">
          {groups.map(({ id, name }) => (
            <a key={id} href={`#group-${id}`}>
              {name}
              <span>{inGroup(id).length}</span>
            </a>
          ))}
        </nav>
        <figure className="index__preview" data-shape={shape} aria-hidden="true">
          <img key={file} src={`/work/${file}.webp`} alt={alt} />
        </figure>
      </div>

      <div className="index__groups">
        {groups.map(({ id, name }) => (
          <section key={id} id={`group-${id}`} aria-labelledby={`title-${id}`}>
            <h3 id={`title-${id}`}>{name}</h3>
            <ul data-icons={inGroup(id).some((project) => project.icon) || undefined}>
              {inGroup(id).map((project) => <Row key={project.slug} project={project} onShow={setShown} />)}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}
