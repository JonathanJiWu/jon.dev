import type { Airport } from '../sim/navdata';
import type { RegionState, RunwaySite } from '../world/terrain';

/**
 * What a region's airports look like: runways (from the world data), plus taxiways, aprons
 * and buildings, which only the renderer cares about. All of it sits inside the flattened
 * runway pads (within ~380 m of each centreline), so nothing floats or sinks.
 */

/** An oriented rectangle on the ground: centre, heading of its long axis, half sizes. */
export interface GroundRect {
  x: number;
  z: number;
  heading: number;
  halfLength: number;
  halfWidth: number;
}

export interface Building {
  x: number;
  z: number;
  heading: number;
  width: number;
  depth: number;
  height: number;
  kind: 'terminal' | 'hangar' | 'tower';
}

export interface RunwayEndMark {
  /** Index into the runway atlas (designator numbers). */
  cell: number;
  ident: string;
  /** Approach lights: a simplified MALSR on instrument runways, REILs otherwise. */
  lighting: 'malsr' | 'reil';
}

export interface PhysicalRunway extends RunwaySite {
  elevation: number;
  /** The two ends: [the end of the lower-numbered heading, the reciprocal]. */
  ends: [RunwayEndMark, RunwayEndMark];
}

export interface AirportLayout {
  ident: string;
  name: string;
  x: number;
  z: number;
  elevation: number;
  runways: PhysicalRunway[];
  taxiways: GroundRect[];
  aprons: GroundRect[];
  buildings: Building[];
}

/**
 * Per runway, in the data's order: which side its parallel taxiway and apron are on (+1 =
 * right of its heading), or no taxiway at all. Logan's six runways cross each other, so
 * only the three long ones get one, and the terminal sits west of 4L/22R as at the real
 * airport; Hanscom's civil apron is north of 11/29.
 */
const SIDES: Record<string, { side: number; apron: boolean; taxiway?: boolean }[]> = {
  KBOS: [
    { side: -1, apron: true }, // 04L/22R
    { side: -1, apron: false }, // 04R/22L
    { side: 1, apron: false, taxiway: false }, // 09/27
    { side: 1, apron: false, taxiway: false }, // 14/32
    { side: 1, apron: false, taxiway: false }, // 15L/33R
    { side: -1, apron: false }, // 15R/33L
  ],
  KBED: [
    { side: 1, apron: false }, // 05/23
    { side: -1, apron: true }, // 11/29
  ],
};

/** Runways at least this long get approach light systems; shorter ones, REILs. */
const INSTRUMENT_LENGTH = 2000;

const TAXIWAY_OFFSET = 175;
const TAXIWAY_HALF_WIDTH = 11.5;

/** Point at (u along, v right of) a runway's centre. */
export function onRunway(r: { x: number; z: number; heading: number }, u: number, v: number): { x: number; z: number } {
  const fx = Math.sin(r.heading);
  const fz = -Math.cos(r.heading);
  // right = (cos h, sin h)
  return { x: r.x + fx * u + Math.cos(r.heading) * v, z: r.z + fz * u + Math.sin(r.heading) * v };
}

/** Everything the renderer draws for a region's airports. */
export interface AirportScene {
  layouts: AirportLayout[];
  runways: PhysicalRunway[];
  pavement: (GroundRect & { kind: 'taxiway' | 'apron' })[];
  /** Runway designators, one atlas cell each, in cell order. */
  designators: string[];
}

/**
 * Taxiway sides for an airport without hand-set ones: the four longest runways get a
 * parallel taxiway, on whichever side stays clear of the other runways, and the longest
 * the apron and buildings.
 */
function autoSides(runways: readonly RunwaySite[]): { side: number; apron: boolean; taxiway?: boolean }[] {
  const rank = runways.map((r, i) => ({ r, i })).sort((a, b) => b.r.length - a.r.length);
  const out = runways.map(() => ({ side: 1, apron: false, taxiway: false }));
  rank.forEach(({ r, i }, k) => {
    if (k >= 4) return;
    const clear = (side: number) =>
      runways.every((o) => {
        if (o === r) return true;
        // Sample along the would-be taxiway: no point within 110 m of another runway's centreline.
        for (let u = -r.length / 2; u <= r.length / 2; u += r.length / 8) {
          const p = onRunway(r, u, side * (TAXIWAY_OFFSET + 60));
          const q = onRunway(r, u, side * TAXIWAY_OFFSET);
          for (const t of [p, q]) {
            const dx = t.x - o.x;
            const dz = t.z - o.z;
            const along = dx * Math.sin(o.heading) - dz * Math.cos(o.heading);
            const across = dx * Math.cos(o.heading) + dz * Math.sin(o.heading);
            if (Math.abs(along) < o.length / 2 + 100 && Math.abs(across) < 110) return false;
          }
        }
        return true;
      });
    const side = clear(1) ? 1 : clear(-1) ? -1 : 0;
    if (side) out[i] = { side, apron: k === 0, taxiway: true };
  });
  return out;
}

/** A taxi route to pave: corner points from a stand to a runway (see FlightSimulation.taxiRoute). */
export interface TaxiRoute {
  ident: string;
  route: readonly { x: number; z: number }[];
}

