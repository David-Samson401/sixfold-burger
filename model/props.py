"""Builds the coffee cup and the takeaway box and exports public/models/props.glb.
Run: blender -b --factory-startup --python-exit-code 1 --python model/props.py
The wordmark on the sleeve and the lid is drawn by the website (src/props.js), so it uses the site's own font."""
import math, os, random
import bpy, bmesh
import numpy as np
from mathutils import Vector, noise
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); TAU = 2 * math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(3); rng = np.random.default_rng(3)

def lin(h): return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))
def mat(name, color, rough, image=None, normal=None, strength=1.):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = rough; b.inputs["Base Color"].default_value = (*lin(color), 1)
    if image: n = t.nodes.new("ShaderNodeTexImage"); n.image = image; t.links.new(n.outputs[0], b.inputs["Base Color"])
    if normal:
        n = t.nodes.new("ShaderNodeTexImage"); n.image = normal; k = t.nodes.new("ShaderNodeNormalMap"); k.inputs["Strength"].default_value = strength; t.links.new(n.outputs[0], k.inputs["Color"]); t.links.new(k.outputs[0], b.inputs["Normal"])
    m.use_backface_culling = False; return m
def mesh(name, v, f, m, uv=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, q)) for q in v], [], f); me.update(); me.materials.append(m)
    if smooth: me.shade_smooth()
    if uv is not None:
        l = me.uv_layers.new(name="UV"); idx = np.empty(len(me.loops), "i"); me.loops.foreach_get("vertex_index", idx); l.data.foreach_set("uv", np.array(uv, "f")[idx].ravel())
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def lathe(name, prof, m, seg=96, wob=None):
    v, f, uv = [], [], []; n = len(prof)
    for i, (r, z) in enumerate(prof):
        for s in range(seg + 1): a = TAU * s / seg; k = wob(a, z) if wob else 1; v.append((r * k * math.cos(a), r * k * math.sin(a), z)); uv.append((s / seg, i / (n - 1)))
    for i in range(n - 1):
        for s in range(seg): b = i * (seg + 1) + s; f.append((b, b + 1, b + seg + 2, b + seg + 1))
    return mesh(name, v, f, m, uv)
def image(name, rgb, data=False):
    S = rgb.shape[0]; im = bpy.data.images.new(name, S, S, is_data=data); a = np.ones((S, S, 4), "f"); a[..., :3] = np.clip(rgb, 0, 1); im.pixels.foreach_set(a.ravel()); im.pack(); return im
def tile(S, scale, o=4):
    """fractal noise that repeats without a seam"""
    out = np.zeros((S, S)); amp = 1.; tot = 0
    for k in range(o):
        n = int(scale * 2 ** k); a = rng.random((n, n)); p = np.linspace(0, n, S, endpoint=False); i = p.astype(int); f = p - i; f = f * f * (3 - 2 * f); j = (i + 1) % n
        out += amp * ((a[i][:, i] * (1 - f)[None] + a[i][:, j] * f[None]) * (1 - f)[:, None] + (a[j][:, i] * (1 - f)[None] + a[j][:, j] * f[None]) * f[:, None]); tot += amp; amp *= .55
    return out / tot
def normal_of(h, k):
    gx = np.roll(h, -1, 1) - np.roll(h, 1, 1); gy = np.roll(h, -1, 0) - np.roll(h, 1, 0); nx, ny = -gx * k, -gy * k; l = np.sqrt(nx ** 2 + ny ** 2 + 1); return np.dstack([nx / l, ny / l, 1 / l]) * .5 + .5
C = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); lay = lambda base, col, m: base + (C(col) - base) * np.clip(m, 0, 1)[..., None]

# ---------- textures ----------
S = 512; paper = image("Paper_n", normal_of(tile(S, 24, 5) + .3 * tile(S, 90, 2), 3.2), True); kraft = np.zeros((S, S, 3)) + C("#B58A5C"); kraft = lay(kraft, "#8E6538", st(.45, .8, tile(S, 20, 5)) * .55); kraft = lay(kraft, "#D6B085", st(.62, .8, tile(S, 70, 3)) * .5); kraft_c = image("Kraft_c", kraft)
# creased greaseproof paper: folded facets, not waves
yy, xx = np.mgrid[0:S, 0:S] / S; h = np.zeros((S, S))
for _ in range(70):
    a = rng.uniform(0, TAU); d = (xx - rng.random()) * math.cos(a) + (yy - rng.random()) * math.sin(a); h += np.abs(d + .02 * tile(S, 5, 2)) * rng.uniform(-1, 1)
