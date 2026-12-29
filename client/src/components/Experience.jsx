import { Link } from 'react-router-dom';
import { experience } from '../data/profile';

export default function Experience() {
  return (
    <section className="career" id="experience">
      <h2>Experience</h2>
      <ol>
        {experience.map(({ id, role, place, period, text, link, photo }) => (
          <li key={id}>
            <div>
              <h3>{role}</h3>
              <p className="career__where">{place}</p>
              <p>{period}</p>
            </div>
            <div className="career__what">
              <p>{text}</p>
              {link && <Link className="go" to={link.to}>{link.label}</Link>}
              {photo && (
                <img
                  className="career__photo"
                  src={`/work/${photo}.webp`}
                  width="1100"
                  height="623"
                  loading="lazy"
                  alt="Certificate of excellence for Team GeoExtract, third position in the poster competition"
                />
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
