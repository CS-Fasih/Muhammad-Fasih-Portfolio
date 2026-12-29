"""Bakes the light of the scene into one picture per group of objects.

    python bake.py <groups> <picture size> <samples> [portrait]

Groups: F0 front wall, LW the name, LP the name on two lines (portrait),
R1..R5 rooms, BR bridge, PH phones, AS Astra, CT city. Writes build/<group>.png
and build/<group>.npz (geometry), which pack.py turns into files for the site.
"""

import sys
import time
import os
import ctypes

import glob
import math
import site

import bpy  # first, because it provides bmesh and mathutils
import bmesh
import numpy as np

import exhibits
from building import camera, reset, setup_render, shell, water_and_sea

grps = sys.argv[1].split(",")
SIZE = int(sys.argv[2])
SPP = int(sys.argv[3])
WIDE = "portrait" not in sys.argv
TAG = "" if WIDE else "_p"
os.makedirs("build", exist_ok=True)
sc = reset()
shell()
water_and_sea(sc)
exhibits.build(sc, preview=True, wide=WIDE)
DENS = dict(
    Wwing0=0.3,
    Wwing1=0.3,
    Wwing2=0.4,
    Wwing4=0.3,
    W0side=0.2,
    W0side2=0.2,
    W0b=0.45,
    W1b=0.45,
    W2b=0.5,
    W3b=0.45,
    W4b=0.25,
    W0cap=0.2,
    W1cap=0.2,
    W2cap=0.2,
    W3cap=0.2,
    W4cap=0.2,
    R1f=0.75,
    R2f=0.55,
    R3f=0.8,
    R4f=0.6,
    R5f=0.4,
    R1l=0.7,
    R1r=0.7,
    R2r=0.5,
    R2s=0.62,
    R3l=0.6,
    R3r=0.6,
    R3t=0.25,
    R4r=0.6,
    W0r=1.0,
    F0f=1.1,
    deckT=0.4,
    head=1.1,
)


def join(g):
    obs = [o for o in list(sc.collection.objects) if o.get("grp") == g]
    out = []
    for o in obs:
        if o.type != "MESH":
            o = exhibits.to_mesh(o)
        out.append(o)
    for o in out:
        base = o.name.split(".")[0].replace("_m", "")
        a = o.data.attributes.get("dens") or o.data.attributes.new("dens", "FLOAT", "FACE")
        a.data.foreach_set("value", [DENS.get(base, 1.0)] * len(o.data.polygons))
    bpy.ops.object.select_all(action="DESELECT")
    for o in out:
        o.select_set(True)
    bpy.context.view_layer.objects.active = out[0]
    if len(out) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = g
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def unwrap(o, margin):
    me = o.data
    uv = me.uv_layers.get("bake") or me.uv_layers.new(name="bake")
    me.uv_layers.active = uv
    uv.active_render = True
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(
        angle_limit=math.radians(50),
        island_margin=0,
        area_weight=0,
        correct_aspect=True,
        scale_to_bounds=False,
    )
    bpy.ops.object.mode_set(mode="OBJECT")
    # density per face group, then pack
    d = np.empty(len(me.polygons), np.float32)
    me.attributes["dens"].data.foreach_get("value", d)
    uv = me.uv_layers["bake"]
    n = len(me.loops)
    q = np.empty(n * 2, np.float32)
    uv.data.foreach_get("uv", q)
    q = q.reshape(-1, 2)
    ls = np.empty(len(me.polygons), np.int32)
    lt = np.empty(len(me.polygons), np.int32)
    me.polygons.foreach_get("loop_start", ls)
    me.polygons.foreach_get("loop_total", lt)
    f = np.repeat(d, lt)
    q *= f[:, None]
    uv.data.foreach_set("uv", q.ravel())
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(
        rotate=True,
        rotate_method="AXIS_ALIGNED",
        scale=True,
        margin_method="FRACTION",
        margin=margin,
        shape_method="AABB",
    )
    bpy.ops.object.mode_set(mode="OBJECT")


