import { ASTRA, ASTRA_AT, BURPLINGS_AT, CITY_AT, DEG, EXIT_AT, FIRST_PHONE, PHONE_ORDER, PHONES } from './layout';

// -------------------------------------------------------------- landscape
// Camera keys: where, x, y, z, yaw, pitch, fov, sideways shift, horizon height.
// `fov` is vertical at 16:9. The shifts move the picture without tilting the
// camera, the way an architectural lens does, so walls stay upright.
const WIDE_FIELDS = ['x', 'y', 'z', 'yaw', 'pitch', 'fov', 'sx', 'hy'];

const eachPhone = (keys) => PHONE_ORDER.flatMap((_, index) => keys(FIRST_PHONE + index, PHONES.y0 + index * PHONES.dy));

const wide = [
  [0, 0, -17.5, 1.75, 0, 0, 33.4, 0, -0.47],
  [0.12, 0, -17.1, 1.75, 0, 0, 33.4, 0, -0.47],
  [0.6, 0, -5.4, 1.72, 0, 0, 36, 0.06, -0.42],
  [1.0, 0, 0.3, 1.7, 0, 0, 39.5, 0.12, -0.36],
  [1.75, 0, 1.4, 1.7, 0, 0, 39.5, 0.12, -0.36],
  ...eachPhone((at, y) => [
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

// ----------------------------------------------------------------- phones
// Phones come in many shapes and get turned. So instead of fixed angles, each
// stop names what it shows, and that is fitted into the space the words leave:
// above them on an upright screen, to their right when it is held sideways.
// `reach` is how far away the exhibit stands, to walk round it.
const FITTED_FIELDS = ['x', 'y', 'z', 'yaw', 'pitch', 'tan', 'sx', 'hy', 'reach'];

const box = (x0, x1, y0, y1, z0, z1) => [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [[x, y, z0], [x, y, z1]]));

// A standing phone turned by `rot`; `out` moves it towards the viewer.
function slab({ x, y, w, h, rot, base = 0 }, out = 0) {
  const cos = Math.cos(rot * DEG);
  const sin = Math.sin(rot * DEG);
  return [-w / 2, w / 2].flatMap((side) => {
    const px = x + side * cos + out * sin;
    const py = y + side * sin - out * cos;
    return [[px, py, base], [px, py, base + h]];
  });
}

const astra = { ...ASTRA, w: ASTRA.h / 2.14 };
const FRONT = box(-3.4, 3.6, -0.17, -0.17, 0, 8.4);
const FRONT_ONE_LINE = box(-7.1, 7.1, -0.17, -0.17, -0.4, 8.2);
const DAMAGE = box(0.75, 6.05, 11.6, 12.2, 0.1, 6.55);
const CREW = [...box(-3.1, 3.2, 77.2, 77.2, 0, 1.9), ...box(-1.45, 1.55, 77.6, 77.6, 0, 2.7), ...box(-2, 1.95, 75.9, 75.9, 0, 1.2)];
const CITY = box(-6.7, 6.7, 88.5, 101.9, 0, 0.6);

// `sideways` holds what differs when the phone is turned, and `low` what differs
// where the free space is wider than high: there the camera comes closer to the
// apps, or the one before would stand in the picture.
const fitted = [
  { at: 0, camera: [0, -17.5, 1.75, 0, 0], show: FRONT, align: 0.35, sideways: { show: FRONT_ONE_LINE } },
  { at: 0.12, camera: [0, -17.1, 1.75, 0, 0] },
  { at: 0.6, camera: [0, -5.4, 1.72, 0, 0], view: [32, 0.62] },
  { at: 1.0, camera: [2.6, 0.9, 1.7, 0, 0], show: DAMAGE, align: 0.6 },
  { at: 1.75, camera: [2.7, 1.5, 1.7, 0, 0] },
  ...eachPhone((at, y) => [
    { at: at + 0.28, camera: [1.2, y - 5.1, 2.0, -28, 0], show: slab({ x: PHONES.x, y, w: PHONES.w, h: PHONES.h, rot: PHONES.rot }), side: -0.16, low: { camera: [1.2, y - 3.1, 2.0, -19, 0] } },
    { at: at + 0.7, camera: [1.2, y - 4.95, 2.0, -28, 0], low: { camera: [1.2, y - 2.95, 2.0, -19, 0] } },
  ]),
  { at: ASTRA_AT + 0.1, camera: [0.2, 62.6, 1.9, 9, 0], show: slab(astra) },
  { at: ASTRA_AT + 0.42, camera: [-2.3, 63.4, 1.9, 21, 0], show: [...slab(astra), ...slab(astra, 1.95)] },
  { at: ASTRA_AT + 0.78, camera: [-2.4, 63.6, 1.9, 21, 0] },
  { at: BURPLINGS_AT + 0.2, camera: [-3.3, 69.0, 1.6, 23, 0], show: CREW, align: 0.8 },
  { at: BURPLINGS_AT + 0.74, camera: [-3.3, 69.4, 1.6, 23, 0] },
  { at: CITY_AT + 0.02, camera: [0, 77.5, 4.2, 0, -8], view: [42, 0.6] },
  { at: CITY_AT + 0.26, camera: [0, 86.6, 14.6, 0, -60], show: CITY, spill: 1.3 },
  { at: CITY_AT + 0.82, camera: [0, 88, 15.6, 0, -66], show: CITY, spill: 1.3 },
  { at: EXIT_AT + 0.2, camera: [0, 96, 5, 0, -12], view: [40, 0.6] },
  { at: EXIT_AT + 0.6, camera: [0, 102.6, 2.1, 0, 0], view: [38, 0.6] },
];

// Where a point appears, as slopes to the right of and above the view axis,
// and how far away it is.
function seen([x, y, z], [cx, cy, cz, yaw, pitch]) {
  const [sy, cw] = [Math.sin(yaw * DEG), Math.cos(yaw * DEG)];
  const [sp, cp] = [Math.sin(pitch * DEG), Math.cos(pitch * DEG)];
  const [dx, dy, dz] = [x - cx, y - cy, z - cz];
  const ahead = dx * sy + dy * cw;
  const depth = ahead * cp + dz * sp;
  return [(dx * cw - dy * sy) / depth, (dz * cp - ahead * sp) / depth, depth];
}

// `frame`: the canvas size and the free space in it, in CSS pixels.
// `spill` lets a wide exhibit run off the sides rather than shrink.
function fit({ camera, show, align = 1, side = 0, spill = 1 }, { width, height, left: start, top, bottom }) {
  const room = width - start;
  const slopes = show.map((point) => seen(point, camera));
  const across = slopes.map(([x]) => x);
  const up = slopes.map(([, y]) => y);
  const [left, right, low, high] = [Math.min(...across), Math.max(...across), Math.min(...up), Math.max(...up)];
  const scale = Math.min((room * 0.9 * spill) / (right - left), (bottom - top) / (high - low));
  const tan = width / 2 / scale;
  const spare = bottom - top - scale * (high - low);
  // A turned phone leaves room for the ones behind it, as far as the screen allows.
  const slack = Math.max(0, 1 - (scale * (right - left)) / (room * 0.9));
  const reach = slopes.reduce((sum, [, , depth]) => sum + depth, 0) / slopes.length;
  const shift = (start + side * room * Math.min(1, slack * 2)) / width;
  return [tan, shift - (left + right) / 2 / tan, 1 - (2 * (top + spare * align + scale * high)) / height, reach];
}

// Between exhibits. A wide screen sees at least as much from floor to ceiling.
const look = ([angle, horizon], { width, height, left, top, bottom }) => [
  Math.max(Math.tan((angle * DEG) / 2), (0.33 * width) / height),
  left / width,
  1 - (2 * (top + (bottom - top) * horizon)) / height,
  8,
];

// ------------------------------------------------------------------ curve
// Monotone cubic interpolation: smooth, but never overshoots a key.
function curve(keys, fields) {
  const u = keys.map((key) => key[0]);
  const tracks = fields.map((_, field) => {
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
      out[fields[field]] = (2 * t3 - 3 * t2 + 1) * v[i] + (t3 - 2 * t2 + t) * h * tangent[i]
        + (3 * t2 - 2 * t3) * v[i + 1] + (t3 - t2) * h * tangent[i + 1];
    });
    return out;
  };
}

export const wideAt = curve(wide, WIDE_FIELDS);

export function createFittedPath(frame) {
  let held = [0, 0, 0, 0];
  const low = frame.width - frame.left > 1.15 * (frame.bottom - frame.top);
  // A key that names nothing keeps the framing of the one before it.
  const keys = fitted.map((stop) => {
    const key = { ...stop, ...(frame.left && stop.sideways), ...(low && stop.low) };
    if (key.show) held = fit(key, frame);
    else if (key.view) held = look(key.view, frame);
    return [key.at, ...key.camera, ...held];
  });
  return curve(keys, FITTED_FIELDS);
}
