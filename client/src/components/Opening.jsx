import { hero } from '../data/profile';

// The name itself is part of the picture: letters on the front of the building.
export default function Opening({ on, onEnter }) {
  return (
    <header className="opening" data-on={on || undefined}>
      <h1>Muhammad Fasih</h1>
      <p>{hero.line}</p>
      <div>
        <button type="button" onClick={onEnter}>Walk in</button>
        <a href="#work">See every project</a>
      </div>
      <p className="opening__hint">Swipe to walk. Drag sideways to look around.</p>
    </header>
  );
}
