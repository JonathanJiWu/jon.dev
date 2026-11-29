import { Vector3 } from 'three';

/**
 * The airframe's shape, shared by the exterior model and the cockpit interior so the two
 * always agree: fuselage cross-sections along the body, and the window layout (the livery
 * paints the windows from this list; the cockpit cuts its openings from the same list).
 *
 * Local axes: forward −Z, up +Y, right +X; origin at the centre of gravity.
 */

export interface Station {
  z: number;
  /** Width, height, centre height [m] and superellipse exponent (2 = ellipse). */
  w: number;
  h: number;
  cy: number;
  n: number;
}

export const STATIONS: readonly Station[] = [
  // The nose drops away ahead of the windshield, for a view of the ground over it.
  { z: -15.3, w: 0.02, h: 0.02, cy: -0.86, n: 2 },
  { z: -15.12, w: 0.95, h: 0.86, cy: -0.86, n: 2 },
  { z: -14.6, w: 2.05, h: 1.8, cy: -0.84, n: 2.1 },
  { z: -13.7, w: 3.05, h: 2.55, cy: -0.74, n: 2.2 },
  { z: -12.8, w: 3.7, h: 3.42, cy: -0.42, n: 2.3 },
  { z: -11.9, w: 4.1, h: 4.08, cy: -0.12, n: 2.4 },
  { z: -10.8, w: 4.38, h: 4.45, cy: 0, n: 2.5 },
  { z: -9.2, w: 4.5, h: 4.6, cy: 0, n: 2.6 },
  // The cabin, and the fairing on top that the wing's centre section sits in.
  { z: -6.3, w: 4.5, h: 4.6, cy: 0, n: 2.6 },
  { z: -4.8, w: 4.5, h: 4.77, cy: 0.085, n: 2.7 },
  { z: -3.4, w: 4.5, h: 4.96, cy: 0.18, n: 2.8 },
  { z: -1.6, w: 4.5, h: 5.0, cy: 0.2, n: 2.8 },
  { z: 0.4, w: 4.5, h: 4.92, cy: 0.16, n: 2.8 },
  { z: 1.7, w: 4.5, h: 4.74, cy: 0.07, n: 2.7 },
  // The ramp: from its hinge the belly sweeps up at about 22° into the tail cone.
  { z: 3.0, w: 4.5, h: 4.6, cy: 0, n: 2.6 },
  { z: 4.2, w: 4.5, h: 4.22, cy: 0.19, n: 2.65 },
  { z: 5.6, w: 4.44, h: 3.66, cy: 0.47, n: 2.7 },
  { z: 7.0, w: 4.2, h: 3.07, cy: 0.745, n: 2.7 },
  // The top line drops gently under the fin, to the tail cone below the tailplane.
  { z: 8.5, w: 3.7, h: 2.42, cy: 1.03, n: 2.6 },
  { z: 10.0, w: 3.0, h: 1.75, cy: 1.295, n: 2.5 },
  { z: 11.4, w: 2.3, h: 1.18, cy: 1.49, n: 2.4 },
  { z: 12.6, w: 1.64, h: 0.78, cy: 1.61, n: 2.3 },
  { z: 13.6, w: 1.0, h: 0.49, cy: 1.685, n: 2.2 },
  { z: 14.15, w: 0.64, h: 0.36, cy: 1.72, n: 2.1 },
  // 29.79 m from the radome: the C-130J's overall length.
  { z: 14.49, w: 0.36, h: 0.28, cy: 1.74, n: 2 },
];
export const Z0 = STATIONS[0]!.z;
export const Z1 = STATIONS[STATIONS.length - 1]!.z;

/** Stations up to this one are the nose, which the cockpit's shell is built from. */
const NOSE = 7;
/** What's blended between stations: width, the top and bottom lines, and the exponent. */
const CHANNELS: ((s: Station) => number)[] = [(s) => s.w, (s) => s.cy + s.h / 2, (s) => s.cy - s.h / 2, (s) => s.n];
/**
 * Slopes for a cubic blend between stations. The nose keeps zero slopes (a smoothstep
 * blend, the shape the cockpit was built from); aft of it they're monotone (Fritsch–Butland),
 * so the cabin's straight runs and the ramp's steady sweep stay straight and smooth.
 */
const SLOPES = CHANNELS.map((f) =>
  STATIONS.map((s, i) => {
    if (i <= NOSE) return 0;
    const a = STATIONS[i - 1]!;
    const b = STATIONS[i + 1];
    const d0 = (f(s) - f(a)) / (s.z - a.z);
    if (!b) return d0;
    const d1 = (f(b) - f(s)) / (b.z - s.z);
    if (d0 * d1 <= 0) return 0;
    const h0 = s.z - a.z;
    const h1 = b.z - s.z;
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
  }),
);

