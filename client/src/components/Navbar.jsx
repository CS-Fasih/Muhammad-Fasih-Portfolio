import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { contactLinks } from '../data/profile';

const LINKS = [
  { to: '/#work', label: 'Projects' },
  { to: '/#experience', label: 'Experience' },
  { to: '/activity', label: 'Activity' },
  { to: '/#contact', label: 'Contact' },
];

// `over` lets the bar sit on top of the walk-through and take the colour of
// whichever wall is behind it.
export default function Navbar({ over = false }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(!over);
  const [named, setNamed] = useState(!over);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!over) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const work = document.getElementById('work');
      setNamed(window.scrollY > window.innerHeight * 0.45);
      setSolid(Boolean(work) && work.getBoundingClientRect().top < 72);
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [over]);

  useEffect(() => {
    if (!open) return undefined;
    document.body.classList.add('menu-open');
    const close = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('keydown', close);
    return () => {
      document.body.classList.remove('menu-open');
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <header className="bar" data-solid={solid || undefined} data-open={open || undefined}>
      <Link className="bar__name" to="/" data-on={named || open || undefined} tabIndex={named ? undefined : -1}>Muhammad Fasih</Link>
      <button type="button" className="bar__menu" ref={buttonRef} aria-expanded={open} aria-controls="bar-links" onClick={() => setOpen(!open)}>
        {open ? 'Close' : 'Menu'}
      </button>
      <nav id="bar-links" aria-label="Main">
        {LINKS.map(({ to, label }) => (
          <Link key={to} to={to} aria-current={to === pathname ? 'page' : undefined} onClick={() => setOpen(false)}>{label}</Link>
        ))}
        <a href={contactLinks.resume} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>Résumé</a>
        <div className="bar__more">
          <button type="button" onClick={() => { setOpen(false); window.dispatchEvent(new Event('open-chat')); }}>Ask about my work</button>
          <a href={`mailto:${contactLinks.email}`}>{contactLinks.email}</a>
        </div>
      </nav>
    </header>
  );
}
