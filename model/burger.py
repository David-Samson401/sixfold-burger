"""Builds the food with baked, photo-style surfaces and exports public/models/burger.glb.
Run: blender -b --factory-startup --python-exit-code 1 --python model/burger.py -- [--fast] [--sheet out.png]
--fast bakes small textures for a quick look; --sheet also renders a contact picture.
The pictures in public/stills come from the live 3D scene (window.__still in src/Burger.jsx)."""
import math, os, random, sys, time
import bpy
import numpy as np
from mathutils import Vector, noise

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
FAST = "--fast" in ARGS; SIZE = 512 if FAST else 1280
bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(6); T0 = time.time()
sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = 4
w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
TAU = 2 * math.pi

def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)
def n3(p, s, off=0): return noise.noise(Vector((p[0] * s + off, p[1] * s, p[2] * s)))
def fbm(p, s, o=4, off=0): return sum(n3(p, s * 2.03 ** k, off + k * 9) * .5 ** k for k in range(o))
def smooth(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def mesh(name, v, f, uv=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, q)) for q in v], [], f); me.update(); me.shade_smooth()
    if uv is not None:
        l = me.uv_layers.new(name="UV"); idx = np.empty(len(me.loops), "i"); me.loops.foreach_get("vertex_index", idx)
        l.data.foreach_set("uv", np.array(uv, "f")[idx].ravel())
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def curve(points, step):
    p = [points[0]] + points + [points[-1]]; out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = (np.array(q, float) for q in p[i - 1:i + 3]); k = max(1, int(np.linalg.norm(c - b) / step))
        for j in range(k): t = j / k; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [np.array(points[-1], float)]
def lathe(name, pts, displace, seg):
    prof = pts[1:-1]; v, f = [], []
    for r, z in prof:
        for s in range(seg): a = TAU * s / seg; v.append(displace(np.array([r * math.cos(a), r * math.sin(a), z])))
    for i in range(len(prof) - 1):
        for s in range(seg): t = (s + 1) % seg; f.append((i * seg + s, i * seg + t, (i + 1) * seg + t, (i + 1) * seg + s))
    for (r, z), ring, flip in ((pts[0], 0, True), (pts[-1], len(prof) - 1, False)):
        c = len(v); v.append(displace(np.array([0., 0., z])))
        for s in range(seg): t = (s + 1) % seg; q = (ring * seg + s, ring * seg + t, c); f.append(q[::-1] if flip else q)
    return mesh(name, v, f)

# ---------- node helpers for the surfaces that get baked ----------
class Nodes:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.b = s.t.nodes["Principled BSDF"]
        s.co = s.add("ShaderNodeTexCoord").outputs["Object"]; s.sep = s.add("ShaderNodeSeparateXYZ"); s.link(s.co, s.sep.inputs[0])
        s.z = s.sep.outputs[2]; s.r = s.math("SQRT", s.math("ADD", s.math("POWER", s.sep.outputs[0], 2), s.math("POWER", s.sep.outputs[1], 2)))
    def add(s, kind, **kw):
        n = s.t.nodes.new(kind); [setattr(n, k, v) for k, v in kw.items()]; return n
    def link(s, a, b): s.t.links.new(a, b)
    def put(s, sock, v): s.link(v, sock) if isinstance(v, bpy.types.NodeSocket) else setattr(sock, "default_value", v)
    def math(s, op, a, b=0., c=0.):
        n = s.add("ShaderNodeMath", operation=op); s.put(n.inputs[0], a); s.put(n.inputs[1], b); s.put(n.inputs[2], c); return n.outputs[0]
    def step(s, v, a, b, lo=0., hi=1.):
        n = s.add("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP"); s.put(n.inputs[0], v)
        for k, x in zip((1, 2, 3, 4), (a, b, lo, hi)): n.inputs[k].default_value = x
        return n.outputs[0]
    def noise(s, scale, detail=4., rough=.55, warp=0., stretch=None):
        n = s.add("ShaderNodeTexNoise"); co = s.co
        if stretch: mp = s.add("ShaderNodeMapping"); mp.inputs["Scale"].default_value = stretch; s.link(co, mp.inputs[0]); co = mp.outputs[0]
        s.link(co, n.inputs["Vector"]); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail; n.inputs["Roughness"].default_value = rough; n.inputs["Distortion"].default_value = warp
        return n.outputs[0]
    def cells(s, scale, feature="F1", rand=1.):
        n = s.add("ShaderNodeTexVoronoi", feature=feature); s.link(s.co, n.inputs["Vector"]); n.inputs["Scale"].default_value = scale; n.inputs["Randomness"].default_value = rand; return n.outputs["Distance"]
    def mix(s, a, b, t, mode="MIX"):
        n = s.add("ShaderNodeMix", data_type="RGBA", blend_type=mode); s.put(n.inputs[0], t); A, B = [i for i in n.inputs if i.type == "RGBA"]
        for sock, v in ((A, a), (B, b)): s.put(sock, v if isinstance(v, bpy.types.NodeSocket) else (*lin(v), 1))
        return [o for o in n.outputs if o.type == "RGBA"][0]
    def ao(s, dist, inside=False):
        n = s.add("ShaderNodeAmbientOcclusion", samples=16, only_local=True, inside=inside); n.inputs["Distance"].default_value = dist; return n.outputs["AO"]
    def finish(s, color, rough, height, depth):
        s.put(s.b.inputs["Base Color"], color); s.put(s.b.inputs["Roughness"], rough)
        b = s.add("ShaderNodeBump"); b.inputs["Strength"].default_value = 1; b.inputs["Distance"].default_value = depth; s.put(b.inputs["Height"], height); s.link(b.outputs[0], s.b.inputs["Normal"]); return s.m

