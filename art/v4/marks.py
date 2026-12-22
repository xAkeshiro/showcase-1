"""
The modelled marks on /v4, made in Blender.

    python3 marks.py <out.glb>      (needs the bpy module, tested with 5.2)

k0 k1 k2      Eden's Kikaru K, traced from the original in its three pieces
sh_*          the Platinum Safety member badge: rim, plate, wings, stars
n1a..n2b      the numerals 1 and 2, cut once at 45 degrees like the K
panel         an event sign with a cut corner, black in front and blue behind
Materials are only names (ink, blue, metal, plate, white); the page shades them.
"""
import math, sys
import bpy, bmesh

bpy.ops.wm.read_factory_settings(use_empty=True)
mats = {n: bpy.data.materials.new(n) for n in ('ink', 'blue', 'metal', 'plate', 'white')}

def mesh(name, bm, slots, bevel=0.0, seg=3, angle=30):
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free()
    for s in slots: me.materials.append(mats[s])
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    if bevel:
        b = ob.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(angle); b.harden_normals = True; b.miter_outer = 'MITER_ARC'
    for p in me.polygons: p.use_smooth = True
    w = ob.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 100
    return ob

def slab(outline, z0, z1, holes=(), bm=None):
    """extrude a flat outline (optionally with holes) between two depths"""
    bm = bm or bmesh.new()
    edges = []
    for ring in (outline, *holes):
        vs = [bm.verts.new((x, y, z0)) for x, y in ring]
        edges += [bm.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]
    r = bmesh.ops.triangle_fill(bm, edges=edges, use_beauty=True)
    faces = [f for f in r['geom'] if isinstance(f, bmesh.types.BMFace)]
    bmesh.ops.dissolve_limit(bm, angle_limit=0.01, verts=list({v for f in faces for v in f.verts}), edges=list({e for f in faces for e in f.edges}))
    faces = [f for f in bm.faces if all(abs(v.co.z - z0) < 1e-6 for v in f.verts)]
    ex = bmesh.ops.extrude_face_region(bm, geom=faces)
    for v in ex['geom']:
        if isinstance(v, bmesh.types.BMVert): v.co.z = z1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm

# ---- K: pixel positions on the original, centred and scaled to 2 units tall
KS = lambda pts: [((x - 745) / 433, (593 - y) / 433) for x, y in pts]
K = [
    [(214, 160), (360, 160), (214, 306)],
    [(214, 436), (361, 292), (361, 628), (800, 160), (1020, 160), (214, 1012)],
    [(786, 536), (1276, 1026), (1004, 1026), (654, 668)],
]
CUT = [((1, -1), 0), ((-1, 1), 1), ((-1, 1), 2)]   # which way the blue cut faces look
for i, pts in enumerate(K):
    bm = slab(KS(pts), -0.2, 0.2)
    bm.normal_update()
    (cx, cy), _ = CUT[i]
    for f in bm.faces:
        n = f.normal
        if abs(n.z) < 0.1 and n.x * cx + n.y * cy > 1.3:
            c = f.calc_center_median()
            # on the V only the short cut at the top of the stem is blue
            if i != 1 or c.x < -0.85: f.material_index = 1
    mesh(f'k{i}', bm, ('ink', 'blue'), bevel=0.018)

# ---- shield, from the member badge
P = lambda x, y: ((x - 409) / 259, (436 - y) / 259)
def curve(a, c, b, n=10):
    return [((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1]) for t in (k / n for k in range(1, n + 1))]
def shield(top, sx, sy, nx, ny, bx, by, bottom, k=0):
    """left half from the top point round to the bottom point, then mirrored"""
    left = [(409, top)] + curve((409, top), (330, top + 58), (sx, sy)) + [(nx, ny - 6), (bx, ny)] + curve((bx, ny), (bx - 2 + k, by), (409, bottom), 16)
    pts = [P(*p) for p in left]
    return pts + [(-x, y) for x, y in reversed(pts[1:-1])]