def oidn(a):
    """denoise a float RGB image with Open Image Denoise shipped inside bpy"""
    lib = LIB
    H, W, _ = a.shape
    src = np.ascontiguousarray(a.astype(np.float32))
    dst = np.zeros_like(src)
    lib.oidnNewDevice.restype = ctypes.c_void_p
    lib.oidnNewFilter.restype = ctypes.c_void_p
    dev = lib.oidnNewDevice(1)
    lib.oidnCommitDevice(ctypes.c_void_p(dev))
    f = lib.oidnNewFilter(ctypes.c_void_p(dev), b"RT")
    S = lib.oidnSetSharedFilterImage
    S.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_void_p, ctypes.c_int] + [ctypes.c_size_t] * 5
    S(f, b"color", src.ctypes.data, 3, W, H, 0, 0, 0)
    S(f, b"output", dst.ctypes.data, 3, W, H, 0, 0, 0)
    lib.oidnSetFilterBool.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_bool]
    lib.oidnSetFilterBool(f, b"hdr", True)
    lib.oidnCommitFilter(ctypes.c_void_p(f))
    lib.oidnExecuteFilter(ctypes.c_void_p(f))
    return dst


def denoiser():
    """the library that ships with Blender's Python module, if it can be loaded"""
    for folder in site.getsitepackages():
        for path in glob.glob(folder + "/bpy/**/libOpenImageDenoise.so*", recursive=True):
            try:
                return ctypes.CDLL(path)
            except OSError:
                continue
    print("No denoiser found, the pictures will be grainy.")
    return None


LIB = denoiser()
KEEP = ("F0", "R1", "R2", "R4")  # leave a little grain, it reads as plaster
setup_render(sc, 64, 64, SPP, "build/unused.png")
sc.cycles.use_denoising = False
sc.cycles.use_adaptive_sampling = False
camera(sc, (0, -17, 1.7))


def export(o, g):
    me = o.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    n = len(me.loops)
    vi = np.empty(n, np.int32)
    me.loops.foreach_get("vertex_index", vi)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)[vi]
    uv = np.empty(n * 2, np.float32)
    me.uv_layers["bake" if "bake" in me.uv_layers else 0].data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    cls = np.zeros(n, np.float32)
    if "cls" in me.attributes:
        c = np.empty(len(me.polygons), np.int32)
        me.attributes["cls"].data.foreach_get("value", c)
        cls = np.repeat(c, 3).astype(np.float32)
    P = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)
    key = np.concatenate([np.round(P, 4), np.round(uv, 5), cls[:, None]], 1)
    u, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    idx = inv.reshape(-1).astype(np.uint32)
    np.savez(
        f"build/{g}{TAG}.npz",
        pos=P[ix].astype(np.float32),
        uv=uv[ix].astype(np.float32),
        cls=cls[ix],
        idx=idx,
    )
    print("  geo", g, len(ix), "v", len(idx) // 3, "t")


for g in grps:
    t = time.time()
    o = join(g)
    print("   join %.1f" % (time.time() - t), flush=True)
    unwrap(o, (9.0 if SIZE > 1500 else 5.0) / SIZE)
    print("   unwrap %.1f" % (time.time() - t), flush=True)
    W = H_ = SIZE
    img = bpy.data.images.new("b_" + g, W, H_, alpha=False, float_buffer=True)
    img.colorspace_settings.name = "Linear Rec.709"
    for s in o.material_slots:
        nt = s.material.node_tree
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = img
        uvn = nt.nodes.new("ShaderNodeUVMap")
        uvn.uv_map = o.data.uv_layers.active.name
        nt.links.new(uvn.outputs[0], n.inputs[0])
        for q in nt.nodes:
            q.select = False
        n.select = True
        nt.nodes.active = n
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(
        type="COMBINED",
        pass_filter={"DIRECT", "INDIRECT", "DIFFUSE", "EMIT"},
        margin=max(3, SIZE // 128),
        margin_type="EXTEND",
        use_clear=True,
    )
    print("   bake %.1f" % (time.time() - t), flush=True)
    a = np.empty(W * H_ * 4, np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(H_, W, 4)
    np.save(f"build/{g}{TAG}_raw.npy", a[..., :3].astype(np.float16))
    raw = a[..., :3].copy()
    rgb = oidn(raw) if LIB else raw
    rgb = rgb * 0.8 + raw * 0.2 if g in KEEP else rgb
    a[..., :3] = rgb
    a[..., 3] = 1
    img.pixels.foreach_set(a.ravel())
    img.update()
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.color_depth = "16"
    img.save_render(f"build/{g}{TAG}.png", scene=sc)
    export(o, g)
    print("BAKED %s %.0fs" % (g, time.time() - t), flush=True)
    # keep the original look for the next group: remove image nodes
