"""
Turns v5's places into marks and lines for /v7: round pieces of real ground with
what stands on them, as public/v7/<place>.bin.

    python art/v7/places.py        (needs numpy, Pillow and contourpy)

Sources are v4's: height maps (metres = R * 256 + G - 6000, B is the shoreline)
and landmarks.glb. A file is: marks, lines (u32 each), distance between marks,
half the width and height it needs, camera height and the way one looks (f32,
degrees), then per mark
i16 x y z, u8 size, u8 kind, i8 nx ny nz, u8 0, and per line i16 a.xyz b.xyz,
u8 order, u8 width. Positions are in units of 1/16000 of the ground's radius.
"""
import json, math, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image
from contourpy import contour_generator

ROOT = Path(__file__).resolve().parents[2]
PLAIN, INK, SEA, LAND, SIDE, WORK, LOOSE = 0, 1, 3, 4, 5, 6, 7
FINE = 0.6  # solid ink is laid down in smaller marks, closer together, as in forms.ts
rad = math.pi / 180
merc_x = lambda lon, z: (lon + 180) / 360 * 2 ** z
merc_y = lambda lat, z: (1 - math.asinh(math.tan(lat * rad)) / math.pi) / 2 * 2 ** z

def city(tx, ty, home):
    return dict(z=10, tx=tx, ty=ty, per=128, ox=(merc_x(home[1], 10) - tx) * 128, oy=(merc_y(home[0], 10) - ty) * 128, km=40075.0167 * math.cos(home[0] * rad) / (1024 * 128))
MAPS = dict(
    oahu=dict(z=11, tx=121, ty=896, per=256, ox=1112, oy=716, km=0.0711),
    seattle=city(161, 355, (47.6062, -122.3321)), tokyo=city(904, 400, (35.6895, 139.6917)), sacramento=city(163, 389, (38.5816, -121.4944)))
PLACES = dict(
    oahu=dict(map='oahu', mid=(21.475, -157.97), r=40, ex=3.4, step=75, look=58, up=43, sea=0.72, full=4200, lift=0.02, half=(1.22, 0.92), ring=True, loose=170),
    honolulu=dict(map='oahu', mid=(21.352, -157.865), r=16, ex=2.7, step=60, look=14, up=33, sea=0.62, full=700, ring=True, stand='star', at=(21.3069, -157.8583), tall=1.0, yaw=0),
    koko=dict(map='oahu', mid=(21.2815, -157.6885), r=3.6, ex=1.35, step=25, look=-24, up=33, sea=0.6, full=220, ring=True, stand='numbers', at=(21.2829, -157.6865), tall=0.92, yaw=18),
    diamond=dict(map='oahu', mid=(21.2635, -157.806), r=3.4, ex=1.7, step=20, look=18, up=33, sea=0.6, full=300, ring=True, stand='k', at=(21.2597, -157.8118), tall=0.44, yaw=-16),
    seattle=dict(map='seattle', mid=(47.24, -122.08), r=62, ex=6.7, step=330, look=132, up=25, sea=0.62, full=260, ring=True, model=['space_needle'], at=(47.6205, -122.3493), tall=1.3),
    tokyo=dict(map='tokyo', mid=(35.53, 139.27), r=64, ex=6.7, step=290, look=264, up=25, sea=0.75, full=1600, ring=True, model=['tokyo_tower'], at=(35.6586, 139.7454), tall=1.36),
    california=dict(map='sacramento', mid=(38.66, -121.2), r=68, ex=5.5, step=260, look=62, up=30, sea=0.6, full=1000, lift=0.06, half=(1.04, 0.78), model=['bridge', 'bridge_span'], put=(0, 0.035, 0.12), tall=1.3, yaw=24, river=True))
TOTAL, DEEP, FINEST = 13584, 0.2, 4200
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

# ---- what stands on Oahu: drawn as outlines, x to the right and y up, and given thickness
px = lambda l: [((x - 745) / 433, (593 - y) / 433) for x, y in l]
K = [px([(214, 160), (360, 160), (214, 306)]), px([(214, 436), (361, 292), (361, 628), (800, 160), (1020, 160), (214, 1012)]), px([(786, 536), (1276, 1026), (1004, 1026), (654, 668)])]
C = 0.05
ONE = [[(0, -0.5 + C), (0.5, C), (0.5, 1), (0.1, 1), (-0.4, 0.5), (-0.4, -0.05), (0, 0.35)], [(0, -1), (0.5, -1), (0.5, -C), (0, -0.5 - C)]]
TWO = [[(0, 0.54), (0.19 - C, 0.54), (0.65 - C, 1), (0, 1)], [(0.65 + C, 1), (0.19 + C, 0.54), (0.84, 0.54), (0.84, 0.29), (0, -0.55), (0, -1), (1.3, -1), (1.3, -0.54), (0.71, -0.54), (1.3, 0.05), (1.3, 0.7), (1, 1)]]
def star():
    tip = [(0, 1), (1, 0), (0, -1), (-1, 0)]; out = []
    for i, (a, b) in enumerate(tip):
        c, d = tip[(i + 1) % 4]
        for t in np.arange(0, 1, 1 / 14): u = 1 - t; out.append((u * u * a + 0.26 * u * t * (a + c) + t * t * c, u * u * b + 0.26 * u * t * (b + d) + t * t * d))
    return out