outer = shield(177, 218, 240, 205, 262, 176, 520, 695)
inner = shield(207, 228, 262, 216, 284, 193, 508, 668, 2)
mesh('sh_rim', slab(outer, -0.16, 0.16, [inner]), ('metal',), bevel=0.03, angle=40)
# the plate is folded down the middle, like the drawing
bm = slab(inner, -0.1, 0.03)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0))
for v in bm.verts:
    if v.co.z > 0 and abs(v.co.x) < 1e-4: v.co.z = 0.12
mesh('sh_plate', bm, ('plate',))
for s in (1, -1):
    m = lambda pts: [(s * x, y) for x, y in (P(*p) for p in pts)][:: s]
    frame = [(196, 314), (62, 354), (50, 420), (76, 498), (246, 556), (232, 530), (92, 482), (68, 420), (78, 366), (196, 330)]
    bm = slab(m(frame), -0.07, 0.05)
    for y in (385, 423, 461):
        slab(m([(72, y - 7), (200, y - 7), (200, y + 7), (72, y + 7)]), -0.05, 0.03, bm=bm)
    mesh(f'sh_wing{"R" if s < 0 else "L"}', bm, ('metal',), bevel=0.012, seg=2, angle=40)

def star5(cx, cy, r, z, h, bm):
    c = P(cx, cy); r = r / 259
    ring = [bm.verts.new((c[0] + math.sin(i * math.pi / 5) * (r if i % 2 == 0 else r * 0.42), c[1] + math.cos(i * math.pi / 5) * (r if i % 2 == 0 else r * 0.42), z)) for i in range(10)]
    top = bm.verts.new((*c, z + h))
    for i in range(10): bm.faces.new((ring[i], ring[(i + 1) % 10], top))
bm = bmesh.new()
star5(409, 408, 104, 0.06, 0.2, bm)
star5(270, 330, 26, 0.045, 0.09, bm); star5(548, 330, 26, 0.045, 0.09, bm)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
for f in bm.faces:
    if f.normal.z < 0: f.normal_flip()
o = mesh('sh_stars', bm, ('blue',))
for p in o.data.polygons: p.use_smooth = False

# ---- 1 and 2, on the K's rules: straight slabs, 45 degree corners, one cut
G = 0.05
NUM = {
    'n1a': [(0, -0.5 + G), (0.5, G), (0.5, 1), (0.1, 1), (-0.4, 0.5), (-0.4, -0.05), (0, 0.35)],
    'n1b': [(0, -1), (0.5, -1), (0.5, -G), (0, -0.5 - G)],
    'n2a': [(0, 0.54), (0.19 - G, 0.54), (0.65 - G, 1), (0, 1)],
    'n2b': [(0.65 + G, 1), (0.19 + G, 0.54), (0.84, 0.54), (0.84, 0.29), (0, -0.55), (0, -1), (1.3, -1), (1.3, -0.54), (0.71, -0.54), (1.3, 0.05), (1.3, 0.7), (1.0, 1)],
}
FACE = {'n1a': (1, -1), 'n1b': (-1, 1), 'n2a': (1, -1), 'n2b': (-1, 1)}
for name, pts in NUM.items():
    bm = slab(pts, -0.2, 0.2); bm.normal_update()
    cx, cy = FACE[name]
    # blue only where the cut went through: the slanted face nearest the cut line
    line = 0.5 if name[1] == '1' else -0.35
    for f in bm.faces:
        c = f.calc_center_median(); q = f.normal
        if abs(q.z) < 0.1 and q.x * cx + q.y * cy > 1.3 and abs(c.y - c.x + line) < 0.12: f.material_index = 1
    mesh(name, bm, ('ink', 'blue'), bevel=0.018)

# ---- an event sign
bm = slab([(-0.33, -0.95), (0.33, -0.95), (0.33, 0.62), (0, 0.95), (-0.33, 0.95)], -0.035, 0.035); bm.normal_update()
for f in bm.faces:
    if f.normal.z < -0.5: f.material_index = 1
mesh('panel', bm, ('ink', 'blue'), bevel=0.012, seg=2)

# Blender is Z-up; these were drawn facing +Z, which is what the page wants
bpy.ops.export_scene.gltf(filepath=sys.argv[1], export_format='GLB', export_yup=False, export_apply=True, export_normals=True, export_texcoords=False, export_materials='EXPORT', export_animations=False)
print({o.name: len(o.data.polygons) for o in bpy.data.objects})
