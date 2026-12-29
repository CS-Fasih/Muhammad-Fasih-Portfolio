import {
  BufferAttribute, BufferGeometry, Group, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NoColorSpace,
  PerspectiveCamera, PlaneGeometry, Points, Raycaster, Scene, SphereGeometry, Texture, Vector2, Vector3,
  WebGLRenderer, WebGLRenderTarget, Float32BufferAttribute,
} from 'three';
import { loadPack, readGeometry } from './pack';
import {
  bakedMaterial, cityMaterial, layerMaterial, markMaterial, screenMaterial, seaMaterial, shadowMaterial, shared,
  skyMaterial, starMaterial, waterMaterial,
} from './materials';
import { ASTRA, ASTRA_AT, BURPLINGS_AT, CITY_AT, DEG, FIRST_PHONE, PHONES, PHONE_ORDER, place } from './layout';
import { createFittedPath, wideAt } from './path';

const clamp = (value, min = 0, max = 1) => Math.min(Math.max(value, min), max);
const smooth = (from, to, value) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

// name, colour shown while the texture loads, and how far forward the camera
// can be before the group is behind it.
const ROOMS = [
  ['R1', '#a9472c', 21], ['BR', '#8c867c', 14],
  ['R2', '#d79a4b', 63], ['PH', '#1b1d21', 52], ['R3', '#36203f', 81], ['AS', '#1b1d21', 72],
  ['R4', '#a7c3cb', 107], ['R5', '#b3cad1', 130],
];

// The front wall and the letters on it: the name on one line, or on two for
// upright screens, each with its own shadows.
const FRONTS = {
  wide: { pack: 'shell', parts: [['F0', '#12666b'], ['LW', '#e6e1d7']] },
  tall: { pack: 'tall', parts: [['F0_p', '#12666b'], ['LP_p', '#e6e1d7']] },
};
const FRONT_UNTIL = 3;

// The baked front wall ends 17 m to each side and 9.8 m up. Tall and very wide
// screens show more, so its last stretch goes on from there, mirrored each time
// so that the plaster continues. Baked pictures are dark along their edges, and
// the trim keeps those out.
const WING = { from: 10, to: 17 };
const TRIM = { from: 10.5, to: 16.4, high: 9.4 };
const STEP = 1.3; // the ledge at the foot of the wall, towards the water
const FAR = 40;
const LIFT = 0.03;

// The baked picture on one flat rectangle, as a function of two of its axes.
function pictureOn({ index, attributes: { position, uv } }, belongs, u, v) {
  const corners = [];
  for (let i = 0; i < index.count; i += 3) {
    const triangle = [0, 1, 2].map((k) => index.getX(i + k)).map((at) => ({
      at: [position.getX(at), position.getY(at), position.getZ(at)],
      uv: [uv.getX(at), uv.getY(at)],
    }));
    if (triangle.every(({ at }) => belongs(at))) corners.push(...triangle);
  }
  const range = (axis) => [Math.min, Math.max].map((pick) => pick(...corners.map(({ at }) => at[axis])));
  const [[u0, u1], [v0, v1]] = [range(u), range(v)];
  const [origin, across, up] = [[u0, v0], [u1, v0], [u0, v1]].map(([x, y]) => (
    corners.find(({ at }) => Math.abs(at[u] - x) < 0.02 && Math.abs(at[v] - y) < 0.02)?.uv));
  if (!origin || !across || !up) return null;
  return (x, y) => origin.map((from, k) => from + (across[k] - from) * ((x - u0) / (u1 - u0)) + (up[k] - from) * ((y - v0) / (v1 - v0)));
}

