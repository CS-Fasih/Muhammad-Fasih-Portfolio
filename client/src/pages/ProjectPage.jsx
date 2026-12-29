import { Link, Navigate, useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Access from '../components/Access';
import useDocumentMetadata from '../hooks/useDocumentMetadata';
import useMedia from '../hooks/useMedia';
import { bySlug, iconFile, pages } from '../data/projects';

const WALLS = { xr: 'rust', android: 'ochre', games: 'plum', ai: 'pale', web: 'sea' };

const wallOf = ({ slug, group }) => (slug === 'astra-launcher' ? 'plum' : WALLS[group] ?? 'sea');
const address = (url) => url.replace(/^https:\/\/(www\.)?|\/$/g, '');

function Page({ project }) {
  const { name, year, stack, status, live, icon, line, page } = project;
  useDocumentMetadata(`${name} | Muhammad Fasih`, line);
  const narrow = useMedia('(max-width: 760px)');
  const next = pages[(pages.indexOf(project) + 1) % pages.length];
  const phones = page.shots?.filter(([, , shape]) => shape !== 'wide') ?? [];
  const wides = page.shots?.filter(([, , shape]) => shape === 'wide') ?? [];
  const cover = next.page.shots?.find(([, , shape]) => shape !== 'wide') ?? next.page.shots?.[0] ?? next.page.still;

  const facts = (
    <dl className="project__facts">
      <div><dt>Code</dt><dd><Access project={project} /></dd></div>
      <div><dt>Built with</dt><dd>{stack}</dd></div>
      <div><dt>{status ? 'Status' : 'Year'}</dt><dd>{status ?? year}</dd></div>
      {live && <div><dt>Live</dt><dd><a href={live} target="_blank" rel="noopener noreferrer">{address(live)}</a></dd></div>}
    </dl>
  );

  return (
    <article className="project" data-wall={wallOf(project)}>
      <header className="project__top">
        <div className="project__title">
          {icon && <img src={iconFile(icon)} width="88" height="88" alt="" />}
          <h1>{name}</h1>
        </div>
        <p className="project__intro">{page.intro}</p>
        {!narrow && facts}
      </header>

      {page.still && (
        <figure className="project__still">
          <img src={`/work/${page.still[0]}.webp`} width="1920" height="1080" alt={page.still[1]} />
          {project.wallNote && <figcaption>{project.wallNote}</figcaption>}
        </figure>
      )}

      {phones.length > 0 && narrow && <Phones shots={phones} />}

      {wides.length > 0 && (
        <div className="project__wides">
          {wides.map(([file, alt], index) => (
            <a key={file} href={`/work/${file}.webp`} target="_blank" rel="noopener noreferrer">
              <img src={`/work/${file}.webp`} width="1280" height="800" loading={index ? 'lazy' : undefined} alt={alt} />
            </a>
          ))}
        </div>
      )}

      {phones.length > 0 && !narrow && <Phones shots={phones} />}
      {page.shotNote && <p className="project__note">{page.shotNote}</p>}
      {narrow && facts}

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

      <nav className="project__next" data-wall={narrow ? wallOf(next) : undefined} aria-label="More projects">
        <Link to={`/work/${next.slug}`}>
          <span>Next</span>
          {next.name}
          {narrow && cover && <img src={`/work/${cover[0]}.webp`} data-shape={cover[2] ?? (next.page.shots ? undefined : 'wide')} alt="" loading="lazy" />}
        </Link>
        <Link to="/#work">All projects</Link>
      </nav>
    </article>
  );
}

// Focusable, so the row can be scrolled with the arrow keys.
function Phones({ shots }) {
  return (
    <div className="project__phones" role="group" aria-label="Screenshots" tabIndex={0}>
      {shots.map(([file, alt]) => <img key={file} src={`/work/${file}.webp`} width="640" height="1385" alt={alt} />)}
    </div>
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
