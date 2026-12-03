import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loopPaths, loopSummary, simulateLoop } from './cabinLoop';

describe('the cabin-pressure figure', () => {
  const base = simulateLoop(DEFAULT_SETTINGS);

  it('with the cockpit settings, holds the cabin on schedule through a bleed-air drop', () => {
    // The schedule tops out at 30% of 24,000 ft; the cabin should stay close to it.
    expect(base.peakCabinFt).toBeGreaterThan(6_500);
    expect(base.peakCabinFt).toBeLessThan(8_000);
    expect(base.maxClimbFpm).toBeLessThan(650);
    expect(base.maxErrorFt).toBeLessThan(400);
  });

  it('without feedback, the same drop lets the cabin climb past the oxygen-mask altitude', () => {
    const open = simulateLoop({ ...DEFAULT_SETTINGS, feedback: false });
    expect(open.peakCabinFt).toBeGreaterThan(10_000);
    expect(loopSummary(open)).toMatch(/oxygen masks/);
    // And without the drop, feedforward alone is close (the model knows the plant).
    const calm = simulateLoop({ ...DEFAULT_SETTINGS, feedback: false, bleedDrop: false });
    expect(calm.peakCabinFt).toBeLessThan(8_000);
  });

  it('draws four paths across the chart', () => {
    const p = loopPaths(base);
    for (const d of Object.values(p)) {
      expect(d.startsWith('M')).toBe(true);
      expect(d.split('L').length).toBeGreaterThan(200);
      expect(d).not.toMatch(/NaN/);
    }
  });
});