def bun_surface(name, top):
    n = Nodes(name); big, mid, fine = n.noise(1.6, 3), n.noise(5, 6, .6, .6), n.noise(38, 4, .6)
    h = n.math("ADD", n.z, n.math("MULTIPLY", n.math("SUBTRACT", big, .5), .34))
    if top: crust = n.mix(n.mix("#EBC58A", "#D0924B", n.step(h, -.2, .03)), "#9A5420", n.step(h, .02, .4))
    else: crust = n.mix(n.mix("#B4702F", "#CD9049", n.step(h, -.16, -.02)), "#EAC58C", n.step(h, .0, .12))
    crust = n.mix(crust, "#78390F", n.math("MULTIPLY", n.step(mid, .53, .78), .5 if top else .3)); crust = n.mix(crust, "#F0CB8E", n.math("MULTIPLY", n.step(mid, .46, .28), .28))
    crust = n.mix(crust, "#6E3410", n.math("MULTIPLY", n.step(fine, .6, .74), .28))
    # the cut side, browned on the griddle
    pores, bigpores = n.cells(34), n.cells(15); hole = n.math("MAXIMUM", n.step(pores, .34, .12), n.step(bigpores, .26, .1))
    ring = n.math("ADD", n.r, n.math("MULTIPLY", n.math("SUBTRACT", mid, .5), .7))
    cut = n.mix(n.mix("#E6BE7C", "#B9702C", n.step(ring, .25, .85)), "#6B3312", n.step(n.noise(3.4, 8, .68, .8), .5, .7)); cut = n.mix(cut, "#4A2009", n.math("MULTIPLY", hole, .55))
    face = n.math("MULTIPLY", n.step(n.z, -.262, -.274) if top else n.step(n.z, .132, .143), n.step(n.r, 1.0, .95))
    wrinkle = n.noise(7, 5, .6, 1.5, (1, 1, 3.5)); skin = n.math("ADD", n.math("MULTIPLY", wrinkle, .26), n.math("MULTIPLY", fine, .16))
    crumb = n.math("ADD", n.math("MULTIPLY", hole, -1.3), n.math("MULTIPLY", n.noise(24, 8, .7), .9))
    hm = n.add("ShaderNodeMix", data_type="FLOAT"); n.put(hm.inputs[0], face); n.put(hm.inputs[2], skin); n.put(hm.inputs[3], crumb)
    rm = n.add("ShaderNodeMix", data_type="FLOAT"); n.put(rm.inputs[0], face); n.put(rm.inputs[2], n.step(mid, .3, .7, .46, .34)); rm.inputs[3].default_value = .82
    return n.finish(n.mix(crust, cut, face), rm.outputs[0], hm.outputs[0], .03)