crease = image("Crease_n", normal_of(h, 34), True)
# iced coffee with milk still swirling through it
v_ = yy; sw = tile(S, 4, 5); warp = np.clip(v_ + (sw - .5) * .75, 0, 1); cof = np.zeros((S, S, 3)) + C("#4A2612"); cof = lay(cof, "#8A5731", st(.25, .75, warp)); cof = lay(cof, "#C39468", st(.62, .98, warp)); cof = lay(cof, "#2B1409", (1 - st(.02, .34, warp)) * .85)
streak = np.abs(tile(S, 6, 5) - .5) * 2; cof = lay(cof, "#D9B48C", (1 - st(.0, .1, streak)) * st(.2, .9, warp) * .45); coffee_c = image("Coffee_c", cof)

BLACK = mat("Card", "#1E1815", .5, normal=paper, strength=.16); RED = mat("CardRed", "#8E1A10", .6, normal=paper, strength=.16); WRAP = mat("Wrap", "#E4D3B8", .6, normal=crease); KRAFT = mat("Kraft", "#B58A5C", .85, kraft_c, paper, .8)

# ---------- cup (standing on z = 0) ----------
R = lambda z: .5 + .215 * (z / 1.45)
cup = [(0, .05), (.4, .05), (.45, .0), (.49, 0), (R(.06), .05)] + [(R(z) + (.006 if i % 2 else 0), z) for i, z in enumerate(np.linspace(.1, .34, 9))] + [(R(z), z) for z in np.linspace(.4, 1.4, 12)] + [(.735, 1.43), (.76, 1.45), (.755, 1.475), (.73, 1.475)]
lathe("Cup", cup, mat("Clear", "#ffffff", .06))
dome = [(.735, 1.44), (.775, 1.45), (.785, 1.49), (.765, 1.52), (.735, 1.535)] + [(.725 * math.cos(t) ** .86, 1.54 + .52 * math.sin(t)) for t in np.linspace(.04, 1.28, 18)] + [(.2, 2.05), (.17, 2.03)]
lathe("Dome", dome, bpy.data.materials["Clear"])
liquid = [(0, .07), (.44, .07), (R(.1) - .022, .1)] + [(R(z) - .02, z) for z in np.linspace(.16, 1.36, 14)] + [(.68, 1.385), (.4, 1.39), (0, 1.39)]
lo = lathe("Coffee", liquid, mat("Coffee", "#8A5731", .3, coffee_c)); l = lo.data.uv_layers[0].data
for lp in lo.data.loops: l[lp.index].uv.y = max(.02, min(.97, lo.data.vertices[lp.vertex_index].co.z / 1.42)); l[lp.index].uv.x *= 2
lathe("Sleeve", [(R(z) + .022 + (.012 if z in (.44, 1.1) else 0), z) for z in (.44, .455, .6, .8, 1.0, 1.085, 1.1)], KRAFT)
# whipped cream, piped round and round into a peak
cv, cf = [], []; P, Q, turns = 330, 40, 3.25
def path(t): a = t * turns * TAU; rr = .47 * (1 - t) ** .72; return Vector((rr * math.cos(a), rr * math.sin(a), 1.42 + .5 * t ** .92))
for i in range(P + 1):
    t = i / P; c = path(t); d = (path(min(1, t + .004)) - path(max(0, t - .004))).normalized(); side = d.cross(Vector((0, 0, 1))).normalized() if abs(d.z) < .98 else Vector((1, 0, 0)); up = side.cross(d); rad = (.205 * (1 - t) ** .5 + .02) * min(1, t * 14 + .15) * (1 + .05 * math.sin(t * 60))
    for q in range(Q):
        a = TAU * q / Q; k = 1 + .17 * math.cos(7 * a + t * 24); p = c + (side * math.cos(a) + up * math.sin(a)) * rad * k; p += p.normalized() * .01 * noise.noise(p * 9); cv.append(p)
