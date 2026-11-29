#!/usr/bin/env python3
"""Build public/data/bos.dem: Boston's elevation grids, from the Terrain Tiles open dataset
(Mapzen / AWS Open Data, Terrarium encoding; SRTM, USGS NED, ETOPO1 and other sources).

Two steps. First each grid, around Logan's reference point on the local plane the site
uses (x east, z south, metres), with heights quantized to bytes: h = offset + step * byte.
Water at or below sea level becomes a flat -8 m; land is smoothed (SIGMA, in cells):

  SIGMA=2.2 python3 scripts/build-dem.py grid <tile_cache> <tmp>/inner 42.3656 -71.0096 \
      -55000 30000 -40000 30000 125 11 1.5 -60
  SIGMA=1 python3 scripts/build-dem.py grid <tile_cache> <tmp>/outer 42.3656 -71.0096 \
      -160000 140000 -150000 150000 1500 8 4 -120

  (args: lat0 lon0 xmin xmax zmin zmax cell zoom step offset; step and offset may be
  'auto'. WATER_LEVEL: the surface treated as water, 0 by default; Lake Michigan is 176.)

Then pack them, finest first, into the container src/world/dem.ts reads ('DEM1', a count,
then per grid a JSON header and a zlib payload, each length-prefixed):

  python3 scripts/build-dem.py pack public/data/bos.dem <tmp>/inner <tmp>/outer

Needs numpy and Pillow. Tiles are downloaded once into <tile_cache>.
"""
import json, struct, sys

if len(sys.argv) > 1 and sys.argv[1] == "pack":
    out, prefixes = sys.argv[2], sys.argv[3:]
    blob = bytearray(b"DEM1") + struct.pack("<I", len(prefixes))
    for p in prefixes:
        h = json.dumps(json.load(open(p + ".json")), separators=(",", ":")).encode()
        payload = open(p + ".bin", "rb").read()
        blob += struct.pack("<I", len(h)) + h + struct.pack("<I", len(payload)) + payload
    open(out, "wb").write(blob)
    print(f"wrote {out}: {len(blob)} bytes, {len(prefixes)} grids")
    sys.exit(0)

if len(sys.argv) < 2 or sys.argv[1] != "grid":
    sys.exit(__doc__)
sys.argv = sys.argv[1:]

import io, math, os, sys, urllib.request, zlib, json, struct
import numpy as np
from PIL import Image

tiles_dir, out_prefix = sys.argv[1], sys.argv[2]
lat0, lon0 = float(sys.argv[3]), float(sys.argv[4])
xmin, xmax, zmin, zmax, cell = (float(v) for v in sys.argv[5:10])
zoom = int(sys.argv[10])
# step and offset may be 'auto': linear bytes if the range allows 2 m steps, else square.
step_arg, offset_arg = sys.argv[11], sys.argv[12]
water_level = float(os.environ.get("WATER_LEVEL", "0"))

M_LAT = 110574.0
M_LON = 111320.0 * math.cos(math.radians(lat0))

