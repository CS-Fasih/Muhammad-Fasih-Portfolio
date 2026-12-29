// Takes the still pictures of the scene: the first view that shows while the
// 3D part loads, the rooms for people who asked for less motion, two pictures
// for project pages, and the preview image for shared links.
//
//   npm --prefix client run dev -- --port 5199
//   node tools/hall/stills.mjs [name,name]
//
// Needs Playwright and Python with Pillow (for writing WebP and JPEG).
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright');
const site = process.env.SITE ?? 'http://localhost:5199/';
const publicFolder = fileURLToPath(new URL('../../client/public/', import.meta.url));
const temporary = mkdtempSync(path.join(tmpdir(), 'stills-'));
const only = process.argv[2]?.split(',');

// name, where on the walk
const ROOMS = [['hero', 0], ['bridge', 1.45], ['apps', 2.46], ['astra', 9.62], ['burplings', 10.5], ['city', 11.7]];
// name, camera x, y, z, yaw, pitch, fov, walk position for the animations
const PAGES = [
  ['hall-bridge', [0.9, -0.9, 1.72, 4, 7.5, 50], 1.5],
  ['hall-city', [0, 83.4, 12.2, 0, -45, 48], 11.75],
];

const save = (source, target, quality, crop = 1) => execFileSync('python3', ['-I', '-c', `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
im = im.crop((0, 0, im.width, round(im.height * float(sys.argv[4]))))
im.save(sys.argv[2], quality=int(sys.argv[3]), method=6) if sys.argv[2].endswith('webp') else im.save(sys.argv[2], quality=int(sys.argv[3]), optimize=True, progressive=True)
`, source, path.join(publicFolder, target), String(quality), String(crop)]);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function open(width, height, deviceScaleFactor) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
  await page.goto(site, { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('.walk__stage')?.dataset.mode === 'live', null, { timeout: 60000 });
  await page.waitForLoadState('networkidle');
  await page.addStyleTag({ content: '.bar, .opening, .words, .chatbot-bubble { opacity: 0 !important } .walk__stage::before, .walk__stage::after { content: none !important }' });
  await page.waitForTimeout(800);
  return page;
}

const shoot = async (page, name) => {
  const file = path.join(temporary, `${name}.png`);
  await page.screenshot({ path: file });
  return file;
};

const wanted = (name) => !only || only.includes(name);

async function rooms(width, height, scale, suffix, quality, crop, names = ROOMS.map(([name]) => name)) {
  if (!names.some(wanted)) return;
  const page = await open(width, height, scale);
  for (const [name, u] of ROOMS.filter(([room]) => names.includes(room) && wanted(room))) {
    // On upright screens the opening keeps the framing of the page. The other
    // rooms are shown as 4:5 pictures there, with the words below them.
    if (crop < 1 && name !== 'hero') await page.evaluate(([top, bottom]) => window.hall.setFrame({ left: 0, top, bottom }), [22, height * crop - 14]);
    await page.evaluate((at) => window.hall.jump(at), u);
    await page.waitForTimeout(3000);
    save(await shoot(page, name + suffix), `hall/still-${name}${suffix}.webp`, quality, name === 'hero' ? 1 : crop);
  }
  await page.close();
}

async function pages() {
  const page = await open(1920, 1080, 1);
  for (const [name, camera, u] of PAGES.filter(([picture]) => wanted(picture))) {
    await page.evaluate((at) => { window.hall.start(); window.hall.jump(at); }, u);
    await page.waitForTimeout(900);
    await page.evaluate(([x, y, z, yaw, pitch, fov]) => {
      const { hall } = window;
      hall.stop();
      const radians = Math.PI / 180;
      hall.camera.position.set(x, z, -y);
      hall.camera.rotation.set(pitch * radians, -yaw * radians, 0);
      hall.camera.fov = fov;
      hall.camera.updateProjectionMatrix();
      hall.camera.updateMatrixWorld();
      hall.draw();
      document.querySelectorAll('.walk__labels span').forEach((label) => { label.style.display = 'none'; });
    }, camera);
    await page.waitForTimeout(300);
    save(await shoot(page, name), `work/${name}.webp`, 82);
  }
  await page.close();
}

async function preview() {
  if (!wanted('og')) return;
  const page = await open(1200, 630, 1);
  await page.evaluate(() => window.hall.jump(0.02));
  await page.waitForTimeout(700);
  save(await shoot(page, 'og'), 'og-image.jpg', 86);
  await page.close();
}

await Promise.all([
  rooms(1600, 900, 1, '', 80, 1),
  rooms(412, 839, 2, '-tall', 80, (412 * 1.25) / 839),
  // A phone held sideways, for the opening only.
  rooms(868, 360, 2, '-low', 80, 1, ['hero']),
]);
await Promise.all([pages(), preview()]);
await browser.close();