function moreWall(geometry) {
  const near = (value, wanted) => Math.abs(value - wanted) < 0.02;
  const points = [];
  const pictures = [];
  const quad = (corners) => [0, 1, 2, 0, 2, 3].forEach((k) => {
    const [point, picture] = corners[k];
    points.push(...point);
    pictures.push(...picture);
  });
  const ledge = pictureOn(geometry, ([, , z]) => near(z, STEP), 0, 1);
  const ledgeTop = pictureOn(geometry, ([, y, z]) => near(y, 0) && z > -0.02, 0, 2);

  [-1, 1].forEach((side) => {
    const wing = pictureOn(geometry, ([x, , z]) => near(z, 0) && x * side > WING.from - 0.02, 0, 1);
    if (!wing || !ledge || !ledgeTop) return;
    // Wall from x0 to x1 and y0 to y1 that shows the wing from s0 to s1.
    const wall = ([x0, x1], [y0, y1], [s0, s1], [t0, t1]) => quad([[x0, y0, s0, t0], [x1, y0, s1, t0], [x1, y1, s1, t1], [x0, y1, s0, t1]]
      .map(([x, y, s, t]) => [[x * side, y, LIFT], wing(s * side, t)]));
    const { from, to, high } = TRIM;
    const wide = to - from;
    const above = [[high, high + 5], [high, high - 5]];
    for (let x = to, step = 0; x < FAR; x += wide, step += 1) {
      const across = step % 2 ? [from, to] : [to, from];
      wall([x, x + wide], [-0.2, high], across, [0.1, high]);
      wall([x, x + wide], above[0], across, above[1]);
    }
    wall([from, to], above[0], [from, to], above[1]);
    wall([from - wide, from], above[0], [to, from], above[1]);
    wall([0, from - wide], above[0], [to - (from - wide), to], above[1]);

    const [inside, outside] = [(WING.to - 0.6) * side, FAR * side];
    quad([[inside, -0.2], [outside, -0.2], [outside, 0], [inside, 0]].map(([x, y]) => [[x, y, STEP + 0.004], ledge(inside, y)]));
    quad([[inside, 0], [outside, 0], [outside, STEP], [inside, STEP]].map(([x, z]) => [[x, 0.004, z], ledgeTop(inside, z)]));
  });

  const more = new BufferGeometry();
  more.setAttribute('position', new Float32BufferAttribute(points, 3));
  more.setAttribute('uv', new Float32BufferAttribute(pictures, 2));
  return more;
}

// Defects on the model bridge, as an inspector would outline them.
// Points are [x, z] on the plane y.
const MARKS = [
  { y: 11.57, label: 'crack', anchor: [2.72, 5.36], points: [[1.02, 4.62], [1.32, 4.5], [1.72, 4.78], [2.5, 4.92], [2.62, 5.22], [2.1, 5.34], [1.9, 5.46], [1.4, 5.46], [1.12, 5.36], [1.24, 5.02]] },
  { y: 12.2, label: 'steel', side: 'left', anchor: [4.8, 2.3], points: [[4.86, 1.3], [5.08, 0.98], [5.5, 0.98], [5.74, 1.32], [5.77, 2.02], [5.6, 2.42], [5.12, 2.46], [4.88, 2.14]] },
];

function roundedRect(width, height, radius, steps = 8) {
  const points = [];
  const corners = [[width / 2 - radius, height / 2 - radius, 0], [-width / 2 + radius, height / 2 - radius, 90],
    [-width / 2 + radius, -height / 2 + radius, 180], [width / 2 - radius, -height / 2 + radius, 270]];
  corners.forEach(([cx, cy, start]) => {
    for (let i = 0; i <= steps; i += 1) {
      const angle = (start + (90 * i) / steps) * DEG;
      points.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
    }
  });
  return points;
}

// Flat rounded panel facing +z. `ratio` is the height/width of the picture:
// a taller picture keeps its top, a wider one is cropped at the sides.
function panel(width, height, radius) {
  const outline = roundedRect(width, height, radius);
  const position = [0, 0, 0];
  const uv = [0.5, 0.5];
  const index = [];
  outline.forEach(([x, y], i) => {
    position.push(x, y, 0);
    uv.push(x / width + 0.5, y / height + 0.5);
    index.push(0, i + 1, ((i + 1) % outline.length) + 1);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  return geometry;
}

function fitPicture(geometry, panelRatio, pictureRatio) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) {
    if (pictureRatio > panelRatio) uv.setY(i, 1 - ((1 - uv.getY(i)) * panelRatio) / pictureRatio);
    else uv.setX(i, 0.5 + ((uv.getX(i) - 0.5) * pictureRatio) / panelRatio);
  }
  uv.needsUpdate = true;
}

