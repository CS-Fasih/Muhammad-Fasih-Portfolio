"""Turns text into 3D letters from a font file, with kerning."""

import os

import bpy
import uharfbuzz as hb
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from fontTools.ttLib.removeOverlaps import removeOverlaps
from fontTools.varLib.instancer import instantiateVariableFont


def instance(src, dst, **axes):
    if not os.path.exists(dst):
        f = TTFont(src)
        f = instantiateVariableFont(f, axes)
        f.flavor = None
        removeOverlaps(f)  # overlapping outlines would leave notches in the mesh
        f.save(dst)
    return dst


class CurvePen(BasePen):
    def __init__(s, gs):
        super().__init__(gs)
        s.c = []

    def _moveTo(s, p):
        s.c.append([("m", p)])

    def _lineTo(s, p):
        s.c[-1].append(("l", p))

    def _curveToOne(s, a, b, p):
        s.c[-1].append(("c", a, b, p))

    def _closePath(s):
        pass


def text_curve(
    name,
    text,
    font,
    size,
    extrude=0.05,
    bevel=0.008,
    tracking=0,
    align="CENTER",
    direction=None,
    script=None,
    lang=None,
    features=None,
    res=5,
):
    data = open(font, "rb").read()
    face = hb.Face(data)
    f = hb.Font(face)
    upem = face.upem
    buf = hb.Buffer()
    buf.add_str(text)
    if direction:
        buf.direction = direction
        buf.script = script
        buf.language = lang
    else:
        buf.guess_segment_properties()
    hb.shape(f, buf, features or {"kern": True})
    tt = TTFont(font)
    gs = tt.getGlyphSet()
    order = tt.getGlyphOrder()
    s = size / upem
    x = 0
    y = 0
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "FRONT"
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.bevel_resolution = 1
    cu.resolution_u = res
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        pen = CurvePen(gs)
        gs[order[info.codepoint]].draw(pen)
        ox = (x + pos.x_offset) * s
        oy = (y + pos.y_offset) * s
        for ct in pen.c:
            pts = []  # list of (co, hl, hr)
            P = lambda p: (p[0] * s + ox, p[1] * s + oy)
            for op in ct:
                if op[0] == "m":
                    pts = [[P(op[1]), None, None]]
                elif op[0] == "l":
                    a = pts[-1][0]
                    b = P(op[1])
                    pts[-1][2] = (a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3)
                    pts.append([b, (b[0] - (b[0] - a[0]) / 3, b[1] - (b[1] - a[1]) / 3), None])
                else:
                    pts[-1][2] = P(op[1])
                    pts.append([P(op[3]), P(op[2]), None])
            if len(pts) < 3:
                continue
            a, b = pts[0], pts[-1]
            if abs(a[0][0] - b[0][0]) < 1e-5 and abs(a[0][1] - b[0][1]) < 1e-5:
                a[1] = b[1]
                pts.pop()
            else:
                b[2] = (b[0][0] + (a[0][0] - b[0][0]) / 3, b[0][1] + (a[0][1] - b[0][1]) / 3)
                a[1] = (a[0][0] - (a[0][0] - b[0][0]) / 3, a[0][1] - (a[0][1] - b[0][1]) / 3)
            sp = cu.splines.new("BEZIER")
            sp.bezier_points.add(len(pts) - 1)
            sp.use_cyclic_u = True
            for bp, (co, hl, hr) in zip(sp.bezier_points, pts):
                bp.handle_left_type = bp.handle_right_type = "FREE"
                bp.co = (*co, 0)
                bp.handle_left = (*(hl or co), 0)
                bp.handle_right = (*(hr or co), 0)
        x += pos.x_advance + tracking * upem
        y += pos.y_advance
    w = (x - tracking * upem) * s
    if align == "CENTER":
        for sp in cu.splines:
            for bp in sp.bezier_points:
                bp.co.x -= w / 2
                bp.handle_left.x -= w / 2
                bp.handle_right.x -= w / 2
    return cu, w
