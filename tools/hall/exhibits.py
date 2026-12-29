"""What stands in the rooms: the name, the bridge, the phones, Astra, the city."""

import math
import os
import random

import bpy  # first, because it provides bmesh and mathutils
import bmesh
from mathutils import Matrix, Vector

import lettering
from building import H, WALLS, box, cheap_bounces, flat, lin, mesh, plaster, screen_mat

HERE = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(HERE, "..", "..", "client", "public")
FONT = os.path.join(
    HERE,
    "../../client/node_modules/@fontsource-variable/commissioner/files/commissioner-latin-flar-normal.woff2",
)


def to_mesh(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    n = bpy.data.objects.new(o.name + "_m", me)
    n.matrix_world = o.matrix_world.copy()
    bpy.context.scene.collection.objects.link(n)
    g = o.get("grp", "F0")
    bpy.data.objects.remove(o)
    n["grp"] = g
    return n


# ------------------------------------------------------------------ name on the facade
def letters(wide=True):
    m = flat("letters", "letters", 0.42)
    font = lettering.instance(FONT, os.path.join("build", "commissioner.ttf"), wght=600, FLAR=100)
    lines = [("Muhammad Fasih", 6.62, 1.72)] if wide else [("Muhammad", 7.42, 1.2), ("Fasih", 6.2, 1.2)]
    out = []
    for i, (t, z, s) in enumerate(lines):
        cu, w = lettering.text_curve("name%d" % i, t, font, s, extrude=0.055, bevel=0.008, tracking=0.004)
        cu.materials.append(m)
        o = bpy.data.objects.new("name%d" % i, cu)
        bpy.context.scene.collection.objects.link(o)
        o.rotation_euler = (math.pi / 2, 0, 0)
        o.location = (0, -0.17, z)
        o["grp"] = "LW" if wide else "LP"
        out.append(o)
        print("name width", w)
    return out


# ------------------------------------------------------------------ concrete
def concrete(tint=1.0, stripes=False):
    k = ("conc", tint, stripes)
    if k in _m2:
        return _m2[k]
    m = bpy.data.materials.new("concrete")
    m.use_nodes = True
    nt = m.node_tree
    N = nt.nodes
    L = nt.links
    b = N["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.86
    tc = N.new("ShaderNodeTexCoord")

    def noise(s, d=8, r=0.6, vec=None, sc=None):
        n = N.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = s
        n.inputs["Detail"].default_value = d
        n.inputs["Roughness"].default_value = r
        v = tc.outputs["Object"]
        if sc:
            mp = N.new("ShaderNodeMapping")
            mp.inputs["Scale"].default_value = sc
            L.new(v, mp.inputs["Vector"])
            v = mp.outputs[0]
        L.new(v, n.inputs["Vector"])
        return n

    ramp = N.new("ShaderNodeValToRGB")
    E = ramp.color_ramp.elements
    E[0].color = lin("#7d786f")
    E[0].position = 0.3
    E[1].color = lin("#bdb7ab")
    E[1].position = 0.68
    n1 = noise(0.9, 10, 0.66)
    L.new(n1.outputs["Fac"], ramp.inputs["Fac"])
    st = noise(1.6, 6, 0.6, sc=(3.2, 3.2, 0.16))
    sr = N.new("ShaderNodeMapRange")
    sr.inputs["From Min"].default_value = 0.42
    sr.inputs["From Max"].default_value = 0.62
    sr.inputs["To Min"].default_value = 0.62
    sr.inputs["To Max"].default_value = 1.05
    L.new(st.outputs["Fac"], sr.inputs["Value"])
    mx = N.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    mx.blend_type = "MULTIPLY"
    mx.inputs["Factor"].default_value = 0.75
    L.new(ramp.outputs["Color"], mx.inputs["A"])
    cb = N.new("ShaderNodeCombineColor")
    [L.new(sr.outputs[0], cb.inputs[i]) for i in range(3)]
    L.new(cb.outputs[0], mx.inputs["B"])
    col = mx.outputs["Result"]
    if stripes:
        sp = N.new("ShaderNodeSeparateXYZ")
        L.new(tc.outputs["Object"], sp.inputs[0])
        a = N.new("ShaderNodeMath")
        a.operation = "ADD"
        L.new(sp.outputs["X"], a.inputs[0])
        L.new(sp.outputs["Z"], a.inputs[1])
        a2 = N.new("ShaderNodeMath")
        a2.operation = "ADD"
        L.new(a.outputs[0], a2.inputs[0])
        L.new(sp.outputs["Y"], a2.inputs[1])
        f = N.new("ShaderNodeMath")
        f.operation = "FRACT"
        mu = N.new("ShaderNodeMath")
        mu.operation = "MULTIPLY"
        mu.inputs[1].default_value = 1.55
        L.new(a2.outputs[0], mu.inputs[0])
        L.new(mu.outputs[0], f.inputs[0])
        g = N.new("ShaderNodeMath")
        g.operation = "GREATER_THAN"
        g.inputs[1].default_value = 0.5
        L.new(f.outputs[0], g.inputs[0])
        m2 = N.new("ShaderNodeMix")
        m2.data_type = "RGBA"
        L.new(g.outputs[0], m2.inputs["Factor"])
        L.new(col, m2.inputs["A"])
        m2.inputs["B"].default_value = lin("#F07A1E")
        col = m2.outputs["Result"]
    L.new(col, b.inputs["Base Color"])
    fn = noise(26, 10, 0.7)
    bp = N.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.5
    bp.inputs["Distance"].default_value = 0.02
    L.new(fn.outputs["Fac"], bp.inputs["Height"])
    L.new(bp.outputs["Normal"], b.inputs["Normal"])
    cheap_bounces(m, lin("#968F85") if not stripes else lin("#B0855C"))
    _m2[k] = m
    return m


_m2 = {}


def cyl(name, a, b, r, mat, grp, n=10):
    a, b = Vector(a), Vector(b)
    d = b - a
    q = d.to_track_quat("Z", "Y").to_matrix()
    v = []
    f = []
    for i in range(n):
        t = 2 * math.pi * i / n
        p = q @ Vector((math.cos(t) * r, math.sin(t) * r, 0))
        v += [a + p, a + p + d]
    for i in range(n):
        j = (i + 1) % n
        f.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    return mesh(name, v, f, [mat], grp, smooth=True)


def ribbon(name, pts, widths, normal, mat, grp):
    """thin jagged strip lying on a face, used for cracks"""
    n = Vector(normal)
    v = []
    f = []
    for i, p in enumerate(pts):
        p = Vector(p)
        d = (Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])).normalized()
        s = n.cross(d) * widths[i] / 2
        v += [p + s + n * 0.004, p - s + n * 0.004]
        if i:
            f.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
    return mesh(name, v, f, [mat], grp)