def tile_of(lat, lon, z):
    n = 2 ** z
    x = (lon + 180.0) / 360.0 * n
    y = (1.0 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2.0 * n
    return x, y

def fetch(z, x, y):
    path = os.path.join(tiles_dir, f"{z}-{x}-{y}.png")
    if not os.path.exists(path):
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
        with urllib.request.urlopen(url, timeout=60) as r:
            open(path, "wb").write(r.read())
    im = np.asarray(Image.open(path).convert("RGB")).astype(np.float64)
    return im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768

nx = int(round((xmax - xmin) / cell)) + 1
nz = int(round((zmax - zmin) / cell)) + 1
xs = xmin + np.arange(nx) * cell
zs = zmin + np.arange(nz) * cell
lons = lon0 + xs / M_LON
lats = lat0 - zs / M_LAT
# Mosaic of the tiles covering the area
tx0, ty0 = tile_of(lats.max(), lons.min(), zoom)
tx1, ty1 = tile_of(lats.min(), lons.max(), zoom)
ix0, iy0, ix1, iy1 = int(tx0), int(ty0), int(tx1), int(ty1)
mosaic = np.zeros(((iy1 - iy0 + 1) * 256, (ix1 - ix0 + 1) * 256))
for ty in range(iy0, iy1 + 1):
    for tx in range(ix0, ix1 + 1):
        mosaic[(ty - iy0) * 256:(ty - iy0 + 1) * 256, (tx - ix0) * 256:(tx - ix0 + 1) * 256] = fetch(zoom, tx, ty)
# Some tiles have void pixels (+/-32767): fill them from the mean of their valid neighbours.
bad = (mosaic > 9000) | (mosaic < -11000)
def box(a, r=2):
    p = np.pad(a, r, mode="edge")
    c = np.pad(p.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    w = 2 * r + 1
    return c[w:, w:] - c[:-w, w:] - c[w:, :-w] + c[:-w, :-w]
for _ in range(50):
    if not bad.any():
        break
    sums, counts = box(np.where(bad, 0.0, mosaic)), box((~bad).astype(np.float64))
    fill = bad & (counts > 0)
    mosaic[fill] = sums[fill] / counts[fill]
    bad &= ~fill
# Bilinear sample at each grid point
LON, LAT = np.meshgrid(lons, lats)
n = 2 ** zoom
px = ((LON + 180.0) / 360.0 * n - ix0) * 256 - 0.5
py = ((1.0 - np.arcsinh(np.tan(np.radians(LAT))) / np.pi) / 2.0 * n - iy0) * 256 - 0.5
x0 = np.clip(np.floor(px).astype(int), 0, mosaic.shape[1] - 2)
y0 = np.clip(np.floor(py).astype(int), 0, mosaic.shape[0] - 2)
fx = np.clip(px - x0, 0, 1); fy = np.clip(py - y0, 0, 1)
h = (mosaic[y0, x0] * (1 - fx) * (1 - fy) + mosaic[y0, x0 + 1] * fx * (1 - fy)
     + mosaic[y0 + 1, x0] * (1 - fx) * fy + mosaic[y0 + 1, x0 + 1] * fx * fy)
# Water: the sea and harbor (at or below sea level) become a flat -8 m, so the shoreline
# contour is crisp. Land is smoothed (normalized convolution over land cells only) to keep
# the large shapes and drop the sensor noise, and kept at least 1 m above the sea.
sigma = float(os.environ.get("SIGMA", "2"))
water = h <= water_level + 0.3
def blur(a):
    r = int(3 * sigma) + 1
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2); k /= k.sum()
    a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, mode="edge"), k, mode="valid"), 0, a)
    return np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, mode="edge"), k, mode="valid"), 1, a)
land = (~water).astype(np.float64)
hs = blur(np.where(water, 0, h)) / np.maximum(blur(land), 1e-6)
h = np.where(water, water_level - 8.0, np.maximum(hs, water_level + 1.0))
curve = None
if step_arg == "auto":
    offset = float(np.floor(h.min()))
    span = float(h.max()) - offset
    if span / 255 <= 2.0:
        step = max(0.25, float(np.ceil(span / 255 / 0.25)) * 0.25)
    else:
        curve = "sq"
        step = span * 1.0005 / (255 * 255)
else:
    step, offset = float(step_arg), float(offset_arg)
if curve == "sq":
    q = np.clip(np.round(np.sqrt(np.maximum(h - offset, 0) / step)), 0, 255).astype(np.uint8)
else:
    q = np.clip(np.round((h - offset) / step), 0, 255).astype(np.uint8)
print(f"grid {nx}x{nz} cell {cell} m; height {h.min():.1f}..{h.max():.1f} m; tiles {(ix1-ix0+1)*(iy1-iy0+1)}; step {step:.4g} {curve or 'linear'}")
header = dict(x0=xmin, z0=zmin, cell=cell, nx=nx, nz=nz, step=step, offset=offset)
if curve:
    header["curve"] = curve
raw = q.tobytes()
packed = zlib.compress(raw, 9)
print(f"raw {len(raw)} bytes, deflated {len(packed)} bytes")
json.dump(header, open(out_prefix + ".json", "w"))
open(out_prefix + ".bin", "wb").write(packed)
# A quick look: contours every 10 m, the shoreline brighter
img = np.zeros((nz, nx, 3), np.uint8)
lines = (np.abs(((h / 15.0) + 0.5) % 1.0 - 0.5) < 0.06)
img[lines] = (40, 160, 80)
img[water] = (4, 20, 24)
Image.fromarray(img).save(out_prefix + "-preview.png")
