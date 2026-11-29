import { type Airport, type Fix, runwayEnds } from '../sim/navdata';
import type { NavWorld } from '../sim/simulation';
import { AIRPORT_SITES, FIELD_ELEVATION, MAGNETIC_VARIATION, PROJECTION, terrainHeight } from './terrain';

/**
 * The world's navigation database: Boston Logan and Hanscom Field (real runways, from
 * OurAirports), and the en-route fixes the portfolio's sections stand for, over Boston
 * landmarks. Simulated data, not for navigation.
 */

export const AIRPORTS: readonly Airport[] = AIRPORT_SITES.map((site) => {
  const elevation = FIELD_ELEVATION[site.ident]!;
  return {
    ident: site.ident,
    name: site.name,
    x: site.x,
    z: site.z,
    elevation,
    runways: site.runways.flatMap((r) =>
      runwayEnds(site.ident, { x: r.x, z: r.z }, r.heading, r.length, r.width, elevation, MAGNETIC_VARIATION, r.idents),
    ),
  };
});

const at = (lat: number, lon: number) => PROJECTION.toLocal({ lat, lon });

/**
 * En-route fixes, from Logan toward Hanscom, each a section of the home page: a U up the
 * North Shore, west along the Merrimack Valley and back down to Hanscom. The first and
 * last fixes sit about 9 to 10 NM out on a line toward their airport, so the approach to
 * any runway joins without a reversal, whichever way the flight goes.
 */
export const ROUTE_FIXES: readonly Fix[] = [
  { ident: 'ABOUT', section: 'about', ...at(42.5387, -71.0479) }, // Lynnfield
  { ident: 'WORKS', section: 'work', ...at(42.6583, -71.1368) }, // Andover
  { ident: 'LOGBK', section: 'experience', ...at(42.6912, -71.2529) }, // Dracut
  { ident: 'TEACH', section: 'beyond', ...at(42.664, -71.3624) }, // North Chelmsford
  { ident: 'RADIO', section: 'contact', ...at(42.5917, -71.3867) }, // Chelmsford
];

export const WORLD: NavWorld = {
  airports: AIRPORTS,
  route: ROUTE_FIXES,
  variation: MAGNETIC_VARIATION,
  terrain: terrainHeight,
};