BR = dict(y0=11.6, y1=13.8, z=4.95)  # bridge deck


def crack(rng, x, z, ang, L, y, w=0.022, seg=0.09):
    pts = []
    ws = []
    a = ang
    n = int(L / seg)
    px, pz = x, z
    for i in range(n + 1):
        pts.append((px, y, pz))
        t = i / n
        ws.append(w * (1 - abs(2 * t - 1) ** 3) * rng.uniform(0.55, 1.3) + 0.003)
        a = ang + rng.uniform(-0.75, 0.75)
        px += math.cos(a) * seg
        pz += math.sin(a) * seg
    return pts, ws


def bridge():
    g = "BR"
    c = concrete()
    st = concrete(stripes=True)
    steel = flat("steel", "#3E6E63", 0.5, 0.2)
    y0, y1, z = BR["y0"], BR["y1"], BR["z"]
    # deck and edge beams
    box("deck", -10, 10, y0 + 0.28, y1 - 0.28, z, z + 0.28, c, g, skip="lr")
    box("deckT", -10, 10, y0 + 0.28, y1 - 0.28, z + 0.28, z + 0.285, st, g, skip="bfklr")
    for s, (a, b) in enumerate(((y0, y0 + 0.28), (y1 - 0.28, y1))):
        box("beam%d" % s, -10, 10, a, b, z - 0.42, z + 0.52, c, g, skip="lr")
    # diaphragms under the deck
    for x in (-7.6, -2.9, 2.9, 7.6):
        box("dia", x - 0.12, x + 0.12, y0 + 0.28, y1 - 0.28, z - 0.36, z, c, g, skip="t")
    # piers with flared heads
    for x in (5.35,):
        w, d = 0.46, 0.46
        y = (y0 + y1) / 2
        b = 0.0
        box("pier", x - w, x + w, y - d, y + d, 0, z - 1.35, c, g, skip="bt")
        v = [
            (x - w, y - d, z - 1.35),
            (x + w, y - d, z - 1.35),
            (x + w, y + d, z - 1.35),
            (x - w, y + d, z - 1.35),
            (x - w - 0.12, y0 - 0.02, z - 0.42),
            (x + w + 0.12, y0 - 0.02, z - 0.42),
            (x + w + 0.12, y1 + 0.02, z - 0.42),
            (x - w - 0.12, y1 + 0.02, z - 0.42),
        ]
        mesh("head", v, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], [c], g)
        box("foot", x - 0.72, x + 0.72, y - 0.72, y + 0.72, 0, 0.22, c, g, skip="b")
    # railing
    for y in (y0 + 0.14, y1 - 0.14):
        for h in (0.98, 0.70, 0.42, 0.14):
            cyl(
                "rail",
                (-10, y, z + 0.52 + h * 0.98),
                (10, y, z + 0.52 + h * 0.98),
                0.028 if h < 0.9 else 0.04,
                steel,
                g,
                8,
            )
        for i in range(17):
            x = -10 + i * 1.25
            box("post", x - 0.03, x + 0.03, y - 0.03, y + 0.03, z + 0.52, z + 0.52 + 1.0, steel, g, skip="b")
    # damage on the near face
    rng = random.Random(4)
    dk = flat("crackm", "#1c1916", 0.95)
    yb = y0
    p, w = crack(rng, 1.25, z - 0.38, 1.12, 0.98, yb, 0.03)
    ribbon("cr1", p, w, (0, -1, 0), dk, g)
    k = len(p) // 2
    p2, w2 = crack(rng, p[k][0], p[k][2], 0.35, 0.75, yb, 0.016)
    ribbon("cr2", p2, w2, (0, -1, 0), dk, g)
    p3, w3 = crack(rng, p[k + 2][0], p[k + 2][2], 2.4, 0.5, yb, 0.012)
    ribbon("cr3", p3, w3, (0, -1, 0), dk, g)
    # spalled corner with bars on the right pier
    x0 = 5.35
    yf = (y0 + y1) / 2 - 0.46
    pts = []
    for i in range(26):
        t = 2 * math.pi * i / 26
        r = 1 + rng.uniform(-0.18, 0.18)
        pts.append((x0 - 0.05 + math.cos(t) * 0.30 * r, 1.72 + math.sin(t) * 0.62 * r))
    inner = [(x0 - 0.05 + (a - (x0 - 0.05)) * 0.8, 1.72 + (b - 1.72) * 0.84) for a, b in pts]
    v = [(a, yf - 0.003, b) for a, b in pts] + [(a, yf + 0.0, b) for a, b in inner]
    n = len(pts)
    rough = bpy.data.materials.new("spall")
    rough.use_nodes = True
    nt = rough.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 1
    no = nt.nodes.new("ShaderNodeTexVoronoi")
    no.inputs["Scale"].default_value = 22
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(tc.outputs["Object"], no.inputs["Vector"])
    r = nt.nodes.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].color = lin("#3a332c")
    r.color_ramp.elements[1].color = lin("#8d8072")
    r.color_ramp.elements[1].position = 0.6
    nt.links.new(no.outputs["Distance"], r.inputs["Fac"])
    nt.links.new(r.outputs[0], b.inputs["Base Color"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 1
    bp.inputs["Distance"].default_value = 0.06
    nt.links.new(no.outputs["Distance"], bp.inputs["Height"])
    nt.links.new(bp.outputs[0], b.inputs["Normal"])
    mesh("spall", [(a, yf - 0.004, b) for a, b in pts], [tuple(range(n))[::-1]], [rough], g)
    rust = flat("rebar", "#8A4423", 0.8)
    for dx in (-0.17, 0.0, 0.15):
        cyl(
            "bar",
            (x0 - 0.05 + dx, yf - 0.012, 1.2 + abs(dx)),
            (x0 - 0.05 + dx, yf - 0.012, 2.24 - abs(dx)),
            0.014,
            rust,
            g,
            8,
        )
    for dz in (1.45, 1.78, 2.05):
        cyl("tie", (x0 - 0.27, yf - 0.024, dz), (x0 + 0.16, yf - 0.024, dz), 0.009, rust, g, 6)


# ------------------------------------------------------------------ phones
# Same order and measurements as client/src/hall/layout.js
APPS = ["kingside", "kodaro-player", "clavenote", "safeboard", "handshake", "viewza", "shrinkshift"]
PH = dict(w=1.94, h=4.16, t=0.17, x=-2.05, y0=26.4, dy=3.75, rot=30)


def rrect(w, h, r, n=8):
    p = []
    for cx, cy, a in (
        (w / 2 - r, h / 2 - r, 0),
        (-w / 2 + r, h / 2 - r, 90),
        (-w / 2 + r, -h / 2 + r, 180),
        (w / 2 - r, -h / 2 + r, 270),
    ):
        for i in range(n + 1):
            t = math.radians(a + 90 * i / n)
            p.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return p


def phone(i, app, preview=True):
    w, h, t = PH["w"], PH["h"], PH["t"]
    g = "PH"
    metal = flat("phmetal", "#23262B", 0.35, 0.9)
    glass = flat("phglass", "#050607", 0.25)
    M = Matrix.Translation((PH["x"], PH["y0"] + i * PH["dy"], h / 2)) @ Matrix.Rotation(
        math.radians(PH["rot"]), 4, "Z"
    )
    P = rrect(w, h, 0.27)
    n = len(P)
    b = 0.022
    ring = lambda y, s: [M @ Vector((x * (1 - s / w * 2), y, z * (1 - s / h * 2))) for x, z in P]
    v = ring(-t / 2, b) + ring(-t / 2 + b, 0) + ring(t / 2 - b, 0) + ring(t / 2, b)
    f = []
    for k in range(3):
        for j in range(n):
            q = (j + 1) % n
            f.append((k * n + j, k * n + q, (k + 1) * n + q, (k + 1) * n + j))
    f.append(tuple(range(n))[::-1])
    f.append(tuple(3 * n + j for j in range(n)))
    fm = [0] * (3 * n) + [1, 0]
    o = mesh("ph%d" % i, v, f, [metal, glass], g, fm)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    sw, sh = w - 0.11, h - 0.11
    path = os.path.join(PUBLIC, "hall", f"app-{app}.webp")
    if preview and os.path.exists(path):
        S = rrect(sw, sh, 0.22)
        me = bpy.data.meshes.new("scr")
        me.from_pydata([tuple(M @ Vector((x, -t / 2 - 0.004, z))) for x, z in S], [], [tuple(range(len(S)))])
        uv = me.uv_layers.new()
        im = bpy.data.images.load(path, check_existing=True)
        ar = im.size[1] / im.size[0]
        want = sh / sw
        for lo in me.loops:
            x, z = S[lo.vertex_index]
            u = x / sw + 0.5
            q = z / sh + 0.5
            if ar > want:
                q = 1 - (1 - q) * want / ar  # taller image: keep the top
            else:
                u = 0.5 + (u - 0.5) * ar / want
            uv.data[lo.index].uv = (u, q)
        me.materials.append(screen_mat(path, 1.15))
        so = bpy.data.objects.new("scr%d" % i, me)
        bpy.context.scene.collection.objects.link(so)
        so["grp"] = "SCREEN"


# ------------------------------------------------------------------ Astra Launcher
AS = dict(x=0.4, y=70.4, h=4.4, rot=9, base=0.16)


def slab(name, M, w, h, t, grp, mats):
    P = rrect(w, h, 0.29 * w / 1.94)
    n = len(P)
    b = 0.022
    ring = lambda y, s: [M @ Vector((x * (1 - s / w * 2), y, z * (1 - s / h * 2))) for x, z in P]
    v = ring(-t / 2, b) + ring(-t / 2 + b, 0) + ring(t / 2 - b, 0) + ring(t / 2, b)
    f = []
    for k in range(3):
        for j in range(n):
            q = (j + 1) % n
            f.append((k * n + j, k * n + q, (k + 1) * n + q, (k + 1) * n + j))
    f.append(tuple(range(n))[::-1])
    f.append(tuple(3 * n + j for j in range(n)))
    o = mesh(name, v, f, mats, grp, [0] * (3 * n) + [1, 0])
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return o


def astra(preview=True):
    g = "R3"
    n = 96
    r = 2.7
    cx, cy, h = AS["x"], AS["y"], AS["base"]
    dark = plaster("plum", dark=1.2, rough=0.5, bump=0.1)
    v = [
        (cx + math.cos(2 * math.pi * i / n) * r, cy + math.sin(2 * math.pi * i / n) * r, z)
        for z in (0, h)
        for i in range(n)
    ]
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))]
    mesh("dais", v, f, [dark], g)
    H_ = AS["h"]
    w = H_ / 2.14
    M = Matrix.Translation((cx, cy, h + H_ / 2)) @ Matrix.Rotation(math.radians(AS["rot"]), 4, "Z")
    slab(
        "asbody",
        M,
        w,
        H_,
        0.18,
        "AS",
        [flat("phmetal", "#23262B", 0.35, 0.9), flat("phglass", "#050607", 0.25)],
    )
    sw, sh = w - 0.12, H_ - 0.12
    S = rrect(sw, sh, 0.24)
    me = bpy.data.meshes.new("as")
    me.from_pydata([tuple(M @ Vector((x, -0.094, z))) for x, z in S], [], [tuple(range(len(S)))])
    uv = me.uv_layers.new()
    for lo in me.loops:
        x, z = S[lo.vertex_index]
        uv.data[lo.index].uv = (x / sw + 0.5, z / sh + 0.5)
    me.materials.append(screen_mat(os.path.join(PUBLIC, "work", "astra-home.webp"), 2.2))
    o = bpy.data.objects.new("as", me)
    bpy.context.scene.collection.objects.link(o)
    o["grp"] = "SCREEN"

    def area(name, pos, target, power, size, col):
        l = bpy.data.lights.new(name, "AREA")
        l.energy = power
        l.size = size
        l.color = col
        q = bpy.data.objects.new(name, l)
        bpy.context.scene.collection.objects.link(q)
        q.location = pos
        q.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()

    area("cove", (0, cy - 1, H - 0.3), (0, cy, 0), 1500, 8, (1, 0.86, 0.92))
    area("wash", (-3, WALLS[3]["y"] - 6.5, H - 0.4), (-5, WALLS[3]["y"], 3), 900, 3, (1, 0.80, 0.86))
    area("rim", (cx + 4.6, cy + 3.4, 6.5), (cx, cy, 2.2), 700, 1.2, (1, 0.70, 0.46))


