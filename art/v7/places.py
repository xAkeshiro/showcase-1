"""
Turns v5's four places into marks and lines for /v7: round pieces of real ground
with the landmark on them, as public/v7/<place>.bin.

    python art/v7/places.py        (needs numpy, Pillow and contourpy)

Sources are v4's: height maps (metres = R * 256 + G - 6000, B is the shoreline)
and landmarks.glb. A file is: marks, lines (u32 each), then per mark
i16 x y z, u8 size, u8 kind, i8 nx ny nz, u8 0, and per line i16 a.xyz b.xyz,
u8 order, u8 width. Positions are in units of 1/16000 of the ground's radius.
"""
import json, math, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image
from contourpy import contour_generator

ROOT = Path(__file__).resolve().parents[2]
SEA, LAND, SIDE, WORK, LOOSE = 3, 4, 5, 6, 7
rad = math.pi / 180
merc_x = lambda lon, z: (lon + 180) / 360 * 2 ** z
merc_y = lambda lat, z: (1 - math.asinh(math.tan(lat * rad)) / math.pi) / 2 * 2 ** z

def city(tx, ty, home):
    return dict(z=10, tx=tx, ty=ty, per=128, ox=(merc_x(home[1], 10) - tx) * 128, oy=(merc_y(home[0], 10) - ty) * 128, km=40075.0167 * math.cos(home[0] * rad) / (1024 * 128))
MAPS = dict(
    oahu=dict(z=11, tx=121, ty=896, per=256, ox=1112, oy=716, km=0.0711),
    seattle=city(161, 355, (47.6062, -122.3321)), tokyo=city(904, 400, (35.6895, 139.6917)), sacramento=city(163, 389, (38.5816, -121.4944)))
PLACES = dict(
    oahu=dict(map='oahu', mid=(21.475, -157.97), r=40, ex=3.4, step=75, look=58, sea=0.72, full=4200, lift=0.02, ring=True, loose=120),
    seattle=dict(map='seattle', mid=(47.24, -122.08), r=62, ex=6.7, step=330, look=132, sea=0.62, full=260, lift=0.40, model=['space_needle'], at=(47.6205, -122.3493), tall=1.3),
    tokyo=dict(map='tokyo', mid=(35.53, 139.27), r=64, ex=6.7, step=290, look=264, sea=0.75, full=1600, lift=0.42, model=['tokyo_tower'], at=(35.6586, 139.7454), tall=1.36),
    california=dict(map='sacramento', mid=(38.66, -121.2), r=68, ex=5.5, step=260, look=62, sea=0.6, full=1000, lift=0.06, model=['bridge', 'bridge_span'], put=(0, 0.035, 0.12), tall=1.3, yaw=24, river=True))
TOTAL, DEEP = 7200, 0.2
rng = np.random.default_rng(7)

def glb():
    b = (ROOT / 'public/v4/landmarks.glb').read_bytes(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); data = b[20 + n + 8:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5125: 'u4', 5123: 'u2'}[a['componentType']]; k = {'SCALAR': 1, 'VEC3': 3}[a['type']]
        return np.frombuffer(data, '<' + t, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
    out = {}
    for node in j['nodes']:
        tris = [acc(p['attributes']['POSITION'])[acc(p['indices'])[:, 0].astype(int)].reshape(-1, 3, 3) for p in j['meshes'][node['mesh']]['primitives']]
        out[node['name']] = np.concatenate(tris).astype(float)
    return out

def edges(t, angle=28, least=0.012):
    """the lines where a model's faces meet at an angle"""
    n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); area = np.linalg.norm(n, axis=1); keep = area > 1e-12; t, n = t[keep], n[keep] / area[keep][:, None]
    seen = {}
    for f, tri in enumerate(np.round(t, 5)):
        for a, b in ((0, 1), (1, 2), (2, 0)):
            p, q = tuple(tri[a]), tuple(tri[b])
            if p != q: seen.setdefault((min(p, q), max(p, q)), []).append(f)
    out = [k for k, fs in seen.items() if len(fs) == 1 or min(n[fs[0]] @ n[g] for g in fs[1:]) < math.cos(angle * rad)]
    out = np.array(out); return out[np.linalg.norm(out[:, 0] - out[:, 1], axis=1) > least]

def surface(t, count):
    """evenly spread points on a model: many at random, then the ones furthest apart"""
    n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); area = np.linalg.norm(n, axis=1); n = n / np.maximum(area, 1e-12)[:, None]
    f = rng.choice(len(t), count * 9, p=area / area.sum()); u, v = rng.random((2, len(f))); o = u + v > 1; u[o], v[o] = 1 - u[o], 1 - v[o]
    p = t[f, 0] + u[:, None] * (t[f, 1] - t[f, 0]) + v[:, None] * (t[f, 2] - t[f, 0]); m = n[f]
    # points on two sides of a thin beam are not the same place
    q = np.hstack([p, m * 0.012]); pick = [0]; far = np.full(len(q), 1e9)
    for _ in range(count - 1): far = np.minimum(far, ((q - q[pick[-1]]) ** 2).sum(1)); pick.append(int(far.argmax()))
    return p[pick], m[pick]