function outline({ points, y }, thickness = 0.045) {
  const n = points.length;
  const lengths = points.map((p, i) => Math.hypot(points[(i + 1) % n][0] - p[0], points[(i + 1) % n][1] - p[1]));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const position = [];
  const along = [];
  const index = [];
  let walked = 0;
  points.forEach((a, i) => {
    const b = points[(i + 1) % n];
    const dx = (b[0] - a[0]) / lengths[i];
    const dz = (b[1] - a[1]) / lengths[i];
    const steps = Math.max(1, Math.round(lengths[i] / 0.05));
    for (let s = 0; s < steps; s += 1) {
      const start = position.length / 3;
      [s / steps, (s + 1) / steps].forEach((t) => {
        const x = a[0] + (b[0] - a[0]) * t;
        const z = a[1] + (b[1] - a[1]) * t;
        [-1, 1].forEach((side) => {
          position.push(...place(x - dz * side * thickness * 0.5, y, z + dx * side * thickness * 0.5));
          along.push((walked + lengths[i] * t) / total);
        });
      });
      index.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
    }
    walked += lengths[i];
  });
  const start = position.length / 3;
  points.forEach(([x, z]) => { position.push(...place(x, y + 0.004, z)); along.push(2); });
  for (let i = 1; i < n - 1; i += 1) index.push(start, start + i, start + i + 1);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('along', new BufferAttribute(new Float32Array(along), 1));
  geometry.setIndex(index);
  return geometry;
}

