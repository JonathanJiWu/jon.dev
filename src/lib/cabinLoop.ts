/**
 * The cabin-pressure figure on the Read page: fly the simulation's own pressurization
 * controller (src/sim/systems.ts, the one behind the cockpit's cabin gauges) through a
 * 39-minute climb, cruise and descent, and draw what the cabin did.
 *
 * Pure functions, shared by the build (the figure's first, static drawing) and the
 * browser (redrawn as the controls change).
 */
import { TRANSPORT } from '../sim/aircraft';
import { DEFAULT_CABIN_TUNING, Systems } from '../sim/systems';

const FT = 0.3048;
const FPM = FT / 60;

export interface LoopSettings {
  /** Proportional and integral gains. */
  kp: number;
  ki: number;
  /** The schedule's rate limit, both ways [ft/min]: the cabin follows the schedule, so it can run a little past it. */
  rateFpm: number;
  /** Feedback on (PI + feedforward) or off (feedforward alone). */
  feedback: boolean;
  /** Bleed air falls to 60% from minute 17 to 24. */
  bleedDrop: boolean;
}

/** The sliders' ranges (below kp 0.2 the loop needs finer steps than the figure takes). */
export const RANGES = {
  kp: { min: 0.2, max: 3, step: 0.1 },
  ki: { min: 0, max: 1.5, step: 0.05 },
  rateFpm: { min: 300, max: 1500, step: 50 },
} as const;

export const DEFAULT_SETTINGS: Readonly<LoopSettings> = {
  kp: DEFAULT_CABIN_TUNING.kp,
  ki: DEFAULT_CABIN_TUNING.ki,
  rateFpm: 500,
  feedback: true,
  bleedDrop: true,
};

/** The disturbance window [min] and how much bleed air is left during it. */
export const BLEED_DROP = { from: 17, to: 24, left: 0.6 };
/** The profile [min]: taxi, takeoff roll, climb (1,800 ft/min), cruise, descent (1,500 ft/min), landing. */
const PROFILE = { takeoff: 1, liftoff: 1.7, top: 15, descent: 21, landing: 37, end: 39 };
const CRUISE_FT = 24_000;
const FIELD_M = 6;

export interface LoopSample {
  /** Minutes from engine start. */
  t: number;
  aircraftFt: number;
  cabinFt: number;
  referenceFt: number;
  valve: number;
}

export interface LoopResult {
  samples: LoopSample[];
  /** Highest cabin altitude [ft], steepest cabin climb [ft/min], largest miss from the schedule [ft]. */
  peakCabinFt: number;
  maxClimbFpm: number;
  maxErrorFt: number;
}

/** Aircraft altitude [m] and phase at a time [min] on the profile. */
function profileAt(min: number): { altitude: number; onGround: boolean; thrust: number; descending: boolean } {
  const P = PROFILE;
  const top = CRUISE_FT * FT;
  if (min < P.takeoff) return { altitude: FIELD_M, onGround: true, thrust: 0.1, descending: false };
  if (min < P.liftoff) return { altitude: FIELD_M, onGround: true, thrust: 0.9, descending: false };
  if (min < P.top) return { altitude: FIELD_M + ((min - P.liftoff) / (P.top - P.liftoff)) * (top - FIELD_M), onGround: false, thrust: 0.85, descending: false };
  if (min < P.descent) return { altitude: top, onGround: false, thrust: 0.6, descending: false };
  if (min < P.landing) return { altitude: top - ((min - P.descent) / (P.landing - P.descent)) * (top - FIELD_M), onGround: false, thrust: 0.2, descending: true };
  return { altitude: FIELD_M, onGround: true, thrust: 0.1, descending: true };
}

/**
 * Fly the profile with these controller settings. The cabin's mass balance is stiff
 * near a closed valve: 1/30 s steps match the cockpit's 1/120 s within a few percent
 * across the figure's slider ranges (kp from 0.2), at a quarter of the cost.
 */
