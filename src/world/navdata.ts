import { type Airport, type Fix, runwayEnds } from '../sim/navdata';
import type { NavWorld } from '../sim/simulation';
import { type LoopSpec, SECTION_FIXES } from './regions';
import { region, type RegionState, terrainHeight } from './terrain';

/**
 * A region's navigation database: its airports (real runways, from OurAirports) and the
 * en-route fixes the portfolio's sections stand for. Simulated data, not for navigation.
 */

const NM = 1852;
const DEG = Math.PI / 180;

/** The waypoint loop around an airport (see LoopSpec): distance [NM] and angle off the first radial [deg]. */
const LOOP: readonly (readonly [number, number])[] = [
  [9, 0],
  [14, 30],
  [16, 90],
  [14, 150],
  [9, 180],
];

export function loopFixes(center: { x: number; z: number }, spec: LoopSpec): Fix[] {
  return SECTION_FIXES.map((s, i) => {
    const [d, a] = LOOP[i]!;
    const b = (spec.bearing + spec.turn * a) * DEG;
    return { ident: s.ident, section: s.section, x: center.x + Math.sin(b) * d * NM, z: center.z - Math.cos(b) * d * NM };
  });
}

export function regionAirports(r: RegionState): Airport[] {
  return r.sites.map((site) => {
    const elevation = r.fieldElevation[site.ident]!;
    return {
      ident: site.ident,
      name: site.name,
      x: site.x,
      z: site.z,
      elevation,
      runways: site.runways.flatMap((rw) =>
        runwayEnds(site.ident, { x: rw.x, z: rw.z }, rw.heading, rw.length, rw.width, elevation, r.variation, rw.idents),
      ),
    };
  });
}

export function regionFixes(r: RegionState): Fix[] {
  const route = r.def.route;
  if (Array.isArray(route)) return route.map((f) => ({ ident: f.ident, section: f.section, ...r.projection.toLocal(f) }));
  const main = r.sites[0]!;
  return loopFixes(main, route as LoopSpec);
}

/** The world a flight is planned and flown in: the active region unless another is given. */
export function buildWorld(r: RegionState = region()): NavWorld {
  return { airports: regionAirports(r), route: regionFixes(r), variation: r.variation, terrain: terrainHeight };
}

/**
 * Boston (the default region), built once: the page's flight plan is rendered from it, and
 * the tests fly it. The scene builds the world of whichever region it is in.
 */
export const WORLD: NavWorld = buildWorld();
export const AIRPORTS: readonly Airport[] = WORLD.airports;
export const ROUTE_FIXES: readonly Fix[] = WORLD.route;
