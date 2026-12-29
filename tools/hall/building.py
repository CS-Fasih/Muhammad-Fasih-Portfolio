"""The building: walls with round doorways, floors, plaster, sun and sky.

Blender axes: x right, y forward, z up. All lengths are metres. The camera path
in client/src/hall/path.js uses the same numbers.
"""

import bpy
import bmesh
import math
from mathutils import Vector

PAL = dict(
    teal="#0E5A60",
    rust="#C4532F",
    ochre="#E6A93C",
    plum="#40264A",
    pale="#A9C9D2",
    letters="#F3EFE7",
    concrete="#A8A39A",
    dark="#15161A",
)
H = 9.8  # wall height
T = 0.8  # wall thickness

# Each wall: how far in it stands, doorway radius and centre height, and the
# colour on the side you approach (front) and leave (back).
WALLS = [
    dict(y=0, r=3.05, cz=2.55, front="teal", back="rust"),
    dict(y=19, r=3.35, cz=2.8, front="rust", back="ochre"),
    dict(y=61, r=3.7, cz=3.1, front="ochre", back="plum"),
    dict(y=79, r=4.0, cz=3.35, front="plum", back="pale"),
    dict(y=104, r=4.4, cz=3.7, front="pale", back="pale"),
]
SUN = Vector((0.80, 0.42, -0.62)).normalized()


def lin(h, a=1):
    h = h.lstrip("#")
    r = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in r) + (a,)


_m = {}