def beef_surface():
    n = Nodes("Patty"); g, f, c = n.noise(9, 10, .68, .7), n.noise(34, 8, .7, .4), n.cells(13)
    col = n.mix("#22100A", "#57301F", n.step(g, .36, .6)); col = n.mix(col, "#8A5438", n.math("MULTIPLY", n.step(f, .52, .74), .75)); col = n.mix(col, "#120805", n.math("MULTIPLY", n.step(c, .42, .7), .6))
    col = n.mix(col, "#A9785A", n.math("MULTIPLY", n.step(n.noise(60, 4, .6), .64, .76), .35)); ao = n.step(n.ao(.16), .25, .95)
    col = n.mix(n.mix(col, "#1A0906", .8), col, ao)
    h = n.math("ADD", n.math("MULTIPLY", g, .8), n.math("ADD", n.math("MULTIPLY", f, .5), n.math("MULTIPLY", c, -.45)))
    return n.finish(col, n.step(n.noise(7, 6, .6), .36, .66, .34, .78), h, .085)

def cheese_surface():
    n = Nodes("Cheese"); g = n.noise(3, 4); col = n.mix("#F4A216", "#FBB934", n.step(g, .35, .65)); col = n.mix(col, "#E07F08", n.math("MULTIPLY", n.step(n.z, -.06, -.42), .6))
    col = n.mix(col, "#D06A06", n.math("MULTIPLY", n.step(n.cells(9), .12, .03), .5)); dents = n.step(n.cells(7), .2, .02)
    return n.finish(col, n.step(g, .3, .7, .38, .28), n.math("ADD", n.math("MULTIPLY", n.noise(6, 4, .5, .4), .8), n.math("MULTIPLY", dents, -.35)), .03)

