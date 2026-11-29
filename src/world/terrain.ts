import { lerp, smoothstep } from '../sim/math';
import { AIRPORT_DATA, type AirportData } from './data/airports';
import { type Dem, demHeight } from './dem';
import { projection as projection_, type Projection } from './geo';
import { REGIONS, type RegionDef } from './regions';

/**
 * The ground, as a function of position. The flight model samples it for terrain
 * clearance and touchdown, the planner for minimum altitudes, and the renderer to build
 * the mesh, so none of them can disagree about where the hills are.
 *
 * The ground is the active region's (see regions.ts): real elevation around its airports
 * (from a compact grid, see dem.ts), with flattened runway pads and approach corridors
 * kept below half the 3° glide-path height off each runway end. Coordinates are a local
 * plane at the region's origin: x east, z south, metres. An abstracted map for a
 * simulation: not for navigation.
 */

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
export function airportSite(a: AirportData, variation: number, proj: Projection): AirportSite {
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

/** A region made ready to fly: its plane, airports and field elevations. */
export interface RegionState {
  def: RegionDef;
  projection: Projection;
  /** Magnetic variation [rad], east positive. */
  variation: number;
  sites: AirportSite[];
  /** Field elevation of each airport [m, rounded]. */
  fieldElevation: Record<string, number>;
}

export function regionState(def: RegionDef): RegionState {
  const projection = projection_(def.origin);
  const variation = (def.variation * Math.PI) / 180;
  const data = def.airports.map((id) => {
    const a = AIRPORT_DATA.find((d) => d.ident === id);
    if (!a) throw new Error(`No airport data for ${id}`);
    return a;
  });
  return {
    def,
    projection,
    variation,
    sites: data.map((a) => airportSite(a, variation, projection)),
    fieldElevation: Object.fromEntries(data.map((a) => [a.ident, Math.round(a.elevation)])),
  };
}

let state: RegionState = regionState(REGIONS.BOS);
let dem: Dem | null = null;

/** The region being flown (Boston until another is chosen). */
export function region(): RegionState {
  return state;
}

/**
 * Make a region the active one, with its elevation data (or none: flat ground). The main
 * thread, the terrain worker and the tests each do this for themselves.
 */
export function setRegion(def: RegionDef, d: Dem | null): void {
  state = regionState(def);
  dem = d;
}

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

export function hasDem(): boolean {
  return dem !== null;
}

const TAN3 = Math.tan((3 * Math.PI) / 180);

/** Ground height above sea level at (x, z) [m]. */
export function terrainHeight(x: number, z: number): number {
  const water = state.def.waterLevel - 8;
  let h = dem ? demHeight(dem, x, z, water) : water;
  for (const a of state.sites) {
    if (Math.abs(x - a.x) > 22_000 || Math.abs(z - a.z) > 22_000) continue;
    const field = state.fieldElevation[a.ident]!;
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