export function simulateLoop(settings: LoopSettings, dt = 1 / 30, sampleEvery = 6): LoopResult {
  const rate = settings.rateFpm * FPM;
  const sys = new Systems(TRANSPORT, 8000, FIELD_M, { kp: settings.kp, ki: settings.ki, climbLimit: rate, descentLimit: rate, feedback: settings.feedback });
  const samples: LoopSample[] = [];
  let peak = -Infinity;
  let maxClimb = 0;
  let maxError = 0;
  let lastSample = -Infinity;
  let lastFt = sys.cabin.altitude / FT;
  let lastT = 0;
  const steps = Math.round((PROFILE.end * 60) / dt);
  for (let i = 0; i <= steps; i++) {
    const seconds = i * dt;
    const min = seconds / 60;
    const p = profileAt(min);
    const bleed = settings.bleedDrop && min >= BLEED_DROP.from && min < BLEED_DROP.to ? BLEED_DROP.left : 1;
    sys.update(dt, { ...p, landingElevation: FIELD_M, bleed });
    const c = sys.cabin;
    const cabinFt = c.altitude / FT;
    peak = Math.max(peak, cabinFt);
    if (!p.onGround) maxError = Math.max(maxError, Math.abs(c.altitude - c.reference) / FT);
    if (seconds - lastSample >= sampleEvery || i === steps) {
      // Climb rate over the sample interval: steady, like a cabin rate gauge.
      if (samples.length > 0) maxClimb = Math.max(maxClimb, ((cabinFt - lastFt) / (seconds - lastT)) * 60);
      lastFt = cabinFt;
      lastT = seconds;
      lastSample = seconds;
      samples.push({ t: min, aircraftFt: p.altitude / FT, cabinFt, referenceFt: c.reference / FT, valve: c.valve });
    }
  }
  return { samples, peakCabinFt: peak, maxClimbFpm: maxClimb, maxErrorFt: maxError };
}

/** The chart's frame, in SVG units. */
export const CHART = {
  width: 720,
  height: 300,
  left: 50,
  right: 676,
  altTop: 14,
  altBottom: 192,
  valveTop: 222,
  valveBottom: 270,
  minutes: PROFILE.end,
  maxFt: 25_000,
};

export const xAt = (min: number) => CHART.left + (min / CHART.minutes) * (CHART.right - CHART.left);
export const yAlt = (ft: number) => CHART.altBottom - (Math.max(0, Math.min(ft, CHART.maxFt)) / CHART.maxFt) * (CHART.altBottom - CHART.altTop);
export const yValve = (v: number) => CHART.valveBottom - Math.max(0, Math.min(v, 1)) * (CHART.valveBottom - CHART.valveTop);

function path(samples: LoopSample[], y: (s: LoopSample) => number): string {
  return samples.map((s, i) => `${i ? 'L' : 'M'}${xAt(s.t).toFixed(1)} ${y(s).toFixed(1)}`).join('');
}

export interface LoopPaths {
  aircraft: string;
  reference: string;
  cabin: string;
  valve: string;
}

export function loopPaths(r: LoopResult): LoopPaths {
  return {
    aircraft: path(r.samples, (s) => yAlt(s.aircraftFt)),
    reference: path(r.samples, (s) => yAlt(s.referenceFt)),
    cabin: path(r.samples, (s) => yAlt(s.cabinFt)),
    valve: path(r.samples, (s) => yValve(s.valve)),
  };
}

const n = (v: number) => Math.round(v).toLocaleString('en-US');

/** One line for the figure's caption (and screen readers). */
export function loopSummary(r: LoopResult): string {
  const masks = r.peakCabinFt > 10_000 ? ' Above 10,000 ft the oxygen masks would drop.' : '';
  return `Cabin peaks at ${n(r.peakCabinFt)} ft, climbs at most ${n(r.maxClimbFpm)} ft/min, and strays at most ${n(r.maxErrorFt)} ft from its schedule.${masks}`;
}
