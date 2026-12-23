"""
Tokyo Tower, the Space Needle and Sacramento's Tower Bridge, for /v4, made in Blender.

    python3 landmarks.py <out.glb>      (needs the bpy module, tested with 5.2)

Heights are the real ones in metres: Tokyo Tower 333, with decks at 150 and
250; the Space Needle 184, with its saucer at 150 to 160. Tower Bridge has
towers of 49 (160 ft), a lift span of 64 (209 ft) that goes up by 21, and
through trusses of 51 and 59 beside it; its sides are drawn from descriptions.
The lattice is thinned out and thickened so that it still reads at a few
hundred pixels. The first two are scaled to be one unit tall, the bridge to be
one unit long. All stand on y = 0 and face +Z.
Normals are left out: the page shades them flat.
"""
import math, sys
import bpy, bmesh
from mathutils import Vector as V, Matrix

bpy.ops.wm.read_factory_settings(use_empty=True)
NAMES = ('ink', 'blue', 'metal', 'plate')
mats = {n: bpy.data.materials.new(n) for n in NAMES}

def lerp(table, z):
    for (a, p), (b, q) in zip(table, table[1:]):
        if z <= b: return p + (q - p) * (z - a) / (b - a)
    return table[-1][1]

class Model:
    def __init__(self): self.bm = bmesh.new()
    def face(self, vs, m):
        f = self.bm.faces.new(vs); f.material_index = NAMES.index(m)
    def loft(self, rings, m, ends=True, closed=False):
        """skin a list of equal rings of points"""
        R = [[self.bm.verts.new(p) for p in r] for r in rings]
        n = len(R[0])
        for a, b in (zip(R, R[1:] + R[:1]) if closed else zip(R, R[1:])):
            for i in range(n): self.face((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]), m)
        if ends and not closed: self.face(R[0][::-1], m); self.face(R[-1], m)
    def beam(self, a, b, w, m='ink', d=None, side=None):
        """a square bar from a to b; its open ends sit inside other bars"""
        a, b = V(a), V(b); t = (b - a).normalized()
        s = V(side) if side else (V((0, 1, 0)) if abs(t.y) < 0.9 else V((1, 0, 0)))
        x = t.cross(s).normalized() * w / 2; y = t.cross(x).normalized() * (d or w) / 2
        self.loft([[p + x + y, p - x + y, p - x - y, p + x - y] for p in (a, b)], m, ends=False)
    def box(self, y0, y1, r0, r1=None, m='ink', n=4, turn=None):
        """a prism with n sides; r is the distance to a side"""
        r1 = r0 if r1 is None else r1; k = 1 / math.cos(math.pi / n); turn = math.pi / n if turn is None else turn
        ring = lambda y, r: [(math.cos(turn - i * 2 * math.pi / n) * r * k, y, math.sin(turn - i * 2 * math.pi / n) * r * k) for i in range(n)]
        self.loft([ring(y0, r0), ring(y1, r1)], m)
    def done(self, name, height, turn):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        self.bm.transform(Matrix.Scale(1 / height, 4) @ Matrix.Rotation(math.radians(turn), 4, 'Y'))
        me = bpy.data.meshes.new(name); self.bm.to_mesh(me); self.bm.free()
        for n in NAMES: me.materials.append(mats[n])
        bpy.context.scene.collection.objects.link(bpy.data.objects.new(name, me))

# ------------------------------------------------------------- Tokyo Tower
T = Model()
HW = [(0, 41), (20, 33), (44, 25), (62, 20.2), (78, 16.6), (93, 13.9), (107, 11.9), (120, 10.4), (132, 9.4), (156, 8), (200, 5.9), (242, 4.2), (256, 3.8)]
hw = lambda z: lerp(HW, z)
corner = lambda i, z: (hw(z) * (1, -1, -1, 1)[i], z, hw(z) * (1, 1, -1, -1)[i])
thick = lambda z: lerp([(0, 5.6), (60, 4), (140, 2.9), (256, 1.9)], z)
band = lambda z: 'blue' if 93 <= z < 120 or 190 <= z < 212 else 'ink'
levels = [44, 62, 78, 93, 107, 120, 132, 143]
high = [156, 168, 179, 190, 201, 212, 222, 232, 243]
for i in range(4):
    feet = [0, 14, 29, 44]
    for zs in (feet, levels, high):
        for a, b in zip(zs, zs[1:]): T.beam(corner(i, a), corner(i, b), thick((a + b) / 2), band(a), side=(1, 0, 1) if i % 2 else (1, 0, -1))
    j = (i + 1) % 4
    for zs in (levels, high):
        for a, b in zip(zs, zs[1:]):
            w = 1.9 if a < 140 else 1.4
            T.beam(corner(i, a), corner(j, b), w, band(a)); T.beam(corner(j, a), corner(i, b), w, band(a))
            T.beam(corner(i, a), corner(j, a), w, band(a))
    # the great arch between two feet, tied back to the frame above it
    A, B = V(corner(i, 0)), V(corner(j, 0))
    mid, half = (A + B) / 2, (B - A) / 2
    def on(k):
        t = math.pi * k / 14
        y = 39 * math.sin(t)
        p = mid - half * 0.76 * math.cos(t)
        lean = hw(y) / hw(0)   # the arch lies in the sloping side of the tower
        return V((p.x * lean if abs(mid.x) > 1 else p.x, y, p.z * lean if abs(mid.z) > 1 else p.z))
    for k in range(14): T.beam(on(k), on(k + 1), 2.6)
    for k, z in ((2, 14), (4, 29)):
        T.beam(on(k), corner(i, z), 1.7); T.beam(on(14 - k), corner(j, z), 1.7)
        T.beam(on(k), corner(i, z + 15), 1.7); T.beam(on(14 - k), corner(j, z + 15), 1.7)
    top = lambda f: V(corner(i, 44)).lerp(V(corner(j, 44)), f)
    for k, f in ((5, 0.25), (7, 0.5), (9, 0.75)): T.beam(on(k), top(f), 1.7)
