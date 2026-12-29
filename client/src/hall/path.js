import { ASTRA_AT, BURPLINGS_AT, CITY_AT, EXIT_AT, FIRST_PHONE, PHONE_ORDER, PHONES } from './layout';

// Camera keys: where, x, y, z, yaw, pitch, fov, sideways shift, horizon height.
// `fov` is vertical at 16:9. The shifts move the picture without tilting the
// camera, the way an architectural lens does, so walls stay upright.
const FIELDS = ['x', 'y', 'z', 'yaw', 'pitch', 'fov', 'sx', 'hy'];

const phoneKeys = (offset) => PHONE_ORDER.flatMap((_, index) => {
  const y = PHONES.y0 + index * PHONES.dy;
  const at = FIRST_PHONE + index;
  return offset(at, y);
});

const wide = [
  [0, 0, -17.5, 1.75, 0, 0, 33.4, 0, -0.47],
  [0.12, 0, -17.1, 1.75, 0, 0, 33.4, 0, -0.47],
  [0.6, 0, -5.4, 1.72, 0, 0, 36, 0.06, -0.42],
  [1.0, 0, 0.3, 1.7, 0, 0, 39.5, 0.12, -0.36],
  [1.75, 0, 1.4, 1.7, 0, 0, 39.5, 0.12, -0.36],
  ...phoneKeys((at, y) => [
    [at + 0.2, 1.25, y - 7.1, 1.75, -6, 0, 38, -0.05, -0.31],
    [at + 0.72, 1.25, y - 6.75, 1.75, -6, 0, 38, -0.05, -0.31],
  ]),
  [ASTRA_AT + 0.14, -0.9, 61.4, 1.75, 0, 0, 36, 0.24, -0.33],
  [ASTRA_AT + 0.4, -4.2, 62.15, 1.75, 11, 0, 41.5, -0.06, -0.33],
  [ASTRA_AT + 0.74, -4.4, 62.3, 1.75, 11, 0, 41.5, -0.06, -0.33],
  [BURPLINGS_AT + 0.16, -2.9, 68.6, 1.55, 11, 0, 38, 0.2, -0.2],
  [BURPLINGS_AT + 0.72, -2.9, 69, 1.55, 11, 0, 38, 0.2, -0.2],
  [CITY_AT + 0.02, 0, 77.5, 4.2, 0, -8, 44, 0.02, -0.1],
  [CITY_AT + 0.2, 0, 83.4, 12, 0, -44, 47, -0.42, 0],
  [CITY_AT + 0.78, 0, 86.5, 14, 0, -57, 47, -0.42, 0],
  [EXIT_AT + 0.2, 0, 96, 4.4, 0, -10, 44, 0, -0.05],
  [EXIT_AT + 0.6, 0, 102.6, 2.1, 0, 0, 42, 0, 0.05],
];

// Upright screens: the scene sits in the upper part, words go underneath.
// Here `fov` is horizontal.
const tall = [
  [0, 0, -17.5, 1.75, 0, 0, 23.4, 0, -0.27],
  [0.12, 0, -17.1, 1.75, 0, 0, 23.4, 0, -0.27],
  [0.6, 0, -5.4, 1.72, 0, 0, 32, 0, -0.16],
  [1.0, 2.7, 0.3, 1.7, 0, 0, 33, 0, 0.02],
  [1.75, 2.9, 1.6, 1.7, 0, 0, 33, 0, 0.02],
  ...phoneKeys((at, y) => [
    [at + 0.2, 1.2, y - 5.8, 2.0, -27, 0, 29, 0, 0.14],
    [at + 0.72, 1.2, y - 5.6, 2.0, -27, 0, 29, 0, 0.14],
  ]),
  [ASTRA_AT + 0.14, 0.2, 62.6, 1.9, 9, 0, 30, 0, 0.12],
  [ASTRA_AT + 0.4, -2.3, 63.6, 1.9, 21, 0, 36, 0, 0.14],
  [ASTRA_AT + 0.74, -2.4, 63.8, 1.9, 21, 0, 36, 0, 0.14],
  [BURPLINGS_AT + 0.16, -3.3, 69.0, 1.6, 23, 0, 46, 0, 0.24],
  [BURPLINGS_AT + 0.72, -3.3, 69.4, 1.6, 23, 0, 46, 0, 0.24],
  [CITY_AT + 0.02, 0, 77.5, 4.2, 0, -8, 42, 0, 0.1],
  [CITY_AT + 0.2, 0, 84.2, 13.5, 0, -48, 42, 0, 0.42],
  [CITY_AT + 0.78, 0, 86.4, 14.2, 0, -57, 42, 0, 0.42],
  [EXIT_AT + 0.2, 0, 96, 5, 0, -12, 40, 0, 0.1],
  [EXIT_AT + 0.6, 0, 102.6, 2.1, 0, 0, 38, 0, 0.1],
];

// Monotone cubic interpolation: smooth, but never overshoots a key.
function curve(keys) {
  const u = keys.map((key) => key[0]);
  const tracks = FIELDS.map((_, field) => {
    const v = keys.map((key) => key[field + 1]);
    const slope = u.slice(1).map((next, i) => (v[i + 1] - v[i]) / (next - u[i]));
    const tangent = v.map((_value, i) => {
      if (i === 0 || i === v.length - 1) return 0;
      const a = slope[i - 1];
      const b = slope[i];
      if (a * b <= 0) return 0;
      const h0 = u[i] - u[i - 1];
      const h1 = u[i + 1] - u[i];
      const w0 = 2 * h1 + h0;
      const w1 = h1 + 2 * h0;
      return (w0 + w1) / (w0 / a + w1 / b);
    });
    return { v, tangent };
  });

  return (at, out) => {
    const clamped = Math.min(Math.max(at, u[0]), u[u.length - 1]);
    let i = 0;
    while (i < u.length - 2 && clamped > u[i + 1]) i += 1;
    const h = u[i + 1] - u[i];
    const t = (clamped - u[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    tracks.forEach(({ v, tangent }, field) => {
      out[FIELDS[field]] = (2 * t3 - 3 * t2 + 1) * v[i] + (t3 - 2 * t2 + t) * h * tangent[i]
        + (3 * t2 - 2 * t3) * v[i + 1] + (t3 - t2) * h * tangent[i + 1];
    });
    return out;
  };
}

export const wideAt = curve(wide);
export const tallAt = curve(tall);
