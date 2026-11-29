import { describe, expect, it } from 'vitest';
import { offset } from '../sim/navdata';
import { AIRPORTS, ROUTE_FIXES } from './navdata';
import { region, runwayFrame, terrainHeight } from './terrain';

const { sites: AIRPORT_SITES, fieldElevation: FIELD_ELEVATION, projection: PROJECTION } = region();

const NM = 1852;

describe('terrain', () => {
  it('is a pure function of position', () => {
    for (const [x, z] of [[0, 0], [1234.5, -987.25], [-15_000, 9000]] as const) {
      expect(terrainHeight(x, z)).toBe(terrainHeight(x, z));
    }
  });

  it('is flat at field elevation along every runway', () => {
    for (const site of AIRPORT_SITES) {
      for (const r of site.runways) {
        for (let u = -r.length / 2; u <= r.length / 2; u += 100) {
          for (const v of [-r.width, 0, r.width]) {
            const x = r.x + u * Math.sin(r.heading) - v * Math.cos(r.heading);
            const z = r.z - u * Math.cos(r.heading) - v * Math.sin(r.heading);
            expect(Math.abs(runwayFrame(r, x, z).u - u)).toBeLessThan(1e-9);
            expect(terrainHeight(x, z)).toBeCloseTo(FIELD_ELEVATION[site.ident]!, 6);
          }
        }
      }
    }
  });

  it('keeps every approach path clear: under half the 3° glide path, out to 8 NM', () => {
    for (const airport of AIRPORTS) {
      for (const rw of airport.runways) {
        for (let d = 300; d <= 8 * NM; d += 250) {
          const p = offset(rw.threshold, rw.heading + Math.PI, d);
          const glide = 15 + d * Math.tan((3 * Math.PI) / 180);
          expect(terrainHeight(p.x, p.z) - rw.elevation).toBeLessThan(0.5 * glide + 1);
        }
      }
    }
  });

  it('leaves the route fixes far below the cruise altitudes', () => {
    for (const fix of ROUTE_FIXES) {
      let highest = -Infinity;
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 16) {
        highest = Math.max(highest, terrainHeight(fix.x + 2500 * Math.sin(a), fix.z - 2500 * Math.cos(a)));
      }
      expect(3000 * 0.3048 - highest).toBeGreaterThan(300);
    }
  });

  it('puts Logan by the water: the harbor is sea, downtown and Cambridge are low land', () => {
    const harbor = PROJECTION.toLocal({ lat: 42.3505, lon: -71.0333 });
    expect(terrainHeight(harbor.x, harbor.z)).toBeLessThan(0);
    for (const p of [{ lat: 42.3601, lon: -71.0942 }, { lat: 42.3967, lon: -71.1223 }]) {
      const q = PROJECTION.toLocal(p);
      const h = terrainHeight(q.x, q.z);
      expect(h).toBeGreaterThan(0);
      expect(h).toBeLessThan(80);
    }
  });

  it('places the airports where the charts do', () => {
    const bed = AIRPORT_SITES.find((a) => a.ident === 'KBED')!;
    // Hanscom is about 26 km west-northwest of Logan.
    expect(Math.hypot(bed.x, bed.z) / 1000).toBeGreaterThan(24);
    expect(Math.hypot(bed.x, bed.z) / 1000).toBeLessThan(28);
    expect(bed.x).toBeLessThan(0);
    expect(bed.z).toBeLessThan(0);
    const logan = AIRPORTS.find((a) => a.ident === 'KBOS')!;
    expect(logan.runways.map((r) => r.ident)).toContain('33L');
  });
});
