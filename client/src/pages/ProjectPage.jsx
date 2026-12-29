import { Link, Navigate, useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Access from '../components/Access';
import useDocumentMetadata from '../hooks/useDocumentMetadata';
import { bySlug, pages } from '../data/projects';

const WALLS = { xr: 'rust', android: 'ochre', games: 'plum', ai: 'pale', web: 'sea' };
const iconFile = (icon) => `/work/icons/${icon}.${icon === 'viewza' || icon === 'shrinkshift' ? 'svg' : 'webp'}`;

function Page({ project }) {
  const { name, slug, group, year, stack, status, live, icon, line, page } = project;
  useDocumentMetadata(`${name} | Muhammad Fasih`, line);
  const next = pages[(pages.indexOf(project) + 1) % pages.length];
  const phones = page.shots?.filter(([, , shape]) => shape !== 'wide') ?? [];
  const wides = page.shots?.filter(([, , shape]) => shape === 'wide') ?? [];

  return (
    <article className="project" data-wall={slug === 'astra-launcher' ? 'plum' : WALLS[group] ?? 'sea'}>
      <header className="project__top">
        <div className="project__title">
          {icon && <img src={iconFile(icon)} width="88" height="88" alt="" />}
          <h1>{name}</h1>
        </div>
        <p className="project__intro">{page.intro}</p>
        <dl>
          <div><dt>Code</dt><dd><Access project={project} /></dd></div>
          <div><dt>Built with</dt><dd>{stack}</dd></div>
          <div><dt>{status ? 'Status' : 'Year'}</dt><dd>{status ?? year}</dd></div>
          {live && <div><dt>Live</dt><dd><a href={live} target="_blank" rel="noopener noreferrer">{live.replace(/^https:\/\/(www\.)?|\/$/g, '')}</a></dd></div>}
        </dl>
      </header>

      {page.still && (
        <figure className="project__still">
          <img src={`/work/${page.still[0]}.webp`} width="1920" height="1080" alt={page.still[1]} />
          {project.wallNote && <figcaption>{project.wallNote.replace('in this room', 'here')}</figcaption>}
        </figure>
      )}

      {wides.length > 0 && (
        <div className="project__wides">
          {wides.map(([file, alt], index) => <img key={file} src={`/work/${file}.webp`} width="1280" height="800" loading={index ? 'lazy' : undefined} alt={alt} />)}
        </div>
      )}

      {phones.length > 0 && (
        // Focusable so the row can be scrolled with the arrow keys.
        <div className="project__phones" role="group" aria-label="Screenshots" tabIndex={0}>
          {phones.map(([file, alt]) => <img key={file} src={`/work/${file}.webp`} width="640" height="1385" alt={alt} />)}
        </div>
      )}
      {page.shotNote && <p className="project__note">{page.shotNote}</p>}

      <div className="project__story">
        {page.sections.map(({ title, points }) => (
          <section key={title}>
            <h2>{title}</h2>
            <ul>{points.map((point) => <li key={point}>{point}</li>)}</ul>
          </section>
        ))}
      </div>

      {page.photo && (
        <figure className="project__photo">
          <img src={`/work/${page.photo[0]}.webp`} width="1100" height="623" loading="lazy" alt={page.photo[1]} />
        </figure>
      )}

      <nav className="project__next" aria-label="More projects">
        <Link to={`/work/${next.slug}`}><span>Next</span>{next.name}</Link>
        <Link to="/#work">All projects</Link>
      </nav>
    </article>
  );
}

export default function ProjectPage() {
  const { slug } = useParams();
  const project = bySlug[slug];
  if (!project?.page) return <Navigate to="/#work" replace />;

  return (
    <>
      <Navbar />
      <main><Page key={slug} project={project} /></main>
      <Footer />
    </>
  );
}
