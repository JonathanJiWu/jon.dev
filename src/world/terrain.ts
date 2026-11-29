import { lerp, smoothstep } from '../sim/math';
import { AIRPORT_DATA, type AirportData } from './data/airports';
import { type Dem, demHeight } from './dem';
import { type LatLon, projection } from './geo';

/**
 * The ground, as a function of position. The flight model samples it for terrain
 * clearance and touchdown, the planner for minimum altitudes, and the renderer to build
 * the mesh, so none of them can disagree about where the hills are.
 *
 * The world is Boston: real elevation around Logan (from a compact grid, see dem.ts),
 * with flattened runway pads and approach corridors kept below half the 3° glide-path
 * height off each runway end. Coordinates are a local plane at Logan's reference point:
 * x east, z south, metres. An abstracted map for a simulation: not for navigation.
 */

/** Logan's airport reference point: the origin of the local plane. */
export const ORIGIN: LatLon = { lat: 42.3656, lon: -71.0096 };
export const PROJECTION = projection(ORIGIN);

/** Magnetic variation, east positive: about 14° W in Boston. */
export const MAGNETIC_VARIATION = (-14 * Math.PI) / 180;

export interface RunwaySite {
  /** Runway centre. */
  x: number;
  z: number;
  /** True heading of the lower-numbered end [rad]. */
  heading: number;
  length: number;
  width: number;
  /** Designators of the two ends, low end first. */
  idents?: [string, string];
}

export interface AirportSite {
  ident: string;
  name: string;
  x: number;
  z: number;
  runways: RunwaySite[];
}

/** An airport from the data, placed on the local plane. */
export function airportSite(a: AirportData, variation = MAGNETIC_VARIATION, proj = PROJECTION): AirportSite {
  const ref = proj.toLocal(a);
  return {
    ident: a.ident,
    name: a.name,
    x: ref.x,
    z: ref.z,
    runways: a.runways.map((r) => {
      if (r.le.length === 2 && r.he.length === 2) {
        const le = proj.toLocal({ lat: r.le[0], lon: r.le[1] });
        const he = proj.toLocal({ lat: r.he[0], lon: r.he[1] });
        const heading = (Math.atan2(he.x - le.x, -(he.z - le.z)) + 2 * Math.PI) % (2 * Math.PI);
        return { x: (le.x + he.x) / 2, z: (le.z + he.z) / 2, heading, length: Math.hypot(he.x - le.x, he.z - le.z), width: r.width, idents: r.ends };
      }
      // No published ends: on the reference point, along the designator's magnetic heading.
      const mag = (Number.parseInt(r.ends[0], 10) * 10 * Math.PI) / 180;
      return { x: ref.x, z: ref.z, heading: (mag + variation + 2 * Math.PI) % (2 * Math.PI), length: r.length, width: r.width, idents: r.ends };
    }),
  };
}

const HOME = ['KBOS', 'KBED'];

/** Boston Logan, and Hanscom Field in Bedford: the home flights go back and forth. */
export const AIRPORT_SITES: readonly AirportSite[] = HOME.map((id) => airportSite(AIRPORT_DATA.find((a) => a.ident === id)!));

/** Field elevation from the data [m]. */
export const FIELD_ELEVATION: Record<string, number> = Object.fromEntries(
  HOME.map((id) => [id, Math.round(AIRPORT_DATA.find((a) => a.ident === id)!.elevation)]),
);

const PAD = { halfWidth: 160, extra: 300, blend: 400 };
const CORRIDOR = { length: 16_000, halfWidth: 1500, blend: 1400 };

/** Coordinates in a runway's frame: u along the runway (toward its heading), v across [m]. */
export function runwayFrame(r: RunwaySite, x: number, z: number): { u: number; v: number } {
  const ex = Math.sin(r.heading);
  const ez = -Math.cos(r.heading);
  const dx = x - r.x;
  const dz = z - r.z;
  return { u: dx * ex + dz * ez, v: -dx * ez + dz * ex };
}

let dem: Dem | null = null;

/** Install the elevation data (main thread, terrain worker and tests each load it once). */
export function setDem(d: Dem): void {
  dem = d;
}

export function hasDem(): boolean {
  return dem !== null;
}

const TAN3 = Math.tan((3 * Math.PI) / 180);

/** Ground height above sea level at (x, z) [m]. */
export function terrainHeight(x: number, z: number): number {
  let h = dem ? demHeight(dem, x, z) : -8;
  for (const a of AIRPORT_SITES) {
    if (Math.abs(x - a.x) > 22_000 || Math.abs(z - a.z) > 22_000) continue;
    const field = FIELD_ELEVATION[a.ident]!;
    for (const r of a.runways) {
      const { u, v } = runwayFrame(r, x, z);
      const half = r.length / 2;
      const beyond = Math.abs(u) - half;
      // Approach corridors: off either end, keep the ground under half the glide path.
      if (beyond > 0 && beyond < CORRIDOR.length + CORRIDOR.blend) {
        const w =
          (1 - smoothstep(CORRIDOR.halfWidth, CORRIDOR.halfWidth + CORRIDOR.blend, Math.abs(v))) *
          (1 - smoothstep(CORRIDOR.length, CORRIDOR.length + CORRIDOR.blend, beyond));
        const cap = field + Math.min(0.45 * beyond * TAN3, 150);
        if (w > 0 && h > cap) h -= w * (h - cap);
      }
      // The runway pad itself, perfectly flat.
      const pad =
        (1 - smoothstep(half + PAD.extra, half + PAD.extra + PAD.blend, Math.abs(u))) *
        (1 - smoothstep(PAD.halfWidth, PAD.halfWidth + PAD.blend, Math.abs(v)));
      if (pad > 0) h = lerp(h, field, pad);
    }
  }
  return h;
}