T.box(0, 17, 21, m='ink'); T.box(17, 20, 22, m='plate')                  # Foot Town
T.box(142, 145, 11, 14.5, 'plate'); T.box(145, 149, 14.2, m='ink'); T.box(149, 151, 14.9, m='plate'); T.box(151, 155, 14.2, m='ink'); T.box(155, 157.5, 14.9, 14, 'plate')
T.box(242, 245, 5.5, 8, 'plate', 8); T.box(245, 249, 7.7, m='ink', n=8); T.box(249, 252, 8.2, 7.4, 'plate', 8); T.box(252, 257, 4.4, 3.6, 'ink', 8)
T.box(257, 284, 2.3, 1.9, 'ink'); T.box(284, 288, 2.7, m='plate'); T.box(288, 312, 1.55, 1.3, 'blue'); T.box(312, 333, 0.95, 0.7, 'ink')
T.done('tokyo_tower', 333, 24)

# ------------------------------------------------------------ Space Needle
N = Model()
RAD = [(0, 17.5), (20, 14.4), (40, 11.6), (60, 9.3), (80, 7.5), (100, 6.3), (113, 5.9), (125, 6.3), (135, 7.5), (143, 9.6), (149.5, 13)]
def smooth(table, z):
    # a little rounding, so that the hourglass has no corners
    return (lerp(table, max(z - 5, 0)) + 2 * lerp(table, z) + lerp(table, min(z + 5, table[-1][0]))) / 4
ZS = [i * 149.5 / 26 for i in range(27)]
for leg in range(3):
    a = math.radians(90 + 120 * leg); r_, t_ = V((math.cos(a), 0, math.sin(a))), V((-math.sin(a), 0, math.cos(a)))
    at = lambda z, side, out=0: r_ * (smooth(RAD, z) + out) + t_ * side + V((0, z, 0))
    for s in (-1, 1):
        rings = []
        for z in ZS:
            c, d = s * lerp([(0, 3), (113, 1.9), (149.5, 3.4)], z), lerp([(0, 2.1), (113, 1.25), (149.5, 1.7)], z)
            rings.append([at(z, c - 0.75, -d), at(z, c + 0.75, -d), at(z, c + 0.75, d), at(z, c - 0.75, d)])
        N.loft(rings, 'ink')
    for z in (12, 24, 48, 60, 72, 84, 96, 108, 120, 132):
        c = lerp([(0, 3), (113, 1.9), (149.5, 3.4)], z); N.beam(at(z, -c), at(z, c), 1.1)
    for z in (24, 48, 72, 96): N.beam(at(z, 0), V((0, z, 0)), 1.1)
N.box(0, 150, 2.5, m='ink', n=6)
N.box(0, 2.2, 20.5, m='ink', n=36)
N.box(30, 32.6, 14.5, 15, 'ink', 36); N.box(32.6, 33.8, 15.6, m='plate', n=36)
def lathe(profile, seg=56):
    ring = lambda r, z: [(math.cos(-i * 2 * math.pi / seg) * r, z, math.sin(-i * 2 * math.pi / seg) * r) for i in range(seg)]
    for (r0, z0, _), (r1, z1, m) in zip(profile, profile[1:]): N.loft([ring(r0, z0), ring(r1, z1)], m, ends=False)
