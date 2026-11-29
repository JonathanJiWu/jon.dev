import { Vector3 } from 'three';
import { SUN } from '../world/route';

/** Unit vector toward the sun, in the scene frame (x east, y up, z south). */
export const SUN_DIR = new Vector3(
  Math.sin(SUN.azimuth) * Math.cos(SUN.elevation),
  Math.sin(SUN.elevation),
  -Math.cos(SUN.azimuth) * Math.cos(SUN.elevation),
).normalize();

/** Exponential-squared fog: ~20% at 15 km, ~80% at 45 km; the edge of the map (90 km) vanishes. */
export const FOG_DENSITY = 2.8e-5;

/** Contour interval for the terrain shader [m]: Boston is low, so every 10 m (index lines every 50 m). */
export const CONTOUR_INTERVAL = 10;