def standing(kind):
    """(outline, back, front, kind of mark, corners show) for each piece, and loose lines"""
    at = lambda p, x, y, k: [(x + a * k, y + b * k) for a, b in p]
    if kind == 'star': return [(at(star(), 0, 0.5, 0.17), -0.02, 0.02, INK, False)], [[(0, 0, 0), (0, 0.34, 0)]]
    if kind == 'k': return [(at(p, 0, 1.75, 1), -0.22, 0.22, PLAIN, True) for p in K], [[(0, 0, 0), (0, 0.76, 0)]]
    out = []
    for num, x, h, mid in ((ONE, -0.31, 0.46, 0.05), (TWO, 0.31, 0.21, 0.65)):
        out.append(([(x - 0.29, 0), (x + 0.29, 0), (x + 0.29, h), (x - 0.29, h)], -0.2, 0.2, WORK, True))
        out += [(at(p, x - mid * 0.32, h + 0.32, 0.32), -0.067, 0.067, INK, True) for p in num]
    return out, []
def inside(p, x, y):
    on = np.zeros(len(x), bool)
    for (a, b), (c, d) in zip(p, p[-1:] + p[:-1]):
        if b != d: on ^= ((b > y) != (d > y)) & (x < (c - a) * (y - b) / (d - b) + a)
    return on
