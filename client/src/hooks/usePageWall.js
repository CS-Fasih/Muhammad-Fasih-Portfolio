import { useEffect } from 'react';

// What is at the top of the picture in each room. Phones paint their address
// bar in this colour, so the room seems to go on behind it.
const ABOVE = { sea: '#94b3c5', rust: '#94b3c5', ochre: '#94b3c5', plum: '#170a1e', pale: '#c3d5da' };
const PAPER = '#edf3f4';

// Tells the rest of the page which wall is behind it, or null for none.
export default function usePageWall(wall) {
  useEffect(() => {
    const page = document.documentElement;
    if (wall) page.dataset.wall = wall;
    else delete page.dataset.wall;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ABOVE[wall] ?? PAPER);
  }, [wall]);

  useEffect(() => () => {
    delete document.documentElement.dataset.wall;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PAPER);
  }, []);
}
