/**
 * A taxi route as a vehicle follows it: straight legs joined by circular arcs.
 *
 * A route is drawn as corner points (like taxiway centrelines on a chart); each corner is
 * rounded into an arc tangent to both legs, so the aircraft can follow the path exactly,
 * nose along it, without cutting corners or turning on the spot.
 */
import { wrapPi } from './math';
import type { Point } from './navdata';

interface Piece {
  /** Where it starts, its heading there (radians, clockwise from north), its length. */
  x: number;
  z: number;
  heading: number;
  length: number;
  /** Signed curvature: 0 for a straight leg, ±1/radius for an arc (+ turns right). */
  k: number;
  /** Distance along the whole path at its start. */
  at: number;
  /** The speed limit on it [m/s]. */
  limit: number;
}

export interface TaxiPath {
  readonly pieces: readonly Piece[];
  readonly length: number;
  /** The heading at the end of the path. */
  readonly endHeading: number;
}

export interface TaxiPose {
  x: number;
  z: number;
  heading: number;
}

const headingOf = (dx: number, dz: number) => Math.atan2(dx, -dz);

/**
 * Round a route's corners into arcs of `radius` (smaller where a leg is too short for it).
 * Straight legs carry `speed`, arcs `turnSpeed`.
 */
export function buildTaxiPath(points: readonly Point[], radius: number, speed: number, turnSpeed: number): TaxiPath {
  const pieces: Piece[] = [];
  const n = points.length;
  const legs = points.slice(1).map((b, i) => {
    const a = points[i]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    return { a, b, len, heading: headingOf(b.x - a.x, b.z - a.z) };
  });
  // How much of each leg each rounded corner takes, at both of its ends.
  const cut = new Array<number>(n).fill(0);
  const turn = new Array<number>(n).fill(0);
  const rad = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const th = wrapPi(legs[i]!.heading - legs[i - 1]!.heading);
    if (Math.abs(th) < 1e-4) continue;
    const t = Math.tan(Math.abs(th) / 2);
    const r = Math.min(radius, (0.5 * Math.min(legs[i - 1]!.len, legs[i]!.len)) / t);
    turn[i] = th;
    rad[i] = r;
    cut[i] = r * t;
  }
  let at = 0;
  const push = (p: Omit<Piece, 'at'>) => {
    if (p.length <= 1e-6) return;
    pieces.push({ ...p, at });
    at += p.length;
  };
  legs.forEach((leg, i) => {
    const dx = Math.sin(leg.heading);
    const dz = -Math.cos(leg.heading);
    const start = cut[i]!;
    const end = leg.len - cut[i + 1]!;
    push({ x: leg.a.x + dx * start, z: leg.a.z + dz * start, heading: leg.heading, length: end - start, k: 0, limit: speed });
    const th = turn[i + 1]!;
    if (th !== 0) {
      const r = rad[i + 1]!;
      push({ x: leg.a.x + dx * end, z: leg.a.z + dz * end, heading: leg.heading, length: Math.abs(th) * r, k: Math.sign(th) / r, limit: turnSpeed });
    }
  });
  return { pieces, length: at, endHeading: legs[legs.length - 1]!.heading };
}

/** Where on the path a distance along it is, and which way it points there. */
export function poseAt(path: TaxiPath, d: number, out: TaxiPose = { x: 0, z: 0, heading: 0 }): TaxiPose {
  const ps = path.pieces;
  let i = 0;
  while (i < ps.length - 1 && ps[i + 1]!.at <= d) i++;
  const p = ps[i]!;
  const s = Math.max(0, Math.min(p.length, d - p.at));
  if (p.k === 0) {
    out.x = p.x + Math.sin(p.heading) * s;
    out.z = p.z - Math.cos(p.heading) * s;
    out.heading = p.heading;
  } else {
    const h = p.heading + p.k * s;
    out.x = p.x + (Math.cos(p.heading) - Math.cos(h)) / p.k;
    out.z = p.z + (Math.sin(p.heading) - Math.sin(h)) / p.k;
    out.heading = h;
  }
  return out;
}

/**
 * The fastest speed allowed at a distance along the path: each piece's own limit, and
 * slow enough to brake (at `decel`) for every slower piece ahead and to a stop at the end.
 */
export function speedLimit(path: TaxiPath, d: number, decel: number): number {
  let v = Math.sqrt(2 * decel * Math.max(0, path.length - d));
  for (const p of path.pieces) {
    if (p.at + p.length <= d) continue;
    const gap = Math.max(0, p.at - d);
    v = Math.min(v, Math.sqrt(p.limit * p.limit + 2 * decel * gap));
  }
  return v;
}
