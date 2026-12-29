"""Bakes the seven Burplings monsters into light meshes with one picture each.

    BURPLINGS_ART=/path/to/burplings/art python monsters.py 1,2,3,4,5,6,7 512 28 1600

Arguments: which monsters, picture size, samples, triangles to aim for. The art
scripts are in the private Burplings repository and are not copied here.
"""

import sys
import os
import time
import math

sys.path.insert(0, os.environ["BURPLINGS_ART"])
import numpy as np
import bpy
import bmesh
import lib
import monsters as M

ids = [int(x) for x in sys.argv[1].split(",")]
SIZE = int(sys.argv[2])
SPP = int(sys.argv[3])
TR = int(sys.argv[4])
os.makedirs("build", exist_ok=True)
for id in ids:
    t = time.time()
    lib.reset()
    sc = bpy.context.scene
    M.build(id, "happy" if id in (2,) else "idle", True, True)
    M.lights(1.15)
    M.cam()
    obs = [o for o in sc.objects if o.type in ("MESH", "CURVE", "SURFACE", "META")]
    dg = bpy.context.evaluated_depsgraph_get()
    new = []
    for o in obs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        n = bpy.data.objects.new(o.name + "x", me)
        n.matrix_world = o.matrix_world
        sc.collection.objects.link(n)
        new.append(n)
    for o in obs:
        bpy.data.objects.remove(o)
    for o in new:  # the originals face inwards, which a renderer forgives but a bake does not
        v = np.empty(len(o.data.vertices) * 3, np.float32)
        o.data.vertices.foreach_get("co", v)
        v = v.reshape(-1, 3)
        q = np.empty(len(o.data.polygons) * 3, np.float32)
        o.data.polygons.foreach_get("normal", q)
        q = q.reshape(-1, 3)
        c = np.empty(len(o.data.polygons) * 3, np.float32)
        o.data.polygons.foreach_get("center", c)
        c = c.reshape(-1, 3)
        ar = np.empty(len(o.data.polygons), np.float32)
        o.data.polygons.foreach_get("area", ar)
        if (np.einsum("ij,ij->i", c - v.mean(0), q) * ar).sum() < 0:
            o.data.flip_normals()
    tot = sum(len(o.data.polygons) for o in new)
    for m in bpy.data.materials:  # everything in the diffuse part, so the bake catches it
        if m.use_nodes and "Principled BSDF" in m.node_tree.nodes:
            m.node_tree.nodes["Principled BSDF"].inputs["Subsurface Weight"].default_value = 0
    low = []
    for o in new:
        c = bpy.data.objects.new(o.name + "L", o.data.copy())
        c.matrix_world = o.matrix_world
        sc.collection.objects.link(c)
        low.append(c)
        n = len(c.data.polygons)
        if n > 300:
            want = max(110, int(TR * (n / tot) ** 0.8 * 1.2))
            if want < n:
                d = c.modifiers.new("d", "DECIMATE")
                d.ratio = want / n
    dg = bpy.context.evaluated_depsgraph_get()
    for o in low:
        if o.modifiers:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
            o.modifiers.clear()
            o.data = me
    plain = bpy.data.materials.new("low")
    plain.use_nodes = True
    for o in low:
        o.data.materials.clear()
        o.data.materials.append(plain)
    bpy.ops.object.select_all(action="DESELECT")
    for o in low:
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = o.data
    uv = me.uv_layers.new(name="bake")
    me.uv_layers.active = uv
    uv.active_render = True
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(
        angle_limit=math.radians(66), island_margin=2.5 / SIZE, correct_aspect=True, scale_to_bounds=False
    )
    bpy.ops.object.mode_set(mode="OBJECT")
    img = bpy.data.images.new("b", SIZE, SIZE, alpha=False, float_buffer=True)
    img.colorspace_settings.name = "Linear Rec.709"
    nt = plain.node_tree
    n = nt.nodes.new("ShaderNodeTexImage")
    n.image = img
    n.select = True
    nt.nodes.active = n
    sc.render.engine = "CYCLES"
    sc.cycles.samples = SPP
    sc.cycles.use_denoising = False
    sc.render.threads_mode = "FIXED"
    sc.render.threads = 4
    sc.render.bake.view_from = "ACTIVE_CAMERA"
    o.visible_diffuse = o.visible_glossy = o.visible_shadow = False
    bpy.ops.object.select_all(action="DESELECT")
    for q in new:
        q.select_set(True)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(
        type="COMBINED",
        pass_filter={"DIRECT", "INDIRECT", "DIFFUSE", "GLOSSY", "EMIT"},
        margin=4,
        margin_type="EXTEND",
        use_clear=True,
        use_selected_to_active=True,
        cage_extrusion=0.05,
        max_ray_distance=0.14,
    )
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    img.save_render(f"build/MO_{id}.png", scene=sc)
    n = len(me.loops)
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
    co = co.reshape(-1, 3)
    u = np.empty(n * 2, np.float32)
    me.uv_layers["bake"].data.foreach_get("uv", u)
    u = u.reshape(-1, 2)
    co = co[vi]
    P = np.stack([co[:, 0], co[:, 2] - co[:, 2].min(), -co[:, 1]], 1)
    k = np.concatenate([np.round(P, 3), np.round(u, 4)], 1)
    q, ix, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
    np.savez(
        f"build/MO_{id}.npz",
        pos=P[ix].astype(np.float32),
        uv=u[ix].astype(np.float32),
        cls=np.zeros(len(ix), np.float32),
        idx=inv.reshape(-1).astype(np.uint32),
    )
    print(
        "MONSTER",
        id,
        "tris",
        n // 3,
        "verts",
        len(ix),
        "src",
        tot,
        "%.0fs" % (time.time() - t),
        P.max(0),
        flush=True,
    )
