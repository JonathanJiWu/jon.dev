import { describe, expect, it } from 'vitest';
import { buildTaxiPath, poseAt, speedLimit } from './taxiPath';

const P = (x: number, z: number) => ({ x, z });

describe('a taxi path', () => {
  // North 100 m, a right turn east for 100 m, then a left turn north again.
  const corners = [P(0, 0), P(0, -100), P(100, -100), P(100, -200)];
  const path = buildTaxiPath(corners, 20, 10, 4);

  it('rounds each corner into a quarter circle and keeps the rest straight', () => {
    expect(path.pieces.map((p) => Math.sign(p.k))).toEqual([0, 1, 0, -1, 0]);
    // 300 m of legs, less 2 × 20 m per corner, plus a quarter circle of radius 20 at each.
    expect(path.length).toBeCloseTo(300 - 80 + 2 * (Math.PI / 2) * 20, 6);
  });

  it('starts and ends at the route ends, pointing along it', () => {
    const a = poseAt(path, 0);
    expect([a.x, a.z, a.heading]).toEqual([0, 0, 0]);
    const b = poseAt(path, path.length);
    expect(b.x).toBeCloseTo(100, 6);
    expect(b.z).toBeCloseTo(-200, 6);
    expect(b.heading).toBeCloseTo(0, 6);
  });

  it('is continuous in position and heading, with no corner cut by more than the fillet', () => {
    let prev = poseAt(path, 0);
    for (let d = 0.5; d <= path.length; d += 0.5) {
      const p = poseAt(path, d);
      expect(Math.hypot(p.x - prev.x, p.z - prev.z)).toBeLessThan(0.5 + 1e-9);
      expect(Math.abs(Math.atan2(Math.sin(p.heading - prev.heading), Math.cos(p.heading - prev.heading)))).toBeLessThan(0.5 / 20 + 1e-9);
      prev = p;
    }
    // Midway round the first corner: (1 - cos 45°) × 20 inside both legs.
    const mid = poseAt(path, 80 + (Math.PI / 4) * 20);
    expect(mid.x).toBeCloseTo(20 * (1 - Math.SQRT1_2), 6);
    expect(mid.z).toBeCloseTo(-100 + 20 * (1 - Math.SQRT1_2), 6);
  });

  it('slows for the turns ahead and to a stop at the end', () => {
    expect(speedLimit(path, 0, 1)).toBeCloseTo(10, 6);
    expect(speedLimit(path, 80, 1)).toBeCloseTo(4, 6);
    expect(speedLimit(path, 70, 1)).toBeCloseTo(Math.sqrt(16 + 20), 6);
    expect(speedLimit(path, path.length, 1)).toBe(0);
  });

  it('shrinks the radius where a leg is too short for it', () => {
    const tight = buildTaxiPath([P(0, 0), P(0, -10), P(10, -10)], 50, 10, 4);
    const end = poseAt(tight, tight.length);
    expect(end.x).toBeCloseTo(10, 6);
    expect(end.z).toBeCloseTo(-10, 6);
    expect(tight.pieces.find((p) => p.k !== 0)!.k).toBeCloseTo(1 / 5, 6);
  });
});
