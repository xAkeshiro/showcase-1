"""
Seattle, Tokyo and Sacramento as height maps for /v4, same recipe as oahu.py.

    python3 cities.py <tile cache dir> <earth-lands-100m map.geo.json> <out dir> [name ...]

Heights: Terrain Tiles on AWS Open Data (Terrarium, zoom 10), averaged two by
two to about 250 m a pixel, which is all these wide views can show.
Shoreline: @geo-maps/earth-lands-100m 0.6.0, (c) OpenStreetMap contributors, ODbL.
Lakes come from the heights: water is the only ground that is perfectly flat.
Needs numpy, scipy and Pillow.

Writes <name>.webp (lossless). Height in metres = R * 256 + G - 6000,
B is the distance to the shore in pixels, 128 at the waterline.
"""
import json, math, os, sys, urllib.request
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

TILES, LANDS, OUT, *ONLY = sys.argv[1:]
Z = 10
MAPS = {'seattle': (161, 355, 8, 7), 'tokyo': (904, 400, 8, 6), 'sacramento': (163, 389, 8, 6)}   # first tile, tiles across and down
n = 2 ** Z

def tile(x, y):
    p = f'{TILES}/t_{Z}_{x}_{y}.png'
    if not os.path.exists(p):
        urllib.request.urlretrieve(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png', p)
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float64)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

def half(a):
    return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4

lands = json.load(open(LANDS))
polys = [p for g in lands.get('geometries', [lands]) for p in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']])]
polys = [(np.array(p[0]), [np.array(r) for r in p[1:]]) for p in polys]

for name, (X0, Y0, W, H) in MAPS.items():
    if ONLY and name not in ONLY: continue
    h = np.block([[tile(X0 + i, Y0 + j) for i in range(W)] for j in range(H)])

    def px(a, k):
        lat = np.radians(a[:, 1])
        return np.stack([((a[:, 0] + 180) / 360 * n - X0) * 256 * k, ((1 - np.arcsinh(np.tan(lat)) / np.pi) / 2 * n - Y0) * 256 * k], 1)
    lon0, lon1 = X0 / n * 360 - 180, (X0 + W) / n * 360 - 180
    lat = lambda y: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
    lat1, lat0 = lat(Y0), lat(Y0 + H)
    K = 2
    m = Image.new('L', (W * 256 * K, H * 256 * K)); d = ImageDraw.Draw(m)
    for ring, holes in polys:
        if ring[:, 0].max() < lon0 or ring[:, 0].min() > lon1 or ring[:, 1].max() < lat0 or ring[:, 1].min() > lat1: continue
        d.polygon(px(ring, K).clip(-1e5, 1e5).ravel().tolist(), fill=255)
    land = np.asarray(m.resize((W * 256, H * 256), Image.BOX)) / 255.0

    # lakes: big patches of ground that do not rise or fall at all
    flat = (nd.maximum_filter(h, 3) - nd.minimum_filter(h, 3) < 0.05) & (h > 0.5) & (land > 0.5)
    lab, c = nd.label(flat)
    size = nd.sum(flat, lab, range(1, c + 1))
    lake = nd.binary_dilation(np.isin(lab, 1 + np.flatnonzero(size > 260)), iterations=1)
    print(name, 'lakes', int((size > 260).sum()))
    keep = np.where(lake, 0.0, land)

    h, keep = half(h), half(keep)
    soft = nd.gaussian_filter(keep, 0.6)
    on = soft > 0.5
    coast = np.clip(128 + (soft - 0.5) * 90, 0, 255)
    sea = nd.gaussian_filter(np.where(on, np.minimum(h, 0), np.minimum(h, 0)), 5)
    hill = nd.gaussian_filter(np.maximum(h, 0), 0.9)
    # plains get the finest steps and the most smoothing, for the low lines
    calm = nd.gaussian_filter(np.maximum(h, 0), 4)
    k = np.clip((calm - 60) / 140, 0, 1)
    hill = calm * (1 - k) + hill * k
    out = np.where(on, np.maximum(hill, 1), np.where(half(lake.astype(float)) > 0.3, hill, np.minimum(sea, -1)))
    step = np.where(np.abs(out) < 90, 1, np.where(np.abs(out) < 300, 3, 6))
    q = np.round((out + 6000) / step) * step
    q = q.astype(np.uint32)
    rgb = np.dstack([q >> 8, q & 255, (coast / 6).round() * 6]).astype(np.uint8)
    p = f'{OUT}/{name}.webp'
    Image.fromarray(rgb).save(p, lossless=True, quality=100, method=6)
    km = 40075.0167 * math.cos(math.radians((lat0 + lat1) / 2)) / (n * 128)
    print(name, rgb.shape, os.path.getsize(p), 'km per px', round(km, 5), 'top', out.max().round())