for i in range(P):
    for q in range(Q): r_ = (q + 1) % Q; cf.append((i * Q + q, i * Q + r_, (i + 1) * Q + r_, (i + 1) * Q + q))
cf.append(tuple(P * Q + q for q in range(Q))); cream = mesh("Cream", cv, cf, mat("Cream", "#F6EBD9", .5))
bm = bmesh.new(); bm.from_mesh(cream.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(cream.data); bm.free()
# caramel run over the cream, and cocoa dust: short ribbons that sit on its surface
tree = __import__("mathutils").bvhtree.BVHTree.FromPolygons(cv, cf); sv, sf = [], []
def drop(x, y): hit = tree.ray_cast(Vector((x, y, 3)), Vector((0, 0, -1))); return hit[0], hit[1]
for k in range(5):
    a0 = k * TAU / 5 + .3; pts = []
    for j in range(40):
        u = j / 39; rr = .02 + .47 * u; hp, hn = drop(rr * math.cos(a0 + .5 * math.sin(u * 5 + k)), rr * math.sin(a0 + .5 * math.sin(u * 5 + k)))
        if hp and hp.z > 1.5 and (not pts or (hp - pts[-1]).length < .16): pts.append(hp)
    for j, c in enumerate(pts):
        d = (pts[min(j + 1, len(pts) - 1)] - pts[max(0, j - 1)]).normalized(); s_ = d.cross(Vector((0, 0, 1))).normalized(); u_ = s_.cross(d); w = .03 * (1 - .55 * j / len(pts)) * (.2 if j in (0, len(pts) - 1) else 1)
        sv += [c + (s_ * math.cos(a) + u_ * math.sin(a) * .7) * w for a in (TAU * q / 8 for q in range(8))]
        if j: b = len(sv) - 16; sf += [(b + q, b + (q + 1) % 8, b + 8 + (q + 1) % 8, b + 8 + q) for q in range(8)]
mesh("Caramel", sv, sf, mat("Caramel", "#6E2E07", .14))

# ---------- box: 4.7 wide, 2.95 deep; the base stands on z = 0 ----------
W, D, HB, HL, T = 2.35, 1.475, .95, 1.3, .035
def rounded(w, d, r, n=6): return [(sx * (w - r) + r * math.cos(a0 + math.pi / 2 * i / n), sy * (d - r) + r * math.sin(a0 + math.pi / 2 * i / n)) for sx, sy, a0 in ((1, 1, 0), (-1, 1, math.pi / 2), (-1, -1, math.pi), (1, -1, 1.5 * math.pi)) for i in range(n + 1)]
def tray(name, w, d, h, outer, inner, flare=0., z0=0., sign=1):
    """an open tray with card thickness: outer faces, folded rim, inner faces"""
    rings = [(0, 0, 0), (0, .02, 0), (flare * .5, h * .5, 0), (flare, h - .008, 0), (flare - .006, h, 0), (flare - T + .006, h, 1), (flare - T, h - .008, 1), (-T, T + .02, 1), (-T - .02, T, 1)]; v, f, uv, ids = [], [], [], []; n = len(rounded(1, 1, .1)); per = [0.]
    base = rounded(w, d, .07)
    for i in range(n): a, b = base[i], base[(i + 1) % n]; per.append(per[-1] + math.hypot(a[0] - b[0], a[1] - b[1]))
    for off, z, m in rings:
        ring = rounded(w + off, d + off, .07 + min(0, off) * .5)
        for i in range(n + 1): x, y = ring[i % n]; v.append((x, y, z0 + sign * z)); uv.append((per[i] / 1.5, z / 1.5))
    for k in range(len(rings) - 1):
        for i in range(n): b = k * (n + 1) + i; q = (b, b + 1, b + n + 2, b + n + 1); f.append(q if sign > 0 else q[::-1]); ids.append(1 if k >= 5 else 0)
    for k, z, up in ((0, 0, False), (len(rings) - 1, T, True)):
        b = len(v); off = rings[k][0]; ring = rounded(w + off, d + off, .07 + min(0, off) * .5); v += [(x, y, z0 + sign * z) for x, y in ring]; uv += [((x + w) / (2 * w), (y + d) / (2 * d)) if k == 0 else (x / 1.5, y / 1.5) for x, y in ring]
        q = tuple(range(b, b + n)); f.append(q if up == (sign > 0) else q[::-1]); ids.append(2 if k == 0 else 1)
    o = mesh(name, v, f, outer, uv, False); o.data.materials.append(inner); o.data.materials.append(outer)
    for p, i in zip(o.data.polygons, ids): p.material_index = min(i, 1) if name == "BoxBase" else i
    return o
tray("BoxBase", W, D, HB, BLACK, RED)
# the lid's hinge is its origin: back edge, at the height of the rim
lid = tray("BoxLid", W + .012, D + .012, HL, BLACK, RED, sign=-1, z0=HL); lid.data.materials[2] = mat("LidTop", "#1E1815", .5, normal=paper, strength=.16)
for vx in lid.data.vertices: vx.co.y -= D
lid.location = (0, D, HB)
# raised shelf with a round hole that holds the cup
HX, HR, SH = 1.45, .6, .6; x0, x1, yd = .5, W - T, D - T; seg = 64; v, f, uv = [], [], []; hole = [(HX + HR * math.cos(TAU * i / seg), HR * math.sin(TAU * i / seg)) for i in range(seg)]
def edge(a):
    c, s = math.cos(a), math.sin(a); k = min([(x1 - HX) / c if c > 1e-6 else 9, (x0 - HX) / c if c < -1e-6 else 9, yd / abs(s) if abs(s) > 1e-6 else 9]); return (HX + c * k, s * k)
angs = sorted([TAU * i / seg for i in range(seg)] + [math.atan2(y, x - HX) % TAU for x in (x0, x1) for y in (-yd, yd)]); n = len(angs)
for a in angs: e = edge(a); h_ = (HX + HR * math.cos(a), HR * math.sin(a)); v += [(*e, SH), (*h_, SH), (*h_, SH - .03)]; uv += [(e[0] / 1.5, e[1] / 1.5), (h_[0] / 1.5, h_[1] / 1.5), (h_[0] / 1.5, h_[1] / 1.5)]
for i in range(n): j = (i + 1) % n; f += [(3 * i, 3 * j, 3 * j + 1, 3 * i + 1), (3 * i + 1, 3 * j + 1, 3 * j + 2, 3 * i + 2)]
b = len(v); v += [(x0, -yd, 0.03), (x0, yd, .03), (x0, yd, SH), (x0, -yd, SH)]; uv += [(0, 0), (2, 0), (2, .4), (0, .4)]; f.append((b, b + 3, b + 2, b + 1)); mesh("BoxShelf", v, f, BLACK, uv, False)
# crumpled paper under the burger, riding up the walls
N = 70; v, f, uv = [], [], []
for j in range(N + 1):
    for i in range(N + 1):
        x, y = -W + T + .03 + (x0 - .03 + W - T - .03) * i / N, (-1 + 2 * j / N) * (yd - .03); e = max(0, 1 - min(i, N - i) / 7) ** 1.6 + max(0, 1 - min(j, N - j) / 7) ** 1.6; e = min(1.15, e); jag = .5 + .5 * noise.noise(Vector((x * 2.3, y * 2.3, 2)))
        z = .06 + e * (.42 + .42 * jag) + .035 * abs(noise.noise(Vector((x * 4, y * 4, 5)))) ; v.append((x, y, z)); uv.append((x / 1.6, y / 1.6))
for j in range(N):
    for i in range(N): b = j * (N + 1) + i; f.append((b, b + 1, b + N + 2, b + N + 1))
mesh("BoxPaper", v, f, WRAP, uv)
for o in bpy.data.objects: o.data.calc_loop_triangles(); print("PROP", o.name, len(o.data.loop_triangles))
out = os.path.join(ROOT, "public/models/props.glb")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True, export_animations=False, export_image_format="WEBP", export_image_quality=85, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7)
print("EXPORT", os.path.getsize(out) // 1024, "KB")