def plaster(key, rough=0.88, bump=0.62, dark=1.0):
    k = (key, rough, bump, dark)
    if k in _m:
        return _m[k]
    m = bpy.data.materials.new("paint_" + key)
    m.use_nodes = True
    nt = m.node_tree
    N = nt.nodes
    L = nt.links
    b = N["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough
    c = lin(PAL.get(key, key))
    c = (c[0] * dark, c[1] * dark, c[2] * dark, 1)
    tc = N.new("ShaderNodeTexCoord")

    def noise(s, d=8, r=0.6):
        n = N.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = s
        n.inputs["Detail"].default_value = d
        n.inputs["Roughness"].default_value = r
        L.new(tc.outputs["Object"], n.inputs["Vector"])
        return n

    big = noise(0.35, 4, 0.55)
    mid = noise(2.2, 6, 0.6)
    fine = noise(38, 6, 0.65)
    # hand-applied paint: very slight tone drift
    mr = N.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = 0.3
    mr.inputs["From Max"].default_value = 0.7
    mr.inputs["To Min"].default_value = 0.90
    mr.inputs["To Max"].default_value = 1.07
    L.new(big.outputs["Fac"], mr.inputs["Value"])
    mx = N.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    mx.blend_type = "MULTIPLY"
    mx.inputs["Factor"].default_value = 1
    mx.inputs["A"].default_value = c
    cb = N.new("ShaderNodeCombineColor")
    for i in range(3):
        L.new(mr.outputs["Result"], cb.inputs[i])
    L.new(cb.outputs["Color"], mx.inputs["B"])
    L.new(mx.outputs["Result"], b.inputs["Base Color"])
    ad = N.new("ShaderNodeMath")
    ad.operation = "MULTIPLY_ADD"
    ad.inputs[1].default_value = 0.35
    L.new(fine.outputs["Fac"], ad.inputs[0])
    L.new(mid.outputs["Fac"], ad.inputs[2])
    bp = N.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = bump
    bp.inputs["Distance"].default_value = 0.05
    L.new(ad.outputs[0], bp.inputs["Height"])
    L.new(bp.outputs["Normal"], b.inputs["Normal"])
    cheap_bounces(m, (c[0] * 0.985, c[1] * 0.985, c[2] * 0.985, 1))
    _m[k] = m
    return m


def cheap_bounces(m, col):
    """light that has already bounced once does not need the fine wall texture"""
    nt = m.node_tree
    N = nt.nodes
    L = nt.links
    out = N["Material Output"]
    full = N["Principled BSDF"]
    d = N.new("ShaderNodeBsdfDiffuse")
    d.inputs["Color"].default_value = col
    mx = N.new("ShaderNodeMixShader")
    lp = N.new("ShaderNodeLightPath")
    g = N.new("ShaderNodeMath")
    g.operation = "GREATER_THAN"
    g.inputs[1].default_value = 0.5
    L.new(lp.outputs["Ray Depth"], g.inputs[0])
    L.new(g.outputs[0], mx.inputs[0])
    L.new(full.outputs[0], mx.inputs[1])
    L.new(d.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs["Surface"])


def flat(name, col, rough=0.5, metal=0, emit=0):
    if name in _m:
        return _m[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(PAL.get(col, col))
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = lin(PAL.get(col, col))
        b.inputs["Emission Strength"].default_value = emit
    _m[name] = m
    return m


def screen_mat(path, strength=1.0):
    m = bpy.data.materials.new("screen")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    e = nt.nodes.new("ShaderNodeEmission")
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(path, check_existing=True)
    nt.links.new(t.outputs["Color"], e.inputs["Color"])
    e.inputs["Strength"].default_value = strength
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


def link(o, grp):
    if o.name not in bpy.context.scene.collection.objects and not o.users_collection:
        bpy.context.scene.collection.objects.link(o)
    o["grp"] = grp
    return o


def mesh(name, verts, faces, mats, grp, fm=None, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    for m in mats:
        me.materials.append(m)
    if fm:
        for p, i in zip(me.polygons, fm):
            p.material_index = i
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    return link(bpy.data.objects.new(name, me), grp)


def box(name, x0, x1, y0, y1, z0, z1, mat, grp, skip=""):
    v = [
        (x0, y0, z0),
        (x1, y0, z0),
        (x1, y1, z0),
        (x0, y1, z0),
        (x0, y0, z1),
        (x1, y0, z1),
        (x1, y1, z1),
        (x0, y1, z1),
    ]
    F = dict(b=(3, 2, 1, 0), t=(4, 5, 6, 7), f=(0, 1, 5, 4), k=(2, 3, 7, 6), l=(3, 0, 4, 7), r=(1, 2, 6, 5))
    fs = [F[k] for k in F if k not in skip]
    return mesh(name, v, fs, [mat], grp)


def arc(cx, cz, r, n=112):
    a0 = math.pi + math.asin(min(cz / r, 1))
    a1 = -math.asin(min(cz / r, 1))
    return [
        (cx + r * math.cos(a0 + (a1 - a0) * i / n), max(cz + r * math.sin(a0 + (a1 - a0) * i / n), 0))
        for i in range(n + 1)
    ]


def portal_face(name, y, x0, x1, z1, cx, cz, r, mat, grp, flip=False):
    """wall face with a round opening that is cut off by the floor"""
    A = arc(cx, cz, r)
    bm = bmesh.new()
    pts = [(x0, 0)] + A + [(x1, 0), (x1, z1), (x0, z1)]
    clean = [pts[0]]
    for p in pts[1:]:
        if (p[0] - clean[-1][0]) ** 2 + (p[1] - clean[-1][1]) ** 2 > 1e-10:
            clean.append(p)
    vs = [bm.verts.new((p[0], y, p[1])) for p in clean]
    f = bm.faces.new(vs)
    bm.normal_update()
    want = 1 if flip else -1
    if f.normal.y * want < 0:
        f.normal_flip()
    bmesh.ops.triangulate(bm, faces=[f], quad_method="BEAUTY", ngon_method="BEAUTY")
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    return link(bpy.data.objects.new(name, me), grp)


def reveal(name, y0, y1, cx, cz, r, mat, grp):
    A = arc(cx, cz, r)
    v = []
    f = []
    for i, a in enumerate(A):
        v += [(a[0], y0, a[1]), (a[0], y1, a[1])]
        if i:
            f.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
    o = mesh(name, v, f, [mat], grp, smooth=True)
    # make normals point to the axis
    c = Vector((cx, 0, cz))
    p = o.data.polygons[len(o.data.polygons) // 2]
    if (Vector((p.center.x, 0, p.center.z)) - c).dot(p.normal) > 0:
        o.data.flip_normals()
    return o


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _m.clear()
    sc = bpy.context.scene
    s = bpy.data.lights.new("sun", "SUN")
    s.energy = 6.4
    s.angle = math.radians(0.8)
    s.color = (1, 0.87, 0.72)
    so = bpy.data.objects.new("sun", s)
    sc.collection.objects.link(so)
    so.rotation_euler = SUN.to_track_quat("-Z", "Y").to_euler()
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes["Background"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sp = nt.nodes.new("ShaderNodeSeparateXYZ")
    r = nt.nodes.new("ShaderNodeValToRGB")
    E = r.color_ramp.elements
    E[0].color = lin("#D9E8EA")
    E[0].position = 0
    E[1].color = lin("#5F97B8")
    E[1].position = 0.75
    e = E.new(0.18)
    e.color = lin("#B4D2DB")
    nt.links.new(tc.outputs["Generated"], sp.inputs[0])
    nt.links.new(sp.outputs["Z"], r.inputs["Fac"])
    nt.links.new(r.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 1.05
    return sc


def shell():
    """walls, floors and roofs"""
    for i, w in enumerate(WALLS):
        gf = "F0" if i == 0 else f"R{i}"
        gb = f"R{i+1}"
        x0, x1 = {0: (-10, 10), 1: (-10, 10), 2: (-9.4, 6.5), 3: (-9, 9), 4: (-12.4, 11)}[i]
        portal_face(f"W{i}f", w["y"], x0, x1, H, 0, w["cz"], w["r"], plaster(w["front"]), gf)
        bx0, bx1 = {0: (-10, 10), 1: (-9.4, 6.5), 2: (-9, 9), 3: (-12.4, 11), 4: (-16, 16)}[i]
        portal_face(f"W{i}b", w["y"] + T, bx0, bx1, H, 0, w["cz"], w["r"], plaster(w["back"]), gb, flip=True)
        reveal(f"W{i}r", w["y"], w["y"] + T, 0, w["cz"], w["r"], plaster(w["front"]), gf)
        box(
            f"W{i}cap",
            min(x0, bx0),
            max(x1, bx1),
            w["y"],
            w["y"] + T,
            H - 0.001,
            H,
            plaster(w["front"]),
            gf,
            skip="bfklr",
        )
    box("Wwing0", -17, -10, 0, T, 0, H, plaster("teal"), "F0", skip="btkr")
    box("Wwing1", 10, 17, 0, T, 0, H, plaster("teal"), "F0", skip="btkl")
    box("Wwing2", -22, -9.4, WALLS[2]["y"], WALLS[2]["y"] + T, 0, H, plaster("ochre"), "R2", skip="bkr")
    box("Wwing4", -24, -12.4, WALLS[4]["y"], WALLS[4]["y"] + T, 0, H, plaster("pale"), "R4", skip="bkr")
    box("W0side", -17.0, -16.99, 0, T, 0, H, plaster("teal"), "F0", skip="btfkr")
    box("W0side2", 16.99, 17.0, 0, T, 0, H, plaster("teal"), "F0", skip="btfkl")
    fl = dict(rough=0.62, bump=0.10)
    # room 1, rust
    y0, y1 = T, WALLS[1]["y"]
    box("R1l", -10.5, -10, y0, y1, 0, H, plaster("rust"), "R1", skip="bfkl")
    box("R1r", 10, 10.5, y0, y1, 0, H, plaster("rust"), "R1", skip="bfkr")
    box("R1f", -10, 10, 0, y1 + T, -0.2, 0, plaster("rust", dark=0.82, **fl), "R1", skip="bfklr")
    # room 2, ochre: open to the sea on the left
    y0, y1 = WALLS[1]["y"] + T, WALLS[2]["y"]
    box("R2r", 6.5, 7.3, y0, 31.5, 0, H, plaster("ochre"), "R2", skip="bfkr")
    box("R2s", 6.5, 7.3, 31.5, y1 + T, 0, 15, plaster("ochre"), "R2", skip="bkr")
    box("R2f", -9, 6.5, y0, y1 + T, -0.2, 0, plaster("ochre", dark=0.86, **fl), "R2", skip="bfkr")
    box("R2p", -9.4, -9, y0, y1, -0.2, 0.95, plaster("ochre"), "R2", skip="bfkl")
    # room 3, plum, roofed
    y0, y1 = WALLS[2]["y"] + T, WALLS[3]["y"]
    box("R3l", -9.5, -9, y0, y1, 0, H, plaster("plum"), "R3", skip="bfkl")
    box("R3r", 9, 9.5, y0, y1, 0, H, plaster("plum"), "R3", skip="bfkr")
    box(
        "R3f",
        -9,
        9,
        y0,
        y1 + T,
        -0.2,
        0,
        plaster("plum", dark=0.8, rough=0.35, bump=0.05),
        "R3",
        skip="bfklr",
    )
    box("R3t", -9.5, 9.5, y0 - 0.02, y1 + 0.02, H - 0.02, H + 0.28, plaster("plum"), "R3", skip="fklr")
    # room 4, pale, low wall to the sea on the left
    y0, y1 = WALLS[3]["y"] + T, WALLS[4]["y"]
    box("R4r", 11, 11.5, y0, y1, 0, H, plaster("pale"), "R4", skip="bfkr")
    box("R4f", -12, 11, y0, y1 + T, -0.2, 0, plaster("pale", dark=0.9, **fl), "R4", skip="bfkr")
    box("R4p", -12.4, -12, y0, y1, -0.2, 0.95, plaster("pale"), "R4", skip="bfkl")
    # terrace
    y0 = WALLS[4]["y"] + T
    box("R5f", -16, 16, y0, y0 + 13, -0.2, 0, plaster("pale", dark=0.9, **fl), "R5", skip="bflr")
    box("R5p", -16, 16, y0 + 12.6, y0 + 13, 0, 0.8, plaster("pale"), "R5", skip="blr")
    # forecourt
    box("F0f", -17, 17, -1.3, 0, -0.2, 0, plaster("teal", dark=0.8, **fl), "F0", skip="bk")


def camera(sc, pos, yaw=0, pitch=0, vfov=33.4, shift=0, aspect=16 / 9):
    c = bpy.data.cameras.new("c")
    o = bpy.data.objects.new("c", c)
    sc.collection.objects.link(o)
    sc.camera = o
    o.location = pos
    o.rotation_euler = (math.pi / 2 + math.radians(pitch), 0, -math.radians(yaw))
    c.sensor_fit = "VERTICAL"
    c.sensor_height = 24
    c.lens = 12 / math.tan(math.radians(vfov / 2))
    c.shift_y = shift
    c.clip_end = 2000
    c.clip_start = 0.05
    return o


def setup_render(sc, w, h, spp, out):
    sc.render.engine = "CYCLES"
    cy = sc.cycles
    cy.samples = spp
    cy.use_denoising = True
    cy.max_bounces = 8
    cy.diffuse_bounces = 6
    cy.glossy_bounces = 3
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.03
    sc.render.resolution_x = w
    sc.render.resolution_y = h
    sc.render.threads_mode = "FIXED"
    sc.render.threads = 4
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = 0.42
    sc.render.filepath = out
    sc.render.image_settings.file_format = "PNG"


def water_and_sea(sc, preview=True):
    if not preview:
        return
    m = bpy.data.materials.new("water")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin("#0A2E33")
    b.inputs["Roughness"].default_value = 0.04
    b.inputs["IOR"].default_value = 1.33
    mesh(
        "water",
        [(-60, -60, -0.03), (60, -60, -0.03), (60, -1.3, -0.03), (-60, -1.3, -0.03)],
        [(0, 1, 2, 3)],
        [m],
        "X",
    )
    m2 = bpy.data.materials.new("sea")
    m2.use_nodes = True
    b = m2.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin("#0B3C4A")
    b.inputs["Roughness"].default_value = 0.25
    mesh(
        "sea",
        [(-3000, -60, -3), (3000, -60, -3), (3000, 4000, -3), (-3000, 4000, -3)],
        [(0, 1, 2, 3)],
        [m2],
        "X",
    )