def simplify(l, tol):
    """drop the points of a line that do not change it"""
    keep = np.zeros(len(l), bool); keep[[0, -1]] = True; todo = [(0, len(l) - 1)]
    while todo:
        a, b = todo.pop()
        if b - a < 2: continue
        d = l[b] - l[a]; k = np.linalg.norm(d); m = l[a + 1:b] - l[a]
        far = np.abs(m[:, 0] * d[1] - m[:, 1] * d[0]) / k if k > 1e-9 else np.linalg.norm(m, axis=1)
        i = int(far.argmax())
        if far[i] > tol: keep[a + 1 + i] = True; todo += [(a, a + 1 + i), (a + 1 + i, b)]
    return l[keep]

def place(name, s, models):
    m = MAPS[s['map']]; img = np.asarray(Image.open(ROOT / f"public/v4/{s['map']}.webp").convert('RGB')).astype(np.int32)
    H = (img[..., 0] * 256 + img[..., 1] - 6000).astype(float); B = img[..., 2] / 255.0
    to = lambda p: np.array([((merc_x(p[1], m['z']) - m['tx']) * m['per'] - m['ox']) * m['km'], ((merc_y(p[0], m['z']) - m['ty']) * m['per'] - m['oy']) * m['km']])
    at, r = to(s['mid']), s['r']
    def look(img_, x, y):  # x east, y north, in radii
        px = np.clip((x * r + at[0]) / m['km'] + m['ox'], 0, img_.shape[1] - 1.001); py = np.clip((-y * r + at[1]) / m['km'] + m['oy'], 0, img_.shape[0] - 1.001)
        i, j = px.astype(int), py.astype(int); fx, fy = px - i, py - j
        return (img_[j, i] * (1 - fx) + img_[j, i + 1] * fx) * (1 - fy) + (img_[j + 1, i] * (1 - fx) + img_[j + 1, i + 1] * fx) * fy
    # the ground, a little smoothed so that the slopes are those of hills and not of stones
    G = 301; ax = np.linspace(-1.02, 1.02, G); X, Y = np.meshgrid(ax, ax); step = ax[1] - ax[0]
    h, land = look(H, X, Y), look(B, X, Y)
    def soft(a, n):
        for _ in range(n): p = np.pad(a, 1, mode='edge'); a = (p[1:-1, 1:-1] * 4 + p[:-2, 1:-1] * 2 + p[2:, 1:-1] * 2 + p[1:-1, :-2] * 2 + p[1:-1, 2:] * 2 + p[:-2, :-2] + p[2:, 2:] + p[:-2, 2:] + p[2:, :-2]) / 16
        return a
    h, land = soft(h, 2), soft(land, 1)
    z = np.maximum(h, 0) * (land > 0.5) * 0.001 * s['ex'] / r; dy, dx = np.gradient(soft(z, 7), step)
    def read(a, x, y): fx, fy = (x + 1.02) / step, (y + 1.02) / step; i, j = np.clip(fx.astype(int), 0, G - 2), np.clip(fy.astype(int), 0, G - 2); u, v = fx - i, fy - j; return (a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - v) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * v

    marks, lines = [], []
    def mark(p, n, size, kind): marks.append(np.column_stack([p, n, np.broadcast_to(size, len(p)), np.full(len(p), kind)]))
    def line(p, wide, order=None): d = np.hypot(p[:, 0], p[:, 1]) if order is None else np.full(len(p), order); lines.append(np.column_stack([p[:-1], p[1:], d[:-1], np.full(len(p) - 1, wide)]))

    if 'model' in s:
        tri = np.concatenate([models[k] for k in s['model']]) * s['tall']; a = (s.get('yaw', 0) - s['look']) * rad; c, d = math.cos(a), math.sin(a)
        turn = lambda q: np.stack([q[..., 0] * c + q[..., 2] * d, -(-q[..., 0] * d + q[..., 2] * c), q[..., 1]], -1)  # to x east, y north, z up
        if 'at' in s: u = (to(s['at']) - at) / r; foot = np.array([u[0], -u[1], float(read(z, np.array([u[0]]), np.array([-u[1]]))[0])])
        else: foot = np.array([s['put'][0], -s['put'][2], s['put'][1]])
        p, n = surface(tri, 2300); work = turn(p) + foot, turn(n), np.median([np.partition(((p - v) ** 2).sum(1), 4)[4] for v in p[::9]]) ** 0.5
        for e in edges(tri): line(turn(e) + foot, 1.1, 0.15 + 0.6 * float(e[:, 1].mean()) / s['tall'])
    if s.get('loose'):
        a = rng.random(s['loose']) * math.tau; mark(np.column_stack([np.cos(a), np.sin(a), np.full(len(a), -0.1)]), np.column_stack([rng.random(len(a)) * 2 - 1, rng.random(len(a)), rng.random(len(a))]), 1.0, LOOSE)
    room = TOTAL - sum(map(len, marks)) - (2300 if 'model' in s else 0); gap = 0.02
    while True:  # as close together as there are marks for
        k = np.arange(-1 + gap / 2, 1, gap); x, y = (q.ravel() for q in np.meshgrid(k, k)); on = np.hypot(x, y) < 1 - gap * 0.3; x, y = x[on], y[on]
        round_, down = int(math.tau / gap), int(DEEP / gap)
        if len(x) + round_ * down <= room: break
        gap += 0.0001
    if 'model' in s: mark(work[0], work[1], min(work[2] / gap, 1.0), WORK)  # its marks are finer than the ground's
    zz, is_land = read(z, x, y), read(land, x, y) > 0.5; n = np.column_stack([-read(dx, x, y), -read(dy, x, y), np.ones(len(x))]); n /= np.linalg.norm(n, axis=1)[:, None]
    water = 0.12 + (s['sea'] - 0.12) * np.clip(-read(h, x, y) / s['full'], 0, 1) ** 0.55
    if s.get('river'):
        # it winds from rim to rim, narrowest under the bridge
        a = (s['yaw'] - s['look']) * rad; t = s['tall']; lx = (x - s['put'][0]) / t; lz = (-y - s['put'][2]) / t; bx = lx * math.cos(a) - lz * math.sin(a); bz = lx * math.sin(a) + lz * math.cos(a)
        river = np.abs(bx - 0.2 * np.sin(bz * 2.6) + 0.03) < 0.2 + 0.04 * np.cos(bz * 3.1 + 2.4); is_land &= ~river; water = np.where(river, 0.62, water); zz = np.where(river, 0.02, zz)
    p = np.column_stack([x, y, zz]); mark(p[~is_land], np.tile([0, 0, 1.0], ((~is_land).sum(), 1)), water[~is_land], SEA); mark(p[is_land], n[is_land], 1.0, LAND)
    a = np.repeat(np.arange(round_), down) / round_ * math.tau; row = np.tile(np.arange(down), round_); top = read(z, np.cos(a) * 0.995, np.sin(a) * 0.995); f = (row + 0.5) / down
    mark(np.column_stack([np.cos(a), np.sin(a), top + (-DEEP - top) * f]), np.column_stack([np.cos(a), np.sin(a), 0 * a]), 1.0 - 0.75 * f, SIDE)

    inside = np.hypot(X, Y) <= 1.0
    def curves(field, level, wide, least, tol):
        for l in contour_generator(X, Y, np.ma.array(field, mask=~inside)).lines(level):
            if np.linalg.norm(np.diff(l, axis=0), axis=1).sum() < least: continue
            l = simplify(l, tol); line(np.column_stack([l, read(z, l[:, 0], l[:, 1]) + 0.004]), wide)
    dry = np.where(land > 0.5, soft(h, 1), 0.0)
    for i, v in enumerate(np.arange(s['step'], dry[inside].max(), s['step'])): curves(dry, v, 1.05 if i % 5 == 4 else 0.6, 0.12, 0.0034)
    if not s.get('river'): curves(land, 0.5, 1.4, 0.05, 0.0024)
    a = np.linspace(0, math.tau, 121); line(np.column_stack([np.cos(a), np.sin(a), read(z, np.cos(a) * 0.995, np.sin(a) * 0.995)]), 1.1, 0.7)
    if s.get('ring'):
        line(np.column_stack([np.cos(a) * 1.12, np.sin(a) * 1.12, np.full(121, -DEEP / 2)]), 0.9, 0.8)
        for i in range(36): c, d, e = math.cos(i * 10 * rad), math.sin(i * 10 * rad), 1.145 if i % 9 else 1.2; line(np.array([[c * 1.12, d * 1.12, -DEEP / 2], [c * e, d * e, -DEEP / 2]]), 0.9, 0.85)

    M, L = np.concatenate(marks), np.concatenate(lines); M[:, 2] -= s['lift']; L[:, 2] -= s['lift']; L[:, 5] -= s['lift']
    q = lambda v: np.clip(np.round(v * 16000), -32767, 32767).astype('<i2')
    a = np.zeros(len(M), np.dtype([('p', '<i2', 3), ('s', 'u1'), ('k', 'u1'), ('n', 'i1', 3), ('x', 'u1')])); a['p'], a['s'], a['k'], a['n'] = q(M[:, :3]), np.round(M[:, 6] * 200), M[:, 7], np.round(M[:, 3:6] * 127)
    b = np.zeros(len(L), np.dtype([('p', '<i2', 6), ('o', 'u1'), ('w', 'u1')])); b['p'], b['o'], b['w'] = q(L[:, :6]), np.round(np.clip(L[:, 6], 0, 1) * 200), np.round(L[:, 7] * 100)
    out = ROOT / f'public/v7/{name}.bin'; out.write_bytes(struct.pack('<IIf', len(M), len(L), gap) + a.tobytes() + b.tobytes())
    print(f'{name}: {work[2] / gap if "model" in s else 0:.2f} {len(M)} marks {gap:.4f} apart, {len(L)} lines, {out.stat().st_size // 1024} KB', {k: int((M[:, 7] == k).sum()) for k in range(3, 8)})

if __name__ == '__main__':
    names = sys.argv[1:] or list(PLACES); models = glb()
    for name in names: place(name, PLACES[name], models)