/** Ring point at angle t (0 = belly, π/2 = right, π = top, 3π/2 = left). */
export function ringPoint(s: Station, t: number, out: Vector3): Vector3 {
  const e = 2 / s.n;
  const sx = Math.sin(t);
  const cx = Math.cos(t);
  return out.set((s.w / 2) * Math.sign(sx) * Math.pow(Math.abs(sx), e), s.cy - (s.h / 2) * Math.sign(cx) * Math.pow(Math.abs(cx), e), s.z);
}

/** The cross-section at any z, smoothly interpolated between stations. */
export function stationAt(z: number): Station {
  let i = 0;
  while (i < STATIONS.length - 2 && STATIONS[i + 1]!.z < z) i++;
  const a = STATIONS[i]!;
  const b = STATIONS[i + 1]!;
  const dz = b.z - a.z;
  const t = Math.min(Math.max((z - a.z) / dz, 0), 1);
  const u = t * t * (3 - 2 * t);
  // Cubic Hermite: the smoothstep blend, plus the slope terms (zero in the nose).
  const h10 = t * (1 - t) * (1 - t);
  const h11 = t * t * (t - 1);
  const [w, top, bottom, n] = CHANNELS.map((f, c) => f(a) + (f(b) - f(a)) * u + dz * (h10 * SLOPES[c]![i]! + h11 * SLOPES[c]![i + 1]!));
  const s = { z, w: w!, h: top! - bottom!, cy: (top! + bottom!) / 2, n: n! };
  // Round off the very tips of the nose and tail cone.
  const cap = (d: number) => (d < 0.6 ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - d / 0.6, 2))) : 1);
  const k = Math.min(cap(z - Z0), cap(Z1 - z));
  s.w *= k;
  s.h *= k;
  return s;
}

/** A window: from z0 to z1 along the body, and from angle t0 to t1 around it [× π]. */
export interface WindowShape {
  z0: number;
  z1: number;
  t0: number;
  t1: number;
  /** Corner radius on the livery canvas [px]. */
  radius: number;
}

const PANES = [0.62, 0.79, 1.21, 1.38];

/**
 * The flight deck's windows. The windshield reaches far enough forward and down the nose
 * that the captain, seated at the eye point, sees about 15° below the horizon over the
 * glareshield, as in a real transport.
 */
export const WINDOWS: readonly WindowShape[] = [
  // Windshield: a wide centre pane and a side pane each side, with thin pillars between.
  ...PANES.slice(0, -1).map((t0, i) => ({ z0: -14.08, z1: -12.46, t0: t0 + 0.004, t1: PANES[i + 1]! - 0.004, radius: 4 })),
  // Side windows, two each side, then the eyebrow windows above the windshield.
  { z0: -12.4, z1: -11.5, t0: 0.53, t1: 0.67, radius: 5 },
  { z0: -11.42, z1: -10.62, t0: 0.54, t1: 0.67, radius: 5 },
  { z0: -12.4, z1: -11.5, t0: 1.33, t1: 1.47, radius: 5 },
  { z0: -11.42, z1: -10.62, t0: 1.33, t1: 1.46, radius: 5 },
  { z0: -12.4, z1: -12.02, t0: 0.84, t1: 0.97, radius: 3 },
  { z0: -12.4, z1: -12.02, t0: 1.03, t1: 1.16, radius: 3 },
];

/** Small round cabin windows, a few each side, and one in each paratroop door. */
export const CABIN_WINDOWS: readonly WindowShape[] = [
  ...[-8.4, -4.6, 0.8].flatMap((z) => [
    { z0: z - 0.18, z1: z + 0.18, t0: 0.52, t1: 0.58, radius: 12 },
    { z0: z - 0.18, z1: z + 0.18, t0: 1.42, t1: 1.48, radius: 12 },
  ]),
  { z0: 2.47, z1: 2.83, t0: 0.37, t1: 0.43, radius: 10 },
  { z0: 2.47, z1: 2.83, t0: 1.57, t1: 1.63, radius: 10 },
];

/** Where a fuselage loft maps a point to its texture: u along the body, v around it. */
export const uvOf = (z: number, t: number) => ({ u: (z - Z0) / (Z1 - Z0), v: t / (Math.PI * 2) });

export const point = new Vector3();
