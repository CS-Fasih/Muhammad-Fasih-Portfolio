# The building

The homepage scene is modelled in Python, lit once in Blender, and shown on the
site without any live lighting. That is why it looks like a rendering and still
runs on a phone.

| File | What it does |
|---|---|
| `building.py` | Walls with round doorways, floors, plaster, sun, sky and render settings |
| `exhibits.py` | The name on the front, the bridge, the phones, Astra, the city |
| `lettering.py` | 3D letters from the site's own typeface |
| `bake.py` | Bakes the light of each group into one picture |
| `monsters.py` | Does the same for the Burplings, from their private art scripts |
| `pack.py` | Writes compressed geometry and WebP pictures to `client/public/hall/` |
| `stills.mjs` | Takes the still pictures and the preview image from the running site |

The scene itself runs in `client/src/hall/`: `layout.js` holds the shared
measurements, `path.js` the camera, `materials.js` the shaders, `scene.js` the rest.

## Baking again

```bash
cd tools/hall
python3.13 -m venv .venv && .venv/bin/pip install -r requirements.txt

.venv/bin/python bake.py F0,LW 2048 56          # front wall and name
.venv/bin/python bake.py R1,BR 2048 44          # rust room and bridge
.venv/bin/python bake.py R2 2048 40
.venv/bin/python bake.py R3 2048 72
.venv/bin/python bake.py R4,CT 2048 44
.venv/bin/python bake.py R5 1024 24
.venv/bin/python bake.py PH,AS 512 48
.venv/bin/python bake.py F0 2048 48 portrait    # name on two lines, for phones
.venv/bin/python bake.py LP 1024 48 portrait
.venv/bin/python pack.py
```

On four CPU cores all of it takes about 20 minutes. For a quick look use a picture
size of 512 and 8 samples. Then start the site and take the stills again:

```bash
npm --prefix client run dev -- --port 5199
node tools/hall/stills.mjs
```

## Changing things

- **A phone's screen:** replace `client/public/hall/app-<slug>.webp`. Use 640 by 1416
  pixels, the shape of the phones, or the sides are cut off.
  The order of the phones is `PHONE_ORDER` in `client/src/hall/layout.js`.
- **Astra's layers:** `client/public/hall/astra-*.webp`, one transparent picture per
  layer, all the same size as the screen.
- **Where the camera goes:** `client/src/hall/path.js`. No new bake is needed. On
  phones each stop names what it shows, and the scene fits that into the space the
  words leave: above them on an upright screen, beside them when the phone is held
  sideways. `Walk.jsx` measures that space and passes it to `setFrame`.
- **Walls, colours, objects:** edit `building.py` or `exhibits.py`, then bake the
  groups that changed. Light bounces between rooms, so bake the neighbours too.
