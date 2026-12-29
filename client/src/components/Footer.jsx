import { Link } from 'react-router-dom';
import { contactLinks } from '../data/profile';

const LINKS = [
  ['GitHub', contactLinks.github],
  ['LinkedIn', contactLinks.linkedin],
  ['Fiverr', contactLinks.fiverr],
];

export default function Footer() {
  return (
    <footer className="foot">
      <p>© {new Date().getFullYear()} Muhammad Fasih, Karachi</p>
      <nav aria-label="Elsewhere">
        {LINKS.map(([label, href]) => (
          <a key={label} href={href} target="_blank" rel="noopener noreferrer">{label}</a>
        ))}
        <Link to="/activity">Activity</Link>
      </nav>
    </footer>
  );
}