# ------------------------------------------------------------------ city model
def city(seed=11):
    g = "CT"
    base = flat("ctbase", "#F2F1EC", 0.8)
    wh = flat("ctwhite", "#F6F5F1", 0.75)
    rng = random.Random(seed)
    cy = 95.2
    S = 6.6
    h0 = 0.55
    box("ctb", -S, S, cy - S, cy + S, 0, h0, base, g, skip="b")
    blds = []
    # streets: irregular grid with one diagonal avenue and a park
    xs = [-S + 0.25]
    while xs[-1] < S - 1.2:
        xs.append(xs[-1] + rng.uniform(1.25, 2.3))
    ys = [-S + 0.25]
    while ys[-1] < S - 1.2:
        ys.append(ys[-1] + rng.uniform(1.25, 2.2))
    xs[-1] = S - 0.1
    ys[-1] = S - 0.1
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            x0, x1, y0, y1 = xs[i] + 0.13, xs[i + 1] - 0.13, ys[j] + 0.13, ys[j + 1] - 0.13
            kind = "park" if (i, j) in ((2, 3), (5, 1)) else "b"
            if kind == "park":
                blds.append(dict(k="park", x0=x0, x1=x1, y0=y0, y1=y1, h=0.03))
                continue
            # split the block into lots
            nx = max(1, int((x1 - x0) / rng.uniform(0.42, 0.78)))
            ny = max(1, int((y1 - y0) / rng.uniform(0.42, 0.78)))
            for a in range(nx):
                for b in range(ny):
                    if rng.random() < 0.08:
                        continue
                    lx0 = x0 + (x1 - x0) * a / nx + 0.03
                    lx1 = x0 + (x1 - x0) * (a + 1) / nx - 0.03
                    ly0 = y0 + (y1 - y0) * b / ny + 0.03
                    ly1 = y0 + (y1 - y0) * (b + 1) / ny - 0.03
                    d = abs((lx0 + lx1) / 2 * 0.75 - (ly0 + ly1) / 2 * 0.66)
                    if d < 0.24:
                        continue  # avenue
                    ctr = math.hypot((lx0 + lx1) / 2 - 1.2, (ly0 + ly1) / 2 - 0.8)
                    hh = 0.10 + rng.random() ** 2.4 * 0.55 + max(0, 1 - ctr / 3.4) * rng.random() * 1.25
                    k = (
                        "industrial"
                        if (lx0 < -3.4 and ly0 < -2.2)
                        else "residential" if hh < 0.36 else "commercial"
                    )
                    blds.append(dict(k=k, x0=lx0, x1=lx1, y0=ly0, y1=ly1, h=hh))
    v = []
    f = []
    cls = []
    K = dict(residential=1, commercial=2, industrial=3, park=4)
    for b in blds:
        n = len(v)
        z0, z1 = h0, h0 + b["h"]
        X0, X1, Y0, Y1 = b["x0"], b["x1"], cy + b["y0"], cy + b["y1"]
        v += [
            (X0, Y0, z0),
            (X1, Y0, z0),
            (X1, Y1, z0),
            (X0, Y1, z0),
            (X0, Y0, z1),
            (X1, Y0, z1),
            (X1, Y1, z1),
            (X0, Y1, z1),
        ]
        f += [
            (n + 4, n + 5, n + 6, n + 7),
            (n, n + 1, n + 5, n + 4),
            (n + 2, n + 3, n + 7, n + 6),
            (n + 3, n, n + 4, n + 7),
            (n + 1, n + 2, n + 6, n + 5),
        ]
        cls += [K[b["k"]]] * 5
    o = mesh("city", v, f, [wh], g)
    at = o.data.attributes.new("cls", "INT", "FACE")
    at.data.foreach_set("value", cls)
    print("city buildings", len(blds))
    return o


def build(sc, preview=True, wide=True):
    letters(wide)
    bridge()
    for i, a in enumerate(APPS):
        phone(i, a, preview)
    astra(preview)
    city()