lathe([(3, 143.5, ''), (9, 147, 'plate'), (14.4, 150, 'plate'), (15, 150.6, 'plate'), (15, 154.6, 'ink'), (15.6, 155.2, 'plate'),
       (20.4, 156.2, 'ink'), (21, 156.6, 'blue'), (21, 158, 'blue'), (20.2, 158.4, 'blue'), (17, 158.4, 'ink'), (16.6, 161.2, 'ink'), (17.6, 161.7, 'plate'), (17.4, 162.4, 'plate'),
       (11, 164.6, 'plate'), (7, 167.4, 'plate'), (5.6, 170, 'plate'), (5.6, 171.6, 'ink'), (3, 172.4, 'ink'), (2, 175, 'ink'), (1.05, 177, 'ink'), (0.7, 184.4, 'ink'), (0.01, 184.4, 'ink')])
for i in range(24):
    a = i * math.pi / 12; N.beam((math.cos(a) * 14, 151.5, math.sin(a) * 14), (math.cos(a) * 20.3, 156.6, math.sin(a) * 20.3), 0.7)
N.done('space_needle', 184.4, 22)

# ------------------------------------------------- Tower Bridge, Sacramento
# two parts: what stands still, and the lift span
ROAD, TOP, Z, L = 10.4, 20.6, 8.6, 225
def block(M, x0, x1, y0, y1, z0, z1, m='ink'):
    M.loft([[(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)] for y in (y0, y1)], m)
def truss(M, x0, x1, panels):
    """a Pratt through truss: posts upright, diagonals falling towards the middle"""
    xs = [x0 + (x1 - x0) * i / panels for i in range(panels + 1)]
    for z in (-Z, Z):
        lo = [V((x, ROAD, z)) for x in xs]; hi = [V((x, TOP, z)) for x in xs]
        M.beam(lo[0], lo[-1], 1.5, d=1.5); M.beam(hi[1], hi[-2], 1.4)
        M.beam(lo[0], hi[1], 1.4); M.beam(lo[-1], hi[-2], 1.4)
        for i in range(1, panels): M.beam(lo[i], hi[i], 0.95)
        for i in range(1, panels - 1):
            a, b = (hi[i], lo[i + 1]) if i < panels / 2 else (lo[i], hi[i + 1])
            if panels % 2 and i == panels // 2: M.beam(lo[i], hi[i + 1], 0.8); M.beam(hi[i], lo[i + 1], 0.8)
            else: M.beam(a, b, 0.8)
    for x in xs[1:-1]: M.beam((x, TOP, -Z), (x, TOP, Z), 0.9)
    block(M, x0, x1, ROAD - 1.2, ROAD - 0.3, -Z + 0.5, Z - 0.5, 'plate')
def tower(M, s):
    x0, x1 = sorted((s * 28.4, s * 37.8)); c = (x0 + x1) / 2
    for z in (-1, 1):
        a, b = sorted((z * 7.9, z * 11.3)); face = z * 11.3
        block(M, x0, x1, 0, 44.4, a, b)
        block(M, x0 + 0.9, x1 - 0.9, 44.4, 46.8, a + 0.5, b - 0.5)       # the capped top steps in twice
        block(M, x0 + 2, x1 - 2, 46.8, 49, a + 1, b - 1, 'blue')
        for k in (-1, 0, 1):                                             # upright ribs on the outside
            block(M, c + k * 2.7 - 0.45, c + k * 2.7 + 0.45, 13, 42.5, *sorted((face, face + z * 0.45)), 'plate')
    for y0, y1, i in ((19.5, 22.2, 1.2), (30.6, 32.6, 1.6), (38.6, 45.4, 0.7)): block(M, x0 + i, x1 - i, y0, y1, -8, 8)
    for k in range(-3, 4): block(M, *sorted((s * 28.4 + s * 0.2, s * 28.4 + s * 0.7)), 39.2, 44.8, k * 2.1 - 0.4, k * 2.1 + 0.4, 'plate')
    block(M, x0 - 1.4, x1 + 1.4, -1, 3.4, -13, 13, 'plate')
    M.beam((s * 28.2, ROAD, -7.4), (s * 28.2, 44, -7.4), 0.35); M.beam((s * 28.2, ROAD, 7.4), (s * 28.2, 44, 7.4), 0.35)
B = Model()
tower(B, -1); tower(B, 1)
truss(B, 37.8, 88.8, 6); truss(B, -96.8, -37.8, 7)
for x0, x1 in ((88.8, 106), (-113, -96.8)): block(B, x0, x1, ROAD - 2.6, ROAD, -8.6, 8.6, 'plate')
for x in (88.8, -96.8, 104, -111):
    block(B, x - 1.2, x + 1.2, -1, ROAD - 1.2, -9, 9)
B.done('bridge', L, 0)
U = Model(); truss(U, -28, 28, 8); U.done('bridge_span', L, 0)

bpy.ops.export_scene.gltf(filepath=sys.argv[1], export_format='GLB', export_yup=False, export_apply=True, export_normals=False, export_texcoords=False, export_materials='EXPORT', export_animations=False)
print({o.name: len(o.data.polygons) for o in bpy.data.objects})
