#!/usr/bin/env python3
"""Build public/data/world.bin: the globe's coastlines, large lakes and land borders, from
Natural Earth (public domain, https://www.naturalearthdata.com/):

  ne_50m_coastline.geojson, ne_50m_lakes.geojson, ne_110m_admin_0_boundary_lines_land.geojson
  (from github.com/nvkelso/natural-earth-vector, geojson/)

  python3 scripts/build-world.py <dir with the three files> public/data/world.bin

Lines are simplified (Douglas-Peucker, 0.03 deg) and quantized to int16. The file is one
zlib stream; inside: 'WLD1', then per polyline a uint8 kind (0 coast, 1 lake, 2 border), a
uint16 point count and int16 pairs (lat * 32767/90, lon * 32767/180), little-endian.
"""
import json, os, struct, sys, zlib

src, out = sys.argv[1], sys.argv[2]
TOL = 0.03

def simplify(pts, tol):
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (x0, y0), (x1, y1) = pts[a], pts[b]
        dx, dy = x1 - x0, y1 - y0
        n = (dx * dx + dy * dy) ** 0.5 or 1e-12
        best, idx = 0.0, -1
        for i in range(a + 1, b):
            x, y = pts[i]
            d = abs(dy * (x - x0) - dx * (y - y0)) / n
            if d > best:
                best, idx = d, i
        if best > tol and idx > 0:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(pts, keep) if k]

def lines_of(geom):
    t, c = geom["type"], geom["coordinates"]
    if t == "LineString":
        return [c]
    if t == "MultiLineString":
        return c
    if t == "Polygon":
        return c[:1]
    if t == "MultiPolygon":
        return [p[0] for p in c]
    return []

polylines = []
def add(file, kind, keep=lambda props: True):
    data = json.load(open(os.path.join(src, file)))
    for f in data["features"]:
        if not keep(f.get("properties") or {}):
            continue
        for line in lines_of(f["geometry"]):
            pts = simplify([(p[0], p[1]) for p in line], TOL)
            # Split at the antimeridian and into chunks of at most 65535 points.
            seg = []
            for p in pts:
                if seg and abs(p[0] - seg[-1][0]) > 180:
                    polylines.append((kind, seg)); seg = []
                seg.append(p)
                if len(seg) == 65535:
                    polylines.append((kind, seg)); seg = [p]
            if len(seg) > 1:
                polylines.append((kind, seg))

add("ne_50m_coastline.geojson", 0)
add("ne_50m_lakes.geojson", 1, lambda p: (p.get("scalerank") or 9) <= 1)
add("ne_110m_admin_0_boundary_lines_land.geojson", 2)

blob = bytearray(b"WLD1")
total = 0
for kind, pts in polylines:
    blob += struct.pack("<BH", kind, len(pts))
    for lon, lat in pts:
        blob += struct.pack("<hh", round(lat * 32767 / 90), round(max(-180, min(180, lon)) * 32767 / 180))
    total += len(pts)
packed = zlib.compress(bytes(blob), 9)
open(out, "wb").write(packed)
print(f"{len(polylines)} polylines, {total} points; raw {len(blob)} bytes, deflated {len(packed)} bytes")
