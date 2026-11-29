import { afterAll, describe, expect, it } from 'vitest';
import { offset } from '../sim/navdata';
import { DEG } from '../sim/math';
import { FlightSimulation } from '../sim/simulation';
import { buildWorld } from './navdata';
import { REGION_ORDER, REGIONS, type RegionId } from './regions';
import { hasDem, region, runwayFrame, terrainHeight } from './terrain';
import { useRegion } from './test-dem';

const NM = 1852;
const FT = 0.3048;
const DESTINATIONS = REGION_ORDER.filter((id) => id !== 'BOS');

// Every destination: its ground, its airport, and a full circuit flown there.
describe.each(DESTINATIONS)('%s', (id: RegionId) => {
  it('has its elevation data, and its airport where the data puts it', async () => {
    await useRegion(id);
    expect(hasDem()).toBe(true);
    const r = region();
    expect(r.def.id).toBe(id);
    const main = r.sites[0]!;
    // The plane's origin is the airport's reference point.
    expect(Math.hypot(main.x, main.z)).toBeLessThan(3000);
    expect(main.runways.length).toBeGreaterThan(0);
  });

  it('is flat along its runways and clear on every approach', async () => {
    await useRegion(id);
    const r = region();
    const world = buildWorld(r);
    for (const site of r.sites) {
      for (const rw of site.runways) {
        for (let u = -rw.length / 2; u <= rw.length / 2; u += 200) {
          const x = rw.x + u * Math.sin(rw.heading);
          const z = rw.z - u * Math.cos(rw.heading);
          expect(Math.abs(runwayFrame(rw, x, z).u - u)).toBeLessThan(1e-6);
          expect(terrainHeight(x, z)).toBeCloseTo(r.fieldElevation[site.ident]!, 6);
        }
      }
    }
    for (const airport of world.airports) {
      for (const rw of airport.runways) {
        for (let d = 300; d <= 8 * NM; d += 400) {
          const p = offset(rw.threshold, rw.heading + Math.PI, d);
          expect(terrainHeight(p.x, p.z) - rw.elevation).toBeLessThan(0.5 * (15 + d * Math.tan(3 * DEG)) + 1);
        }
      }
    }
  });

  it('keeps its waypoint loop within reach of the fine terrain', async () => {
    await useRegion(id);
    const world = buildWorld();
    expect(world.route.map((f) => f.ident)).toEqual(['ABOUT', 'WORKS', 'LOGBK', 'STACK', 'RADIO']);
    for (const f of world.route) expect(Math.hypot(f.x, f.z)).toBeLessThan(31_000);
  });

  it('plans cleanly in the site’s weather, and flies a circuit without incident', async () => {
    await useRegion(id);
    const world = buildWorld();
    const sim = new FlightSimulation({ world });
    expect(sim.plan.warnings).toEqual([]);
    expect(sim.plan.origin.ident).toBe(REGIONS[id].airports[0]);
    expect(sim.plan.destination.ident).toBe(REGIONS[id].airports[0]);
    const phases: string[] = [sim.phase];
    let minClearance = Infinity;
    const flight = sim.flight;
    while (sim.flight === flight && sim.phase !== 'parked' && sim.time < 3600) {
      sim.step();
      if (phases[phases.length - 1] !== sim.phase) phases.push(sim.phase);
      if (sim.phase === 'cruise' || sim.phase === 'descent') minClearance = Math.min(minClearance, sim.fms.wheelHeight);
    }
    expect(sim.incidents).toBe(0);
    expect(phases).toEqual(['takeoff', 'climb', 'cruise', 'descent', 'approach', 'final', 'landing', 'parked']);
    expect(minClearance).toBeGreaterThan(900 * FT);
  });
});

afterAll(async () => {
  // Leave Boston active for any test file that runs after this one in the same worker.
  await useRegion('BOS');
});