def solid(p, z0, z1, gap):
    """even rows of marks on the front, the back and the sides of an outline"""
    q = np.array(p); lo, hi = q.min(0), q.max(0); nx, ny = (max(int(round(v / gap)), 1) for v in hi - lo)
    x, y = (g.ravel() for g in np.meshgrid(lo[0] + (np.arange(nx) + 0.5) / nx * (hi[0] - lo[0]), lo[1] + (np.arange(ny) + 0.5) / ny * (hi[1] - lo[1]))); on = inside(p, x, y); x, y = x[on], y[on]
    P = [np.column_stack([x, y, np.full(len(x), z)]) for z in (z1, z0)]; N = [np.tile([0, 0, s], (len(x), 1)) for s in (1.0, -1.0)]
    turn = sum(a * d - c * b for (a, b), (c, d) in zip(p, p[1:] + p[:1])) > 0
    for a, b in zip(q, np.roll(q, -1, 0)):
        d = b - a; l = np.hypot(*d); n, m = max(int(round(l / gap)), 1), max(int(round((z1 - z0) / gap)), 1); u, v = (g.ravel() for g in np.meshgrid((np.arange(n) + 0.5) / n, (np.arange(m) + 0.5) / m))
        P.append(np.column_stack([a[0] + d[0] * u, a[1] + d[1] * u, z0 + (z1 - z0) * v])); N.append(np.tile(np.array([d[1], -d[0], 0]) / l * (1 if turn else -1), (len(u), 1)))
    return np.concatenate(P), np.concatenate(N)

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
    z = np.maximum(h, 0) * (land > 0.5) * 0.001 * s['ex'] / r; dy, dx = np.gradient(soft(z, 7 if s['map'] == 'oahu' else 16), step)
    def read(a, x, y): fx, fy = (x + 1.02) / step, (y + 1.02) / step; i, j = np.clip(fx.astype(int), 0, G - 2), np.clip(fy.astype(int), 0, G - 2); u, v = fx - i, fy - j; return (a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - v) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * v

    marks, lines = [], []
    def mark(p, n, size, kind): marks.append(np.column_stack([p, n, np.broadcast_to(size, len(p)), np.full(len(p), kind)]))
    def line(p, wide, order=None): d = np.hypot(p[:, 0], p[:, 1]) if order is None else np.full(len(p), order); lines.append(np.column_stack([p[:-1], p[1:], d[:-1], np.full(len(p) - 1, wide)]))

    ready = 0
    if 'model' in s or 'stand' in s:
        a = (s.get('yaw', 0) - s['look']) * rad; c, d = math.cos(a), math.sin(a)
        turn = lambda q: np.stack([q[..., 0] * c + q[..., 2] * d, -(-q[..., 0] * d + q[..., 2] * c), q[..., 1]], -1)  # to x east, y north, z up
        if 'at' in s: u = (to(s['at']) - at) / r; foot = np.array([u[0], -u[1], float(read(z, np.array([u[0]]), np.array([-u[1]]))[0])])
        else: foot = np.array([s['put'][0], -s['put'][2], s['put'][1]])
        if 'stand' in s:
            pieces, loose = standing(s['stand']); t = s['tall']
            def pile(gap):  # its marks for one distance between them
                for p, z0, z1, kind, _ in pieces:
                    q, n = solid(p, z0, z1, gap * (FINE if kind == INK else 1) / t); q = turn(q * t) + foot; edge = np.abs(n[:, 2]) < 0.5; n = turn(n)
                    if kind == INK: yield q[~edge], n[~edge], FINE, INK; yield q[edge], n[edge], 0.26, PLAIN  # solid in front, open at the sides
                    else: yield q, n, 1.0, kind
            for p, z0, z1, _, corners in pieces:
                q = np.array(p + p[:1])
                for e_ in (z0, z1): line(turn(np.column_stack([q, np.full(len(q), e_)]) * t) + foot, 1.2, 0.7)
                if corners:
                    for a_, b_ in p: line(turn(np.array([[a_, b_, z0], [a_, b_, z1]]) * t) + foot, 1.2, 0.8)
            for l in loose: line(turn(np.array(l, float) * t) + foot, 1.4, 0.6)
        else:
            tri = np.concatenate([models[k] for k in s['model']]) * s['tall']; ready = FINEST
            p, n = surface(tri, FINEST); work = turn(p) + foot, turn(n), np.median([np.partition(((p - v) ** 2).sum(1), 4)[4] for v in p[::9]]) ** 0.5
        for e in edges(tri) if 'model' in s else []: line(turn(e) + foot, 1.1, 0.15 + 0.6 * float(e[:, 1].mean()) / s['tall'])
    if s.get('loose'):
        a = rng.random(s['loose']) * math.tau; mark(np.column_stack([np.cos(a), np.sin(a), np.full(len(a), -0.1)]), np.column_stack([rng.random(len(a)) * 2 - 1, rng.random(len(a)), rng.random(len(a))]), 1.0, LOOSE)
    room = TOTAL - sum(map(len, marks)) - ready; gap = 0.012
    while True:  # as close together as there are marks for
        k = np.arange(-1 + gap / 2, 1, gap); x, y = (q.ravel() for q in np.meshgrid(k, k)); on = np.hypot(x, y) < 1 - gap * 0.3; x, y = x[on], y[on]
        round_, down = int(math.tau / gap), int(DEEP / gap)
        more = sum(len(p[0]) for p in pile(gap)) if 'stand' in s else 0
        if len(x) + round_ * down + more <= room: break
        gap += 0.0001
    if 'stand' in s:
        for p in pile(gap): mark(*p)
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

    M, L = np.concatenate(marks), np.concatenate(lines); su, cu = math.sin(s['up'] * rad), math.cos(s['up'] * rad)
    if 'half' in s: lift, half = s['lift'], s['half']
    else:  # what it takes up as it sways, and the lift that puts that in the middle
        P = np.concatenate([M[:, :3], L[:, :3]]); X_, Y_ = [], []
        for t in np.arange(-0.45, 0.46, 0.15): c, d = math.cos(s['look'] * rad + t), math.sin(s['look'] * rad + t); X_.append(np.abs(P[:, 0] * c - P[:, 1] * d).max()); y_ = (P[:, 0] * d + P[:, 1] * c) * su + P[:, 2] * cu; Y_ += [y_.min(), y_.max()]
        lift, half = (max(Y_) + min(Y_)) / 2 / cu, (max(X_) * 1.02, (max(Y_) - min(Y_)) / 2 * 1.03)
    M[:, 2] -= lift; L[:, 2] -= lift; L[:, 5] -= lift
    q = lambda v: np.clip(np.round(v * 16000), -32767, 32767).astype('<i2')
    a = np.zeros(len(M), np.dtype([('p', '<i2', 3), ('s', 'u1'), ('k', 'u1'), ('n', 'i1', 3), ('x', 'u1')])); a['p'], a['s'], a['k'], a['n'] = q(M[:, :3]), np.round(M[:, 6] * 200), M[:, 7], np.round(M[:, 3:6] * 127)
    b = np.zeros(len(L), np.dtype([('p', '<i2', 6), ('o', 'u1'), ('w', 'u1')])); b['p'], b['o'], b['w'] = q(L[:, :6]), np.round(np.clip(L[:, 6], 0, 1) * 200), np.round(L[:, 7] * 100)
    out = ROOT / f'public/v7/{name}.bin'; out.write_bytes(struct.pack('<IIfffff', len(M), len(L), gap, *half, s['up'], s['look']) + a.tobytes() + b.tobytes())
    print(f'{name}: {len(M)} marks {gap:.4f} apart, half {half[0]:.2f} {half[1]:.2f}, {len(L)} lines, {out.stat().st_size // 1024} KB', {k: int((M[:, 7] == k).sum()) for k in range(8)})

if __name__ == '__main__':
    names = sys.argv[1:] or list(PLACES); models = glb()
    for name in names: place(name, PLACES[name], models)