function starField() {
  // Fixed pseudo-random sequence, so the sky is the same on every visit.
  let seed = 11;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const position = [];
  const size = [];
  const phase = [];
  while (size.length < 340) {
    const wall = random();
    const height = 9.6 - 7.6 * random() ** 1.7;
    let point = null;
    if (wall < 0.5) {
      const x = -8.9 + 17.8 * random();
      if (Math.hypot(x, height - 3.35) > 4.45) point = [x, 78.94, height];
    } else if (wall < 0.72) point = [-8.95, 63 + 15.5 * random(), height];
    else if (wall < 0.94) point = [8.95, 63 + 15.5 * random(), height];
    else point = [-8.8 + 17.6 * random(), 63 + 15.5 * random(), 9.75];
    if (point) {
      position.push(...place(...point));
      size.push(0.018 + 0.05 * random() ** 4);
      phase.push(random());
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('size', new BufferAttribute(new Float32Array(size), 1));
  geometry.setAttribute('phase', new BufferAttribute(new Float32Array(phase), 1));
  return geometry;
}

// Seven sizes, smallest to largest, posed as a group: [size id, x, y, scale].
const CREW = [[7, 0.05, 77.6, 0.98], [5, -2.0, 77.2, 0.78], [6, 2.12, 77.2, 0.78], [3, -1.3, 75.9, 0.56], [4, 1.34, 75.9, 0.56], [2, -0.42, 75.2, 0.46], [1, 0.52, 75.1, 0.4]];

export default function createHall({ canvas, base = '/hall/', onReady, onError }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.info.autoReset = true;
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.05, 4000);
  camera.rotation.order = 'YXZ';
  const raycaster = new Raycaster();
  const abort = new AbortController();
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  // Phones with enough memory get the full-size light pictures as well.
  const roomy = !small || (navigator.deviceMemory ?? 4) >= 6;

  const size = { width: 1, height: 1, ratio: 1 };
  // On phones: the part of the picture that no words cover, in pixels.
  let frame = null;
  let fittedAt = null;
  const view = { u: 0, target: 0, px: 0, py: 0, tx: 0, ty: 0, rest: 0, drift: 0 };
  const pose = {};
  const labels = new Map();
  const disposables = [];
  let fitted = false;
  let opened = false;
  let dirty = true;
  let running = false;
  let disposed = false;
  let previous = 0;
  let lastDraw = 0;
  let playing = false;
  let slowFrames = 0;

  // ---------------------------------------------------------------- pictures
  // Decoded away from the main thread, so arriving pictures never stop the camera.
  const loadPicture = async (url) => {
    const response = await fetch(url, { signal: abort.signal });
    if (!response.ok) throw new Error(`Could not load ${url}`);
    const bitmap = await createImageBitmap(await response.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const texture = new Texture(bitmap);
    texture.flipY = false;
    texture.colorSpace = NoColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    texture.minFilter = LinearMipmapLinearFilter;
    texture.magFilter = LinearFilter;
    texture.needsUpdate = true;
    // Once it is on the graphics card, the copy in memory can go.
    texture.onUpdate = () => bitmap.close();
    disposables.push(texture);
    return { texture, ratio: bitmap.height / bitmap.width };
  };

  // Uploads one picture per frame at most.
  let queue = Promise.resolve();
  const inTurn = () => {
    const turn = queue.then(() => new Promise((resolve) => { window.requestAnimationFrame(resolve); }));
    queue = turn;
    return turn;
  };

  const fades = new Set();
  const dress = async (material, url) => {
    const picture = await loadPicture(url).catch(() => null);
    if (disposed || !picture) return null;
    await inTurn();
    if (disposed) return null;
    renderer.initTexture(picture.texture);
    material.uniforms.map.value = picture.texture;
    fades.add(material);
    dirty = true;
    return picture;
  };
  const baked = (name) => `${base}${name}${roomy ? '' : '_s'}.webp`;

  // ------------------------------------------------------- sky, sea and water
  const add = (object, order = 0) => {
    object.renderOrder = order;
    scene.add(object);
    return object;
  };
  const sky = add(new Mesh(new SphereGeometry(1, 32, 24), skyMaterial()), -10);
  sky.frustumCulled = false;
  const sea = add(new Mesh(new PlaneGeometry(6000, 6000), seaMaterial()), -5);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -3;

  const mirrorTarget = new WebGLRenderTarget(8, 8, { samples: 0 });
  disposables.push(mirrorTarget);
  const water = add(new Mesh(new PlaneGeometry(160, 58.7), waterMaterial(mirrorTarget.texture)), 1);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.03, 1.3 + 58.7 / 2);
  const mirrorCamera = new PerspectiveCamera();
  mirrorCamera.matrixAutoUpdate = false;
  mirrorCamera.matrixWorldAutoUpdate = false;
  const flip = new Matrix4().set(1, 0, 0, 0, 0, -1, 0, -0.06, 0, 0, 1, 0, 0, 0, 0, 1);

  // ------------------------------------------------------------------- rooms
  const rooms = new Map();
  ROOMS.forEach(([name, flat, until]) => rooms.set(name, { material: bakedMaterial(flat), until, mesh: null }));
  const city = { material: cityMaterial(), mesh: null };

  const mount = (name, geometry, material, until) => {
    if (!geometry) return null;
    const mesh = add(new Mesh(geometry, material));
    mesh.userData.until = until;
    return mesh;
  };

  // ------------------------------------------------------------ phone screens
  const phoneScreens = PHONE_ORDER.map((slug, index) => {
    const width = PHONES.w - 0.11;
    const height = PHONES.h - 0.11;
    const geometry = panel(width, height, 0.22);
    const mesh = add(new Mesh(geometry, screenMaterial()));
    const angle = PHONES.rot * DEG;
    const lift = PHONES.t / 2 + 0.004;
    const y = PHONES.y0 + index * PHONES.dy;
    mesh.position.set(...place(PHONES.x + Math.sin(angle) * lift, y - Math.cos(angle) * lift, PHONES.h / 2));
    mesh.rotation.y = angle;
    mesh.userData = { slug, until: y + 2, ratio: height / width };
    return mesh;
  });

  // ------------------------------------------------------------ Astra, layered
  const astra = new Group();
  const astraWidth = ASTRA.h / 2.14 - 0.12;
  const astraHeight = ASTRA.h - 0.12;
  astra.position.set(...place(ASTRA.x, ASTRA.y, ASTRA.base + ASTRA.h / 2));
  astra.rotation.y = ASTRA.rot * DEG;
  astra.userData = { slug: 'astra-launcher', until: ASTRA.y + 1.5 };
  add(astra);
  const wallpaper = new Mesh(panel(astraWidth, astraHeight, 0.24), screenMaterial('#3c3f95'));
  wallpaper.position.z = 0.096;
  astra.add(wallpaper);
  // Each layer: file, how far it travels, whether it shows as a glass sheet.
  const LAYERS = [['astra-search', 0.5], ['astra-dock', 0.95], ['astra-icons', 1.4], ['astra-clock', 1.85]];
  const layers = LAYERS.map(([file, travel], index) => {
    const material = layerMaterial();
    material.uniforms.uSize.value.set(astraWidth, astraHeight);
    material.uniforms.uRadius.value = 0.24;
    const mesh = new Mesh(new PlaneGeometry(astraWidth, astraHeight), material);
    mesh.renderOrder = 5 + index;
    mesh.position.z = 0.1 + index * 0.002;
    astra.add(mesh);
    return { mesh, material, file, travel, rest: mesh.position.z };
  });

  const stars = add(new Points(starField(), starMaterial()), 3);

  // --------------------------------------------------------- marks on the bridge
  const marks = MARKS.map((mark) => {
    const mesh = add(new Mesh(outline(mark), markMaterial('#ffd21f')), 4);
    mesh.userData.until = 14;
    return { ...mark, mesh, at: new Vector3(...place(mark.anchor[0], mark.y, mark.anchor[1])) };
  });

  // ------------------------------------------------------------------ the crew
  const crew = CREW.map(([id, x, y, scale], index) => {
    const material = bakedMaterial('#6f5a8f');
    const group = new Group();
    group.position.set(...place(x, y, 0.004));
    const shadow = new Mesh(new PlaneGeometry(2.7, 1.9), shadowMaterial());
    shadow.rotation.x = -Math.PI / 2;
    shadow.renderOrder = 2;
    group.add(shadow);
    group.scale.setScalar(scale);
    group.visible = false;
    group.userData.until = y + 1;
    add(group);
    return { id, material, group, shadow, mesh: null, wait: 0.05 + (CREW.length - 1 - index) * 0.07, time: -1 };
  });

  // ------------------------------------------------------------------ loading
  const ignoreAbort = (error) => {
    if (!disposed && error.name !== 'AbortError') onError?.(error);
  };

  const showRoom = (pack, name) => {
    const room = rooms.get(name);
    room.mesh = mount(name, readGeometry(pack, name), room.material, room.until);
  };

  const packs = new Map();
  const getPack = (name) => {
    if (!packs.has(name)) packs.set(name, loadPack(`${base}${name}.pack`, abort.signal));
    return packs.get(name);
  };

  const fronts = new Map();
  const wantedFront = () => (size.width / size.height < 0.9 ? 'tall' : 'wide');
  const buildFront = async ({ pack, parts }) => {
    const geometries = await getPack(pack);
    if (disposed) return [];
    return Promise.all(parts.map(async ([name, flat]) => {
      const material = bakedMaterial(flat);
      const geometry = readGeometry(geometries, name);
      const meshes = [mount(name, geometry, material, -Infinity)];
      if (name.startsWith('F0')) meshes.push(mount('more', moreWall(geometry), material, -Infinity));
      await dress(material, baked(name));
      return meshes;
    })).then((meshes) => meshes.flat());
  };
  // Turning the phone swaps the front, once the other one is there.
  const showFront = async () => {
    const wanted = wantedFront();
    if (!fronts.has(wanted)) fronts.set(wanted, { promise: buildFront(FRONTS[wanted]), meshes: [] });
    const front = fronts.get(wanted);
    front.meshes = await front.promise;
    if (disposed || wanted !== wantedFront()) return;
    fronts.forEach(({ meshes }, name) => meshes.forEach((mesh) => { if (mesh) mesh.userData.until = name === wanted ? FRONT_UNTIL : -Infinity; }));
    dirty = true;
  };

  async function load() {
    const shell = await getPack('shell');
    if (disposed) return;
    ['R1', 'BR', 'R2', 'PH', 'R3', 'AS', 'R4', 'R5'].forEach((name) => showRoom(shell, name));

    const screen = (index) => {
      const mesh = phoneScreens[index];
      return dress(mesh.material, `${base}app-${mesh.userData.slug}.webp`).then((picture) => {
        if (picture) fitPicture(mesh.geometry, mesh.userData.ratio, picture.ratio);
      });
    };

    // What the first view needs.
    await Promise.all([
      showFront(),
      dress(rooms.get('R1').material, baked('R1')),
      dress(rooms.get('BR').material, baked('BR')),
      dress(rooms.get('R2').material, baked('R2')),
      screen(0),
    ]);
    if (disposed) return;
    fades.forEach((material) => { material.uniforms.uReady.value = 1; });
    fades.clear();
    dirty = true;
    opened = true;
    onReady?.();
    await showFront();

    // Then the rest, in walking order.
    await dress(rooms.get('PH').material, baked('PH'));
    await Promise.all(phoneScreens.slice(1).map((_mesh, index) => screen(index + 1)));
    await Promise.all([
      dress(rooms.get('R3').material, baked('R3')),
      dress(rooms.get('AS').material, baked('AS')),
      dress(wallpaper.material, `${base}astra-wall.webp`),
      ...layers.map((layer) => dress(layer.material, `${base}${layer.file}.webp`)),
    ]);
    const [monsters, cityPack] = await Promise.all([
      loadPack(`${base}monsters.pack`, abort.signal),
      loadPack(`${base}city.pack`, abort.signal),
    ]);
    if (disposed) return;
    crew.forEach((member) => {
      member.mesh = new Mesh(readGeometry(monsters, `MO_${member.id}`), member.material);
      member.group.add(member.mesh);
    });
    city.mesh = mount('CT', readGeometry(cityPack, 'CT'), city.material, 103);
    dirty = true;
    await Promise.all([
      ...crew.map((member) => dress(member.material, `${base}MO_${member.id}.webp`)),
      dress(rooms.get('R4').material, baked('R4')),
      dress(rooms.get('R5').material, baked('R5')),
      dress(city.material, baked('CT')),
    ]);
  }

  // ------------------------------------------------------------------- camera
  const aim = (target) => {
    (fitted ? fittedAt : wideAt)(view.u, pose);
    const aspect = size.width / size.height;
    // Landscape keys give a vertical angle at 16:9; narrower windows keep the
    // same width instead. On phones the keys are already fitted to the screen.
    const half = fitted ? pose.tan : Math.tan((pose.fov * DEG) / 2);
    const vertical = fitted ? half / aspect : Math.max(half, (half * 1.62) / aspect);
    target.fov = (Math.atan(vertical) * 2) / DEG;
    target.aspect = aspect;
    if (fitted) {
      // Walk round the exhibit, keeping it in front.
      const turn = (view.px + view.drift) * 7 * DEG;
      const aside = pose.reach * Math.tan(turn);
      const yaw = pose.yaw * DEG;
      target.position.set(...place(pose.x + Math.cos(yaw) * aside, pose.y - Math.sin(yaw) * aside, pose.z));
      target.rotation.set(pose.pitch * DEG, turn * 0.94 - yaw, 0);
    } else {
      target.position.set(...place(pose.x + view.px * 0.34, pose.y, pose.z - view.py * 0.34 * 0.35));
      target.rotation.set(pose.pitch * DEG, -(pose.yaw - view.px * 0.7) * DEG, 0);
    }
    target.updateProjectionMatrix();
    target.projectionMatrix.elements[8] = -pose.sx * (fitted ? 1 : clamp((aspect - 1) / 0.6));
    target.projectionMatrix.elements[9] = -pose.hy;
    target.projectionMatrixInverse.copy(target.projectionMatrix).invert();
    target.updateMatrixWorld();
  };

  // ---------------------------------------------------------------- animation
  // A value from 0 to 1 that runs up while `on` holds and quickly back after.
  const plays = new Map();
  const play = (name, on, seconds, dt) => {
    const value = clamp((plays.get(name) ?? 0) + (on ? dt / seconds : -dt * 2.5));
    plays.set(name, value);
    if (value > 0 && value < 1) playing = true;
    return value;
  };

  const animate = (dt) => {
    playing = false;
    const { u } = view;
    shared.uTime.value += dt;
    sky.position.copy(camera.position);

    fades.forEach((material) => {
      const ready = material.uniforms.uReady;
      ready.value = Math.min(1, ready.value + dt * 3);
      if (ready.value === 1) fades.delete(material);
    });

    // With a mouse wheel these follow the scroll. On a phone a swipe lands on
    // the exhibit, and then they play by themselves.
    const outline0 = fitted ? play('marks', u > 0.86 && u < 1.96, 1.5, dt) : smooth(0.72, 1.12, u);
    marks.forEach((mark, index) => { mark.mesh.material.uniforms.uDraw.value = smooth(index * 0.3, 0.7 + index * 0.3, outline0); });

    const open = fitted
      ? smooth(0, 1, play('astra', u > ASTRA_AT + 0.3 && u < ASTRA_AT + 0.9, 1.1, dt))
      : smooth(ASTRA_AT + 0.14, ASTRA_AT + 0.46, u) * (1 - smooth(ASTRA_AT + 0.74, ASTRA_AT + 0.98, u));
    layers.forEach(({ mesh, material, travel, rest }) => {
      mesh.position.z = rest + travel * open;
      material.uniforms.uSheet.value = smooth(0.02, 0.3, open);
    });

    const show = u > BURPLINGS_AT - 0.14;
    crew.forEach((member, index) => {
      if (!show) member.time = -1;
      else if (member.time < 0) member.time = 0;
      else member.time += dt;
      const t = member.time - member.wait;
      member.group.visible = t > 0;
      if (t <= 0) return;
      // A springy jump out of the floor, then slow breathing.
      const spring = 1 - Math.exp(-6 * t) * Math.cos(15 * t);
      const breath = Math.sin(shared.uTime.value * 2.1 + index * 1.7) * 0.018;
      const stretch = spring + breath;
      if (member.mesh) member.mesh.scale.set(1 / Math.sqrt(Math.max(stretch, 0.2)), Math.max(stretch, 0.01), 1 / Math.sqrt(Math.max(stretch, 0.2)));
      member.shadow.material.uniforms.uAlpha.value = clamp(t * 4);
    });

    const scan = city.material.uniforms.uScan;
    scan.value = -0.05 + 1.15 * (fitted
      ? smooth(0, 1, play('scan', u > CITY_AT + 0.22, 2.4, dt))
      : smooth(CITY_AT + 0.16, CITY_AT + 0.62, u));
    stars.visible = u > ASTRA_AT - 1.2 && u < CITY_AT + 0.1;
  };

  const alive = () => {
    const { u } = view;
    if (fades.size || playing) return true;
    if (u < 1.05) return true;
    return u > ASTRA_AT - 0.6 && u < CITY_AT + 0.1;
  };

  const project = new Vector3();
  const placeLabels = () => {
    marks.forEach((mark) => {
      const element = labels.get(mark.label);
      if (!element) return;
      project.copy(mark.at).project(camera);
      const visible = mark.mesh.material.uniforms.uDraw.value > 0.85 && view.u < 1.98 && Math.abs(project.x) < 0.98;
      element.style.opacity = visible ? 1 : 0;
      const shift = mark.side === 'left' ? ' translateX(calc(-100% - 1rem))' : '';
      element.style.transform = `translate(${((project.x + 1) / 2) * size.width}px, ${((1 - project.y) / 2) * size.height}px)${shift}`;
    });
  };

  const cull = (from) => {
    const forward = -from.position.z;
    scene.children.forEach((child) => {
      const { until } = child.userData;
      if (until !== undefined && !crew.some((member) => member.group === child)) child.visible = forward < until;
    });
  };

  const draw = () => {
    cull(camera);
    const forward = -camera.position.z;
    water.visible = forward < 0.6;
    if (water.visible) {
      mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
      mirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      mirrorCamera.matrixWorld.copy(flip).multiply(camera.matrixWorld);
      mirrorCamera.matrixWorldInverse.copy(mirrorCamera.matrixWorld).invert();
      water.visible = false;
      sea.visible = false;
      renderer.setRenderTarget(mirrorTarget);
      renderer.render(scene, mirrorCamera);
      renderer.setRenderTarget(null);
      water.visible = true;
      sea.visible = true;
    }
    renderer.render(scene, camera);
  };

  const resize = () => {
    const bounds = canvas.parentElement.getBoundingClientRect();
    size.width = Math.max(1, Math.round(bounds.width));
    size.height = Math.max(1, Math.round(bounds.height));
    renderer.setPixelRatio(size.ratio);
    renderer.setSize(size.width, size.height, false);
    const pixels = renderer.getDrawingBufferSize(new Vector2());
    mirrorTarget.setSize(Math.round(pixels.x * 0.5), Math.round(pixels.y * 0.5));
    water.material.uniforms.uView.value.copy(pixels);
    stars.material.uniforms.uScale.value = pixels.y;
    fitted = frame !== null;
    if (fitted) fittedAt = createFittedPath({ width: size.width, height: size.height, ...frame });
    // Under the words of an upright screen the water is still and dark.
    if (fitted && !frame.left) water.material.uniforms.uCalm.value.set(1 - (frame.bottom + 175) / size.height, 1 - (frame.bottom + 25) / size.height);
    else water.material.uniforms.uCalm.value.set(-1, 0);
    if (opened) showFront().catch(ignoreAbort);
    dirty = true;
  };

  const tick = (now) => {
    const dt = Math.min((now - previous) / 1000 || 0.016, 0.1);
    previous = now;
    const ease = 1 - Math.exp(-dt * 7.5);
    const move = view.target - view.u;
    view.u += Math.abs(move) < 1e-4 ? move : move * ease;
    view.px += (view.tx - view.px) * (1 - Math.exp(-dt * 4));
    view.py += (view.ty - view.py) * (1 - Math.exp(-dt * 4));
    // Arriving on a phone, the camera swings once or twice before it stands still.
    view.rest = fitted && Math.abs(move) < 0.004 ? view.rest + dt : 0;
    const drift = view.rest < 7 ? 0.42 * Math.sin(view.rest * 1.5) * Math.exp(-view.rest / 2.2) : 0;
    view.drift += (drift - view.drift) * (1 - Math.exp(-dt * 5));
    const swaying = fitted && view.rest < 7.5 ? view.rest > 0 : Math.abs(view.tx - view.px) + Math.abs(view.ty - view.py) > 0.002;
    const moving = Math.abs(move) > 1e-4 || swaying || dirty;
    // Water, stars and monsters do not need every frame.
    if (!moving && !(alive() && now - lastDraw > 30)) return;
    animate(moving ? dt : (now - lastDraw) / 1000);
    aim(camera);
    draw();
    placeLabels();
    dirty = false;
    lastDraw = now;

    // Step the resolution down on devices that cannot keep up.
    slowFrames = dt > 0.034 && moving ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames > 40 && size.ratio > 1) {
      size.ratio = Math.max(1, size.ratio - 0.35);
      slowFrames = 0;
      resize();
    }
  };

  size.ratio = Math.min(window.devicePixelRatio || 1, roomy ? 2 : 1.75);
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement);
  load().catch(ignoreAbort);

  const pointer = new Vector2();
  return {
    camera,
    setTarget(u) { view.target = u; },
    jump(u) { view.target = u; view.u = u; dirty = true; },
    setPointer(x, y) { view.tx = x; view.ty = y; },
    // `next` is { left, top, bottom }, or null for the wide layout.
    setFrame(next) {
      if (['left', 'top', 'bottom'].every((edge) => frame?.[edge] === next?.[edge])) return;
      frame = next;
      resize();
    },
    setLabel(name, element) {
      if (element) labels.set(name, element);
      else labels.delete(name);
      dirty = true;
    },
    // Which app stands under the pointer, if any.
    hit(x, y) {
      if (view.u < FIRST_PHONE - 0.2 || view.u > BURPLINGS_AT - 0.1) return null;
      raycaster.setFromCamera(pointer.set(x, y), camera);
      const [first] = raycaster.intersectObjects([...phoneScreens.filter((mesh) => mesh.visible), wallpaper], false);
      if (!first) return null;
      return first.object.userData.slug ?? 'astra-launcher';
    },
    start() {
      if (running) return;
      running = true;
      previous = performance.now();
      dirty = true;
      renderer.setAnimationLoop(tick);
    },
    stop() {
      if (!running) return;
      running = false;
      renderer.setAnimationLoop(null);
    },
    draw,
    dispose() {
      disposed = true;
      abort.abort();
      observer.disconnect();
      renderer.setAnimationLoop(null);
      scene.traverse((object) => {
        object.geometry?.dispose();
        object.material?.dispose();
      });
      disposables.forEach((item) => item.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
