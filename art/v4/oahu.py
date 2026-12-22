"""
Oahu as a height map for /v4.

    python3 oahu.py <tile cache dir> <out dir>

Source: Terrain Tiles on AWS Open Data (Terrarium encoding, zoom 11, ~71 m a
pixel), built from USGS 3DEP / SRTM land heights and ETOPO1 sea floor.
https://registry.opendata.aws/terrain-tiles/
coast.json is the shoreline from OpenStreetMap (see coast.mjs).

Writes oahu.webp (lossless). Height in metres = R * 256 + G - 6000.
The page samples it with a smoothing filter, so whole metres are plenty.
B is the coast: distance to the shoreline in pixels, 128 at the waterline.
"""
import json, math, os, sys, urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

TILES, OUT = sys.argv[1], sys.argv[2]
Z, X0, Y0 = 11, 121, 896
W, H = 8, 6

def tile(x, y):
    p = f'{TILES}/t_{Z}_{x}_{y}.png'
    if not os.path.exists(p):
        urllib.request.urlretrieve(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png', p)
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float64)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

h = np.block([[tile(X0 + i, Y0 + j) for i in range(W)] for j in range(H)])

def blur(a, r):
    """three box passes, close to a gaussian, no scipy needed"""
    k = 2 * r + 1
    for _ in range(3):
        for ax in (0, 1):
            p = np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in (0, 1)], mode='edge')
            c = np.cumsum(p, axis=ax)
            a = (np.take(c, range(k, c.shape[ax]), axis=ax) - np.take(c, range(0, c.shape[ax] - k), axis=ax)) / k
    return a

n = 2 ** Z
def px(lon, lat):
    return ((lon + 180) / 360 * n - X0) * 256, ((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n - Y0) * 256

# drawn four times too big, then averaged down for a smooth edge
K = 4
m = Image.new('L', (W * 256 * K, H * 256 * K))
for rings in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'coast.json'))):
    ImageDraw.Draw(m).polygon([tuple(v * K for v in px(*c)) for c in rings[0]], fill=255)   # rings[1:] are lakes
m = m.resize((W * 256, H * 256), Image.BOX)
near = np.asarray(m.filter(ImageFilter.MaxFilter(7))) > 127
core = np.asarray(m.filter(ImageFilter.MinFilter(7))) > 127
land = (core | (near & (h > 0.6))).astype(float)      # the heights decide the last 200 m
soft = blur(land, 1)
keep = soft > 0.5

coast = np.clip(128 + (soft - 0.5) * 40, 0, 255)      # smooth signed edge for a crisp line
sea = blur(np.where(keep, np.minimum(h, 0), h), 9)    # the sea floor is coarse: make it calm
hill = 0.55 * h + 0.45 * blur(h, 1)
out = np.where(keep, np.maximum(hill, 1.0), np.minimum(sea, -1.0))

deep = np.where(out < -60, np.round(out / 4) * 4, out)
q = np.round(deep + 6000).astype(np.uint32)
rgb = np.dstack([q >> 8, q & 255, coast.astype(np.uint32)]).astype(np.uint8)
im = Image.fromarray(rgb)
im.save(f'{OUT}/oahu.webp', lossless=True, quality=100, method=6)
print(rgb.shape, os.path.getsize(f'{OUT}/oahu.webp'), out.max())