/**
 * Pave a taxi route: each leg as a taxiway strip, run past its corners so the turns are
 * paved, and an apron around the stand it starts from.
 */
function paveRoute(route: TaxiRoute['route'], taxiways: GroundRect[], aprons: GroundRect[]): void {
  route.slice(1).forEach((b, i) => {
    const a = route[i]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 1) return;
    taxiways.push({
      x: (a.x + b.x) / 2,
      z: (a.z + b.z) / 2,
      heading: Math.atan2(b.x - a.x, -(b.z - a.z)),
      halfLength: len / 2 + TAXIWAY_HALF_WIDTH,
      halfWidth: TAXIWAY_HALF_WIDTH,
    });
  });
  // The stand: the aircraft starts there facing its first leg, the apron behind and around it.
  const [s, n] = [route[0]!, route[1]!];
  const heading = Math.atan2(n.x - s.x, -(n.z - s.z));
  aprons.push({ x: s.x - Math.sin(heading) * 8, z: s.z + Math.cos(heading) * 8, heading, halfLength: 30, halfWidth: 34 });
}

export function buildAirportScene(r: RegionState, airports: readonly Airport[], taxi: TaxiRoute | null = null): AirportScene {
  let atlasCell = 0;
  const designators: string[] = [];
  const layouts = r.sites.map((site): AirportLayout => {
    const airport = airports.find((a) => a.ident === site.ident)!;
    const elevation = r.fieldElevation[site.ident]!;
    const taxiways: GroundRect[] = [];
    const aprons: GroundRect[] = [];
    const buildings: Building[] = [];
    const sides = SIDES[site.ident] ?? autoSides(site.runways);

    const runways: PhysicalRunway[] = site.runways.map((rw, i) => {
      const { side, apron, taxiway = true } = sides[i] ?? { side: 1, apron: false };
      // The two RunwayEnds of this physical runway, matched by heading.
      const fwd = airport.runways.find((e) => Math.abs(Math.cos(e.heading - rw.heading) - 1) < 1e-6 && near(e, rw))!;
      const back = airport.runways.find((e) => Math.abs(Math.cos(e.heading - rw.heading) + 1) < 1e-6 && near(e, rw))!;
      const instrument = rw.length >= INSTRUMENT_LENGTH;
      const mark = (ident: string): RunwayEndMark => {
        designators.push(ident);
        return { cell: atlasCell++, ident, lighting: instrument ? 'malsr' : 'reil' };
      };
      const ends: [RunwayEndMark, RunwayEndMark] = [mark(fwd.ident), mark(back.ident)];

      // Parallel taxiway with a connector at each end and one in the middle.
      const half = rw.length / 2;
      if (taxiway) {
        const tw = onRunway(rw, 0, side * TAXIWAY_OFFSET);
        taxiways.push({ x: tw.x, z: tw.z, heading: rw.heading, halfLength: half, halfWidth: TAXIWAY_HALF_WIDTH });
        for (const u of [-half + 15, 0, half - 15]) {
          const c = onRunway(rw, u, (side * TAXIWAY_OFFSET) / 2);
          taxiways.push({ x: c.x, z: c.z, heading: rw.heading + Math.PI / 2, halfLength: TAXIWAY_OFFSET / 2, halfWidth: TAXIWAY_HALF_WIDTH });
        }
      }
      if (apron) {
        const ap = onRunway(rw, 0, side * (TAXIWAY_OFFSET + 75));
        aprons.push({ x: ap.x, z: ap.z, heading: rw.heading, halfLength: 230, halfWidth: 60 });
        const at = (u: number, v: number) => onRunway(rw, u, side * v);
        const t = at(-60, TAXIWAY_OFFSET + 160);
        buildings.push({ ...t, heading: rw.heading, width: 180, depth: 34, height: 13, kind: 'terminal' });
        const h = at(170, TAXIWAY_OFFSET + 165);
        buildings.push({ ...h, heading: rw.heading, width: 70, depth: 52, height: 19, kind: 'hangar' });
        const h2 = at(250, TAXIWAY_OFFSET + 165);
        buildings.push({ ...h2, heading: rw.heading, width: 70, depth: 52, height: 19, kind: 'hangar' });
        const tower = at(80, TAXIWAY_OFFSET + 150);
        buildings.push({ ...tower, heading: rw.heading, width: 9, depth: 9, height: 34, kind: 'tower' });
      }
      return { ...rw, elevation, ends };
    });
    if (taxi?.ident === site.ident) paveRoute(taxi.route, taxiways, aprons);

    return { ident: site.ident, name: site.name, x: site.x, z: site.z, elevation, runways, taxiways, aprons, buildings };
  });

  return {
    layouts,
    runways: layouts.flatMap((a) => a.runways),
    pavement: layouts.flatMap((a) => [
      ...a.taxiways.map((t) => ({ ...t, kind: 'taxiway' as const })),
      ...a.aprons.map((t) => ({ ...t, kind: 'apron' as const })),
    ]),
    designators,
  };
}

function near(e: { threshold: { x: number; z: number }; end: { x: number; z: number } }, r: RunwaySite): boolean {
  const cx = (e.threshold.x + e.end.x) / 2;
  const cz = (e.threshold.z + e.end.z) / 2;
  return Math.hypot(cx - r.x, cz - r.z) < 1;
}
