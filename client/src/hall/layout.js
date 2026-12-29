// Measurements shared with tools/hall/*.py, in metres.
// The model uses x = right, y = forward, z = up. `place` turns that into three.js space.
export const place = (x, y, z) => [x, z, -y];
export const DEG = Math.PI / 180;

export const PHONES = { w: 1.94, h: 4.16, t: 0.17, x: -2.05, y0: 26.4, dy: 3.75, rot: 30 };
export const ASTRA = { x: 0.4, y: 70.4, h: 4.4, rot: 9, base: 0.16 };

// Where each app stands along the ochre room, nearest first.
export const PHONE_ORDER = ['kingside', 'kodaro-player', 'clavenote', 'safeboard', 'handshake', 'viewza', 'shrinkshift'];

// The walk is cut into sections. A position on the walk is section + fraction,
// so the camera does not care how tall a section is on a given screen.
export const FIRST_PHONE = 2;
export const ASTRA_AT = FIRST_PHONE + PHONE_ORDER.length;
export const BURPLINGS_AT = ASTRA_AT + 1;
export const CITY_AT = ASTRA_AT + 2;
export const EXIT_AT = ASTRA_AT + 3;
