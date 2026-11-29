/**
 * From the round Earth to the flat local plane the simulation flies in, and back.
 *
 * Each region is a tangent plane at an origin (an airport): x east, z south, metres.
 * Within the 100 km or so a region spans, an equirectangular projection is accurate to a
 * fraction of a percent, which is plenty for an abstracted map. Long flights between
 * regions use great circles (see `greatCircle`).
 */

const DEG = Math.PI / 180;
export const EARTH_RADIUS = 6_371_000;

export interface LatLon {
  lat: number;
  lon: number;
}

export interface Projection {
  origin: LatLon;
  toLocal(p: LatLon): { x: number; z: number };
  toLatLon(x: number, z: number): LatLon;
}

export function projection(origin: LatLon): Projection {
  const mLat = 110_574;
  const mLon = 111_320 * Math.cos(origin.lat * DEG);
  return {
    origin,
    toLocal: (p) => ({ x: (p.lon - origin.lon) * mLon, z: -(p.lat - origin.lat) * mLat }),
    toLatLon: (x, z) => ({ lat: origin.lat - z / mLat, lon: origin.lon + x / mLon }),
  };
}

/** Great-circle distance [m]. */
export function gcDistance(a: LatLon, b: LatLon): number {
  const p1 = a.lat * DEG;
  const p2 = b.lat * DEG;
  const dp = p2 - p1;
  const dl = (b.lon - a.lon) * DEG;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial true course from a to b [rad, 0 = north, clockwise]. */
export function gcCourse(a: LatLon, b: LatLon): number {
  const p1 = a.lat * DEG;
  const p2 = b.lat * DEG;
  const dl = (b.lon - a.lon) * DEG;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (Math.atan2(y, x) + 2 * Math.PI) % (2 * Math.PI);
}

/** The point a fraction f of the way along the great circle from a to b. */
export function greatCircle(a: LatLon, b: LatLon, f: number): LatLon {
  const p1 = a.lat * DEG;
  const l1 = a.lon * DEG;
  const p2 = b.lat * DEG;
  const l2 = b.lon * DEG;
  const d = gcDistance(a, b) / EARTH_RADIUS;
  if (d < 1e-9) return { ...a };
  const A = Math.sin((1 - f) * d) / Math.sin(d);
  const B = Math.sin(f * d) / Math.sin(d);
  const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
  const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
  const z = A * Math.sin(p1) + B * Math.sin(p2);
  return { lat: Math.atan2(z, Math.hypot(x, y)) / DEG, lon: Math.atan2(y, x) / DEG };
}