def bake(o, src, size=SIZE):
    o.data.materials.clear(); o.data.materials.append(src); bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=1.2, island_margin=.004); bpy.ops.object.mode_set(mode="OBJECT")
    for x in bpy.data.objects: x.hide_render = x is not o
    made = {}; t = src.node_tree; slot = t.nodes.new("ShaderNodeTexImage"); t.nodes.active = slot
    for kind, px in (("DIFFUSE", size), ("NORMAL", size), ("ROUGHNESS", size // 2)):
        im = bpy.data.images.new(f"{o.name}_{kind}", px, px, is_data=kind != "DIFFUSE"); slot.image = im; sc.render.bake.margin = 10
        bpy.ops.object.bake(type=kind, pass_filter={"COLOR"} if kind == "DIFFUSE" else set()); im.pack(); made[kind] = im
    for x in bpy.data.objects: x.hide_render = False
    textured(o, src.name, made["DIFFUSE"], made["NORMAL"], made["ROUGHNESS"]); print("BAKED", o.name, round(time.time() - T0, 1), "s", flush=True)

def textured(o, name, color, normal=None, rough=None, r=.5):
    src = bpy.data.materials.get(name)
    if src: src.name = name + "_source"
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = r
    def img(i): n = t.nodes.new("ShaderNodeTexImage"); n.image = i; return n.outputs[0]
    if isinstance(color, bpy.types.Image): t.links.new(img(color), b.inputs["Base Color"])
    else: b.inputs["Base Color"].default_value = (*lin(color), 1)
    if normal: k = t.nodes.new("ShaderNodeNormalMap"); t.links.new(img(normal), k.inputs["Color"]); t.links.new(k.outputs[0], b.inputs["Normal"])
    if rough: s = t.nodes.new("ShaderNodeSeparateColor"); t.links.new(img(rough), s.inputs[0]); t.links.new(s.outputs[1], b.inputs["Roughness"])
    o.data.materials.clear(); o.data.materials.append(m)

# ---------- buns ----------
def top_shape(v):
    k = 1 + .022 * fbm(v, 1.3, 2) + .006 * fbm(v, 4, 2, 5); flat = smooth(-.2, -.28, v[2]); return np.array([v[0] * k, v[1] * k * .985, v[2] * (k if flat < .5 else 1) + (1 - flat) * .02 * n3(v, 1.1, 3) + flat * .012 * n3(v, 3)])
dome = curve([(0, -.28), (.5, -.28), (.9, -.28), (1.02, -.255), (1.1, -.15), (1.1, -.01), (1.01, .17), (.8, .33), (.5, .43), (.22, .465), (0, .47)], .032)
top = lathe("BunTop", dome, top_shape, 128)
def bot_shape(v): k = 1 + .02 * fbm(v, 1.5, 2, 7); return np.array([v[0] * k, v[1] * k, v[2] + (.014 * n3(v, 3, 2) if v[2] > .1 else 0)])
bot = lathe("BunBottom", curve([(0, -.17), (.5, -.17), (.9, -.17), (1.01, -.14), (1.075, -.03), (1.06, .07), (1.0, .135), (.94, .15), (.5, .15), (0, .15)], .032), bot_shape, 128)

# sesame seeds, scattered unevenly and sunk into the crust
surf = [(r, z) for r, z in dome if z > 0]
def dome_z(r):
    for (r0, z0), (r1, z1) in zip(surf, surf[1:]):
        if r1 <= r <= r0: return z0 + (z1 - z0) * (r0 - r) / max(1e-6, r0 - r1)
    return surf[-1][1]
sv, sf, spots = [], [], []
while len(spots) < 118:
    r = .96 * math.sqrt(random.random()); a = random.uniform(0, TAU); p = (r * math.cos(a), r * math.sin(a))
    if n3((p[0], p[1], 0), 2.2) < -.28 or any(math.hypot(p[0] - q[0], p[1] - q[1]) < .075 for q in spots): continue
    spots.append(p); e = .012; nr = Vector((-(dome_z(r + e) - dome_z(max(0, r - e))) / (2 * e), 0, 1)).normalized()
    base_p = top_shape(np.array([p[0], p[1], dome_z(r)])); nrm = Vector((nr.x * math.cos(a), nr.x * math.sin(a), nr.z)); t1 = nrm.orthogonal().normalized(); t2 = nrm.cross(t1); wv = random.uniform(0, TAU)
    d = t1 * math.cos(wv) + t2 * math.sin(wv); q = nrm.cross(d); k = random.uniform(.78, 1.08); b0 = len(sv); sink = random.uniform(-.002, .008)
    for u in range(1, 7):
        th = math.pi * u / 7
        for s in range(10):
            ph = TAU * s / 10; x = math.cos(th); tp = .029 * (1 - .42 * x) * math.sin(th) ** .9; sv.append(Vector(base_p) + k * (d * x * .052 + q * tp * math.cos(ph) + nrm * (tp * .6 * math.sin(ph) + sink)))
    for u in range(5):
        for s in range(10): t = (s + 1) % 10; sf.append((b0 + u * 10 + s, b0 + u * 10 + t, b0 + u * 10 + 10 + t, b0 + u * 10 + 10 + s)[::-1])
    sf.append(tuple(b0 + s for s in range(10))); sf.append(tuple(b0 + 50 + s for s in range(9, -1, -1)))
seeds = mesh("Seeds", sv, sf); textured(seeds, "Seed", "#EBCF98", r=.42)

# ---------- beef: coarse mince pressed on a hot plate ----------
def mince(v):
    r = math.hypot(v[0], v[1]); a = math.atan2(v[1], v[0]); edge = smooth(.55, 1.02, r); p = Vector((v[0] * 8.6, v[1] * 8.6, v[2] * 8.6)) + Vector((n3(v, 3), n3(v, 3, 4), n3(v, 3, 8))) * .9
    lump = .5 - noise.voronoi(p)[0][0]; small = .45 - noise.voronoi(p * 2.3)[0][0]
    d = .05 * lump + .022 * small + .04 * fbm(v, 4.5, 4); wob = .075 * fbm((math.cos(a) * 1.0, math.sin(a) * 1.0, 0), 2.1, 3)
    k = 1 + (wob + d * 1.15) * edge; up = 1 if v[2] > 0 else -1
    return np.array([v[0] * k, v[1] * k, v[2] * (1 - .16 * smooth(.8, 1.08, r)) + up * d * (.8 if abs(v[2]) > .06 else .2)])
patty = lathe("Patty", curve([(0, -.15), (.5, -.15), (.93, -.145), (1.06, -.075), (1.09, 0), (1.06, .075), (.94, .145), (.5, .15), (0, .15)], .027), mince, 210)

# ---------- cheese: a square slice melted over the edge ----------
drips = [(random.uniform(0, TAU), random.uniform(.1, .3), random.uniform(.05, .1)) for _ in range(9)]; seg, steps, cv, cf = 260, 46, [], []
for s in range(seg):
    a = TAU * s / seg; m = (abs(math.cos(a)) ** 5 + abs(math.sin(a)) ** 5) ** .2; E = 1.0 / m ** .92 + .03 * math.sin(3 * a + 1)
    for c, l, wd in drips: dd = (a - c + math.pi) % TAU - math.pi; E += l * math.exp(-(dd / wd) ** 2)
    re_ = .93 + .05 * fbm((math.cos(a), math.sin(a), 0), 2.1, 3); r = z = 0.; path = []
    for i in range(steps + 1):
        l = E * (i / steps) ** .85
        if i: dl = l - last; mid_l = l - dl / 2; ph = smooth(re_ - .1, re_ + .16, mid_l) * 1.42; r += math.cos(ph) * dl; z -= math.sin(ph) * dl
        else: ph = 0
        last = l; t = l / E; bead = math.exp(-((E - l) / .05) ** 2); th = .03 + .026 * bead * min(1, E); th *= math.sqrt(max(0, 1 - max(0, (t - .955) / .045) ** 2)) if t > .955 else 1
        x, y = r * math.cos(a), r * math.sin(a); zz = z + .022 * fbm((x, y, 0), 3.2, 3) * (1 - smooth(.95, 1.1, l)); path.append((r, zz, ph, th))
    for side in (1, -1):
        for r, zz, ph, th in path: o_r = r + side * math.sin(ph) * th; cv.append((o_r * math.cos(a), o_r * math.sin(a), zz + side * math.cos(ph) * th))
row = 2 * (steps + 1)
for s in range(seg):
    t = (s + 1) % seg
    for side in range(2):
        for i in range(steps):
            q = side * (steps + 1) + i; f = (s * row + q, s * row + q + 1, t * row + q + 1, t * row + q); cf.append(f if side == 0 else f[::-1])
    e = steps; cf.append((s * row + e, s * row + e + steps + 1, t * row + e + steps + 1, t * row + e))
cheese = mesh("Cheese", cv, cf)
import bmesh
bm = bmesh.new(); bm.from_mesh(cheese.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0012); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(cheese.data); bm.free(); cheese.data.shade_smooth()

# ---------- painted textures for tomato and lettuce ----------
def field(S, scale, o=5, seed=0):
    """smooth fractal noise as an array, about 0 to 1"""
    g = np.random.default_rng(seed); out = np.zeros((S, S)); amp = 1; tot = 0
    for k in range(o):
        n = int(scale * 2 ** k) + 1; a = g.random((n + 1, n + 1)); p = np.linspace(0, n - 1e-6, S); i = p.astype(int); f = p - i; f = f * f * (3 - 2 * f)
        rows = a[i][:, i] * (1 - f)[None] + a[i][:, i + 1] * f[None]; rows2 = a[i + 1][:, i] * (1 - f)[None] + a[i + 1][:, i + 1] * f[None]
        out += amp * (rows * (1 - f)[:, None] + rows2 * f[:, None]); tot += amp; amp *= .5
    return out / tot
C = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def lay(base, col, m): return base + (C(col) - base) * np.clip(m, 0, 1)[..., None]
def image(name, rgb, data=False):
    S = rgb.shape[0]; im = bpy.data.images.new(name, S, S, is_data=data); a = np.ones((S, S, 4), "f"); a[..., :3] = np.clip(rgb, 0, 1); im.pixels.foreach_set(a.ravel()); im.pack(); return im
def normal_of(h, strength):
    gy, gx = np.gradient(h); S = h.shape[0]; nx, ny = -gx * strength * S / 512, -gy * strength * S / 512; l = np.sqrt(nx ** 2 + ny ** 2 + 1); return np.dstack([nx / l, ny / l, 1 / l]) * .5 + .5

S = 512 if FAST else 1024; yy, xx = np.mgrid[0:S, 0:S]; px, py = (xx + .5) / S * 2 - 1, (yy + .5) / S * 2 - 1
wx, wy = field(S, 4, 4, 1) - .5, field(S, 4, 4, 2) - .5; qx, qy = px + wx * .16, py + wy * .16; R, Rw, A = np.hypot(px, py), np.hypot(qx, qy), np.arctan2(qy, qx)
grain, fine = field(S, 10, 6, 3), field(S, 60, 4, 4)
edges = np.sort(np.cumsum([1.0, .82, 1.12, .9, 1.05, .78, 1.1])) ; edges = edges / edges[-1] * TAU - math.pi; starts = np.concatenate([[-math.pi], edges[:-1]])
gel = np.zeros((S, S)); rgb = np.zeros((S, S, 3)) + C("#C9402A"); rng = np.random.default_rng(4); rgb = lay(rgb, "#DD6A4A", st(.42, .66, grain) * .6); rgb = lay(rgb, "#B52C1B", st(.7, .95, R) * .55)
core = 1 - st(.14, .34, Rw + .12 * np.abs(np.sin(A * 3.5 + wx * 6))); rgb = lay(rgb, "#EBA488", core * .75); rgb = lay(rgb, "#F6D3BC", core * st(.5, .7, field(S, 24, 4, 9)) * .7)
chambers = []
for a0, a1 in zip(starts, edges):
    mid, half = (a0 + a1) / 2, (a1 - a0) / 2; d = np.abs((A - mid + math.pi) % TAU - math.pi); inner, outer = rng.uniform(.27, .34), rng.uniform(.78, .84)
    m = st(0, .05, (half - d) * Rw - .045) * st(inner, inner + .06, Rw) * (1 - st(outer - .05, outer + .02, Rw)); gel = np.maximum(gel, m); chambers.append((mid, half, inner, outer))
rgb = lay(rgb, "#A81C0C", gel * .85); rgb = lay(rgb, "#D8551F", gel * st(.45, .75, field(S, 14, 5, 6)) * .6); rgb = lay(rgb, "#E98A4C", gel * st(.62, .85, field(S, 30, 4, 7)) * .4)
height = .5 + .22 * (1 - gel) + .1 * grain + .05 * fine
for mid, half, inner, outer in chambers:
    for k in range(rng.integers(5, 10)):
        a, r = mid + rng.uniform(-.68, .68) * half, rng.uniform(inner + .09, outer - .08); dx, dy = qx - r * math.cos(a), qy - r * math.sin(a); t = a + rng.uniform(-.5, .5); u, v = dx * math.cos(t) + dy * math.sin(t), -dx * math.sin(t) + dy * math.cos(t)
        s = rng.uniform(.85, 1.15); d = np.hypot(u / (.04 * s), v / (.023 * s)); rgb = lay(rgb, "#C9581E", (1 - st(1, 1.9, d)) * .6); seed_c = 1 - st(.72, 1, d); rgb = lay(rgb, "#E9C382", seed_c * .92); rgb = lay(rgb, "#F7E3B4", (1 - st(.2, .7, d)) * .5); height += seed_c * .16
rgb = lay(rgb, "#A3160C", st(.925, .965, R)); rgb *= (.9 + .2 * fine)[..., None]
tomato_c, tomato_n = image("Tomato_c", rgb), image("Tomato_n", normal_of(height, 14), True)
tv, tf, tu = [], [], []; prof = curve([(0, -.055), (.3, -.055), (.52, -.053), (.575, -.03), (.585, 0), (.575, .03), (.52, .053), (.3, .055), (0, .055)], .045)
for k, (dist, a0, lift) in enumerate(((.47, .5, 0), (.5, 2.65, .035), (.48, 4.7, .07))):
    cx, cy = dist * math.cos(a0), dist * math.sin(a0); sn = 72; b0 = len(tv); size = (1, .95, 1.04)[k]
    for r, z in prof:
        for q in range(sn):
            a = TAU * q / sn; wb = size * (1 + .03 * math.sin(a * 2 + k * 2) + .018 * math.sin(a * 5 + k)); x, y = r * wb * math.cos(a), r * wb * math.sin(a)
            tilt = .075 * ((x * -math.sin(a0) + y * math.cos(a0)) / .58); sag = -.1 * max(0, math.hypot(cx + x, cy + y) - .9); tv.append((cx + x, cy + y, z + lift - .035 + tilt + sag)); rr = min(.985, r / .585)
            tu.append((.5 + .5 * rr * math.cos(a * (1 if z > 0 else -1) + k * 1.3), .5 + .5 * rr * math.sin(a * (1 if z > 0 else -1) + k * 1.3)))
    for i in range(len(prof) - 1):
        for q in range(sn): t = (q + 1) % sn; tf.append((b0 + i * sn + q, b0 + i * sn + t, b0 + (i + 1) * sn + t, b0 + (i + 1) * sn + q))
tomato = mesh("Tomato", tv, tf, tu); textured(tomato, "Tomato", tomato_c, tomato_n, r=.2)

# leaf texture: u across the leaf, v from the stem to the tip
u, v = (xx + .5) / S * 2 - 1, (yy + .5) / S; wob = (field(S, 5, 4, 11) - .5); uu = u + wob * .1; au = np.abs(uu); rib = 1 - st(.015, .11 * (1.05 - v) + .02, au)
veins = np.zeros((S, S)); hv = np.zeros((S, S))
for side in (-1, 1):
    for k in range(9):
        v0 = -.06 + k * .115 + (.03 if side > 0 else 0); s_ = np.clip(uu * side, 0, 1.2); line = v0 + .62 * s_ ** .82 + (field(S, 7, 3, 20 + k) - .5) * .07; wd = .016 * (1.15 - s_) * (1.1 - v * .5)
        q = (1 - st(wd * .25, wd, np.abs(v - line))) * (uu * side > 0) * (1 - st(.7, 1, s_) * .6); veins = np.maximum(veins, q)
net = np.abs(field(S, 26, 3, 31) - .5) * 2; net = (1 - st(.0, .12, net)); pat = field(S, 6, 6, 12); fl = field(S, 48, 4, 13)
rgb = np.zeros((S, S, 3)) + C("#4F8A22"); rgb = lay(rgb, "#79AE36", st(.35, .7, pat)); rgb = lay(rgb, "#2F6A14", st(.5, .78, field(S, 9, 5, 14)) * .7); rgb = lay(rgb, "#3C7A18", st(.6, 1, np.maximum(au, v)) * .6)
rgb = lay(rgb, "#A9C95E", net * .28); rgb = lay(rgb, "#C3D884", (1 - st(.0, .62, v)) * (1 - st(.1, .8, au)) * .85); rgb = lay(rgb, "#CFE09A", veins * .75); rgb = lay(rgb, "#E6EDC4", rib * (1 - st(.55, 1, v) * .6)); rgb *= (.88 + .24 * fl)[..., None]
hgt = .5 * pat + .55 * np.maximum(veins, rib) + .12 * net + .06 * fl; leaf_c, leaf_n = image("Leaf_c", rgb), image("Leaf_n", normal_of(hgt, 20), True)
lv, lf, lu = [], [], []
for k in range(9):
    layer = k % 3; a0 = k * TAU / 9 * 1.0 + random.uniform(-.14, .14); Lg, Wd = random.uniform(1.12, 1.26), random.uniform(.56, .68); NU, NV = 46, 40; b0 = len(lv); sd = k * 13.7; flip = random.choice((-1, 1))
    for j in range(NV + 1):
        s_ = j / NV; half = Wd * (math.sin(math.pi * min(1, .16 + s_ * .62)) ** .8) * (1 - .55 * smooth(.82, 1, s_) ** 2)
        for i in range(NU + 1):
            t = i / NU * 2 - 1; m = max(abs(t) ** 2.2, smooth(.55, 1, s_) ** 1.5); tipcurve = .13 * t * t; r = -.07 + (Lg + .07) * (s_ - tipcurve * s_); x, y = r, t * half
            arc = t * 7.5 + s_ * 5; ruf = math.sin(arc * 1.55 + sd) * .6 + math.sin(arc * 3.3 + sd * 2) * .38 + n3((x * 1, y, k), 7, sd) * .9; out = smooth(.8, 1.12, math.hypot(x, y))
            z = m * ruf * (.04 + .095 * out) + .045 * fbm((x, y, k), 3, 3, sd) - .17 * out ** 1.2 * (1 + .5 * math.sin(sd)) + (layer - 1) * .035 + .04 * abs(t) * (1 - out)
            x += m * .05 * math.sin(arc * 2.1 + sd); y += m * .04 * math.cos(arc * 2.6 + sd); c, sn_ = math.cos(a0), math.sin(a0); lv.append((x * c - y * sn_, x * sn_ + y * c, z)); lu.append((.5 + .5 * t * flip * .985, .01 + .98 * s_))
    for j in range(NV):
        for i in range(NU): p = b0 + j * (NU + 1) + i; lf.append((p, p + 1, p + NU + 2, p + NU + 1)[::-1])
lettuce = mesh("Lettuce", lv, lf, lu); lettuce.data.flip_normals(); textured(lettuce, "Lettuce", leaf_c, leaf_n, r=.42); bpy.data.materials["Lettuce"].use_backface_culling = False

# ---------- sauce thrown outwards as the burger bursts open ----------
mb = bpy.data.metaballs.new("SauceMeta"); mb.resolution = .035; mb.render_resolution = .035; mb.threshold = .5; mo = bpy.data.objects.new("SauceMeta", mb); bpy.context.collection.objects.link(mo)
def blob(p, r): e = mb.elements.new(); e.co = p; e.radius = r
for k, (a0, z0, rise, ln) in enumerate(((.15, .1, .75, 1.35), (1.2, -.05, .3, .9), (2.1, .15, .55, 1.2), (3.2, .05, .5, 1.5), (4.1, -.1, .25, .9), (5.0, .12, .7, 1.1), (5.7, -.05, .15, .8))):
    for j in range(46):
        t = j / 45; r = .72 + ln * t; a = a0 + .5 * math.sin(t * 2.6 + k) * t + .09 * math.sin(t * 13 + k * 3); z = z0 + rise * (t - .55 * t * t) + .07 * math.sin(t * 9 + k * 2)
        thick = (.15 - .075 * t) * (.75 + .55 * abs(math.sin(t * 8.5 + k * 1.7))) * (1 if random.random() > .05 + .22 * t else .55)
        blob((r * math.cos(a), r * math.sin(a), z), thick)
        if random.random() < .1 + .14 * t: j2 = random.uniform(.1, .24); blob((r * math.cos(a) + random.uniform(-j2, j2), r * math.sin(a) + random.uniform(-j2, j2), z + random.uniform(-j2, j2)), random.uniform(.045, .085))
bpy.context.view_layer.update(); ev = mo.evaluated_get(bpy.context.evaluated_depsgraph_get()); sme = bpy.data.meshes.new_from_object(ev); sauce = bpy.data.objects.new("Sauce", sme); bpy.context.collection.objects.link(sauce); bpy.data.objects.remove(mo)
sme.shade_smooth(); textured(sauce, "Sauce", "#8E0F08", r=.16); print("SHAPES", round(time.time() - T0, 1), "s", flush=True)

for o, m in ((top, bun_surface("BunTopSkin", True)), (bot, bun_surface("BunBottomSkin", False)), (patty, beef_surface()), (cheese, cheese_surface())): bake(o, m, SIZE if o is not cheese else SIZE // 2)

# resting heights when the burger is whole
for o, z in ((bot, .17), (patty, .46), (cheese, .64), (tomato, .75), (lettuce, .87), (top, 1.2)): o.location.z = z - .82
seeds.parent = top; patty.rotation_euler.z = .4; cheese.rotation_euler.z = .62
for o in bpy.data.objects:
    if o.type == "MESH": o.data.calc_loop_triangles(); print("LAYER", o.name, len(o.data.loop_triangles))
out = os.path.join(ROOT, "public/models/burger.glb")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True, export_animations=False, export_image_format="WEBP", export_image_quality=88, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7)
print("EXPORT", os.path.getsize(out) // 1024, "KB", round(time.time() - T0, 1), "s")

if "--sheet" in ARGS:
    sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.view_settings.view_transform = "AgX"; sc.render.resolution_x, sc.render.resolution_y = 1500, 1000; sc.render.filepath = ARGS[ARGS.index("--sheet") + 1]
    w.node_tree.nodes["Background"].inputs[0].default_value = (.02, .015, .013, 1)
    for loc, e, size, col in (((4, -5, 7), 900, 3, (1, .9, .78)), ((-7, 1, 3), 500, 2, (1, .25, .12)), ((7, 4, 3), 500, 2, (1, .7, .45)), ((0, -8, 2), 90, 5, (1, .9, .8))):
        l = bpy.data.lights.new("L", "AREA"); l.energy = e; l.size = size; l.color = col; lo = bpy.data.objects.new("L", l); bpy.context.collection.objects.link(lo); lo.location = loc; lo.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    for o, (x, z) in {top: (-2.6, 1.5), lettuce: (0, 1.5), tomato: (2.6, 1.5), cheese: (-2.6, -.6), patty: (0, -.6), bot: (2.6, -.6)}.items(): o.location = (x, 0, z); o.rotation_euler.x = .45
    sauce.hide_render = True
    c = bpy.data.objects.new("C", bpy.data.cameras.new("C")); bpy.context.collection.objects.link(c); sc.camera = c; c.data.lens = 60; c.location = (0, -12.6, .45); c.rotation_euler = (math.pi / 2, 0, 0); bpy.ops.render.render(write_still=True); print("SHEET", round(time.time() - T0, 1))
