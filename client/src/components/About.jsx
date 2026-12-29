import { about, facts, tools } from '../data/profile';
import certifications from '../data/certifications';

export default function About() {
  return (
    <section className="about" id="about">
      <div className="about__door">
        <img src="/images/fasih.webp" width="900" height="900" loading="lazy" alt="Muhammad Fasih in a dark jacket and amber glasses" />
      </div>

      <div className="about__text">
        <h2>About me</h2>
        {about.map((paragraph) => <p key={paragraph.slice(0, 24)} className="about__lead">{paragraph}</p>)}

        <dl>
          {tools.map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
          {facts.map(([label, value, href]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{href ? <a href={href} target="_blank" rel="noopener noreferrer">{value}</a> : value}</dd>
            </div>
          ))}
        </dl>

        <details className="papers">
          <summary>{certifications.length} certificates</summary>
          <ul>
            {certifications.map(({ id, title, provider, date }) => (
              <li key={id}><span>{title}</span><span>{provider}, {date}</span></li>
            ))}
          </ul>
        </details>
      </div>
    </section>
  );
}
