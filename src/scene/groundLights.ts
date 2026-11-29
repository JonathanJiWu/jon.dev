import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from 'three';
import { PROJECTION, terrainHeight } from '../world/terrain';
import { AIRPORT_LAYOUTS, ALL_RUNWAYS, onRunway, type PhysicalRunway } from './airportLayout';
import { FOG_DENSITY } from './environment';
import { LIGHTS_FRAG, LIGHTS_VERT } from './shaders';

/** Small deterministic PRNG (mulberry32), so every visit sees the same towns. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type RGB = readonly [number, number, number];
const WARM: RGB = [1.0, 0.72, 0.42];
const SODIUM: RGB = [1.0, 0.55, 0.22];
/** Runway and approach lights, in the night palette: a pale green where white would be. */
const WHITE: RGB = [0.62, 1.0, 0.72];
const EDGE: RGB = [0.7, 1.0, 0.66];
const GREEN: RGB = [0.3, 1.0, 0.45];
const RED: RGB = [1.0, 0.18, 0.12];
const BLUE: RGB = [0.3, 0.8, 0.75];

const OMNI = [0, 0, 0, 0] as const;
const DEG = Math.PI / 180;

/**
 * Every light on the ground, as one point cloud (one draw call):
 *
 * - runways: white edge lights, green threshold and red end lights (each seen only
 *   from its own side), a simplified MALSR approach light system with sequenced
 *   flashers on the instrument runways, REILs on the others, and a PAPI at each end
 *   (four units whose colour depends on the angle they're seen from);
 * - taxiways (blue edge lights), apron floodlights, the airport beacons, terminal windows;
 * - towns, highways, and scattered houses across Boston and its suburbs.
 *
 * The layout follows FAA practice in spirit (spacings, colours, PAPI angles) but is
 * simplified and not to any real airport's plan.
 */
export function createGroundLights() {
  const pos: number[] = [];
  const col: number[] = [];
  const size: number[] = [];
  const phase: number[] = [];
  const dir: number[] = [];
  const rand = rng(20_261_118);

  const add = (x: number, y: number, z: number, c: RGB, s: number, ph: number, d: readonly number[] = OMNI, gain = 2.2) => {
    pos.push(x, y, z);
    col.push(c[0] * gain, c[1] * gain, c[2] * gain);
    size.push(s);
    phase.push(ph);
    dir.push(d[0]!, d[1]!, d[2]!, d[3]!);
  };
  const onGround = (x: number, z: number, c: RGB, s: number, lift = 2, gain = 2.2) => add(x, terrainHeight(x, z) + lift, z, c, s, rand(), OMNI, gain);

  for (const r of ALL_RUNWAYS) runwayLights(r, add, rand);

  for (const a of AIRPORT_LAYOUTS) {
    const y = a.elevation;
    for (const t of a.taxiways) {
      for (let u = -t.halfLength; u <= t.halfLength; u += 50) {
        for (const side of [-1, 1]) {
          const p = onRunway(t, u, side * (t.halfWidth + 1));
          add(p.x, y + 0.4, p.z, BLUE, 1.5, rand(), OMNI, 1.8);
        }
      }
    }
    for (const ap of a.aprons) {
      for (const [u, v] of [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, -1], [0, 1]] as const) {
        const p = onRunway(ap, u * (ap.halfLength - 10), v * (ap.halfWidth - 6));
        add(p.x, y + 24, p.z, SODIUM, 6, rand(), OMNI, 2.6);
      }
    }
    for (const b of a.buildings) {
      if (b.kind === 'terminal') {
        // Two rows of lit windows along the airside face.
        for (let u = -b.width / 2 + 3; u <= b.width / 2 - 3; u += 4) {
          for (const h of [4, 9]) {
            if (rand() < 0.25) continue;
            const p = onRunway(b, u, -b.depth / 2 - 0.5);
            add(p.x, y + h, p.z, rand() < 0.7 ? WARM : WHITE, 1.4, rand(), OMNI, 1.6);
          }
        }
      } else if (b.kind === 'tower') {
        // The cab, and the rotating beacon on top (white and green flashes alternating).
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2;
          add(b.x + Math.cos(ang) * 5, y + b.height - 2, b.z + Math.sin(ang) * 5, [0.6, 1.0, 0.8], 1.6, rand(), OMNI, 1.4);
        }
        add(b.x, y + b.height + 5, b.z, WHITE, 6, 0, [0, 0, 0, 3], 3);
        add(b.x, y + b.height + 5, b.z, GREEN, 6, 0.5, [0, 0, 0, 3], 3);
      }
    }
  }

  // Towns and neighbourhoods: gaussian-ish clusters of windows and streetlights, sized
  // roughly by population. Real places, approximate extents.
  const clearOfRunways = (x: number, z: number) =>
    ALL_RUNWAYS.every((r) => Math.hypot(x - r.x, z - r.z) > r.length / 2 + 500);
  const onLand = (x: number, z: number) => terrainHeight(x, z) > 0.5;
  for (const [lat, lon, r, n] of TOWNS) {
    const t = PROJECTION.toLocal({ lat, lon });
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const d = r * Math.sqrt(-2 * Math.log(1 - rand() * 0.95)) * 0.6;
      const x = t.x + Math.cos(a) * d;
      const z = t.z + Math.sin(a) * d;
      if (onLand(x, z) && clearOfRunways(x, z)) onGround(x, z, rand() < 0.8 ? WARM : WHITE, 3 + rand() * 3);
    }
  }
  // The highways between them, with streetlights.
  for (const road of HIGHWAYS) {
    const pts = road.map(([lat, lon]) => PROJECTION.toLocal({ lat, lon }));
    for (let i = 0; i + 1 < pts.length; i++) {
      const p0 = pts[i]!;
      const p1 = pts[i + 1]!;
      const len = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      for (let s = 0; s < len; s += 140) {
        const x = p0.x + ((p1.x - p0.x) * s) / len + (rand() - 0.5) * 8;
        const z = p0.z + ((p1.z - p0.z) * s) / len + (rand() - 0.5) * 8;
        if (onLand(x, z) && clearOfRunways(x, z)) onGround(x, z, SODIUM, 3, 7, 1.8);
      }
    }
  }
  // Scattered houses and farms across the rest of the land.
  for (let i = 0; i < 1600; i++) {
    const x = -62_000 + rand() * 92_000;
    const z = -50_000 + rand() * 80_000;
    if (onLand(x, z) && clearOfRunways(x, z)) onGround(x, z, WARM, 3.5);
  }

  const n = size.length;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  geometry.setAttribute('size', new BufferAttribute(new Float32Array(size), 1));
  geometry.setAttribute('phase', new BufferAttribute(new Float32Array(phase), 1));
  geometry.setAttribute('dir', new BufferAttribute(new Float32Array(dir), 4));
  geometry.computeBoundingSphere();

  const material = new ShaderMaterial({
    vertexShader: LIGHTS_VERT,
    fragmentShader: LIGHTS_FRAG,
    uniforms: {
      uScale: { value: 1000 },
      uPixelRatio: { value: 1 },
      uFogDensity: { value: FOG_DENSITY },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });

  const points = new Points(geometry, material);
  points.matrixAutoUpdate = false;
  points.frustumCulled = false;
  return {
    points,
    material,
    count: n,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

type Add = (x: number, y: number, z: number, c: RGB, s: number, ph: number, d?: readonly number[], gain?: number) => void;

/** Edge, threshold/end, approach lights and PAPI for one physical runway. */
function runwayLights(r: PhysicalRunway, add: Add, rand: () => number): void {
  const half = r.length / 2;
  const hw = r.width / 2;
  const y = r.elevation;
  const fx = Math.sin(r.heading);
  const fz = -Math.cos(r.heading);

  // Edge lights every 60 m, both sides.
  for (let u = -half; u <= half + 0.1; u += 60) {
    for (const side of [-1, 1]) {
      const p = onRunway(r, u, side * (hw + 1.5));
      add(p.x, y + 0.6, p.z, EDGE, 2.2, rand());
    }
  }

  r.ends.forEach((mark, e) => {
    // End 0 lands along the runway heading (threshold at u = −half); end 1 the other way.
    const sign = e === 0 ? 1 : -1;
    const at = (d: number, s: number) => onRunway(r, sign * (d - half), sign * s);
    const toApproach = [-sign * fx, -sign * fz];
    const toRunway = [sign * fx, sign * fz];

    // Threshold (green, toward the approach) and runway end (red, toward the runway).
    for (let s = -hw - 2; s <= hw + 2.01; s += 3) {
      const p = at(-3, s);
      add(p.x, y + 0.5, p.z, GREEN, 2.4, rand(), [toApproach[0]!, toApproach[1]!, 0.3, 0]);
      add(p.x, y + 0.5, p.z, RED, 2.2, rand(), [toRunway[0]!, toRunway[1]!, 0.3, 0]);
    }

    const toward = [toApproach[0]!, toApproach[1]!, 0.15, 0] as const;
    if (mark.lighting === 'malsr') {
      // Steady light bars every 200 ft to 1,400 ft, a crossbar at 1,000 ft, then
      // sequenced flashers out to 2,400 ft that run toward the runway twice a second.
      for (let k = 1; k <= 7; k++) {
        const d = -61 * k;
        for (let s = -2; s <= 2; s++) {
          const p = at(d, s * 1.1);
          add(p.x, Math.max(terrainHeight(p.x, p.z), y) + 1.5, p.z, WHITE, 2.6, rand(), toward, 2.6);
        }
        if (k === 5) {
          for (const side of [-1, 1]) {
            for (let s = 5; s <= 14; s += 1.5) {
              const p = at(d, side * s);
              add(p.x, Math.max(terrainHeight(p.x, p.z), y) + 1.5, p.z, WHITE, 2.6, rand(), toward, 2.6);
            }
          }
        }
      }
      for (let k = 0; k < 5; k++) {
        const p = at(-732 + 61 * k, 0);
        add(p.x, Math.max(terrainHeight(p.x, p.z), y) + 2, p.z, WHITE, 4.5, k * 0.05, [toApproach[0]!, toApproach[1]!, 0.15, 1], 3);
      }
    } else {
      // Runway end identifier lights: a synchronized pair of flashers either side.
      for (const side of [-1, 1]) {
        const p = at(-2, side * (hw + 12));
        add(p.x, y + 1.5, p.z, WHITE, 4, 0, [toApproach[0]!, toApproach[1]!, 0.15, 3], 3);
      }
    }

    // PAPI: four units on the pilot's left at the aiming point. The unit nearest the
    // runway switches at 3.5°, the farthest at 2.5°: "two white, two red" on a 3° path.
    const angles = [3.5, 3.17, 2.83, 2.5];
    angles.forEach((angle, k) => {
      const p = at(300, -(hw + 15 + 9 * k));
      add(p.x, y + 1, p.z, WHITE, 3.6, angle * DEG, [toApproach[0]!, toApproach[1]!, 0.5, 2], 1);
    });
  });
}

/** [lat, lon, radius (m), lights]: Boston's neighbourhoods and the towns around it. */
const TOWNS: readonly (readonly [number, number, number, number])[] = [
  [42.357, -71.059, 1400, 700], // Downtown Boston
  [42.3503, -71.081, 900, 300], // Back Bay
  [42.3381, -71.0476, 900, 260], // South Boston
  [42.3016, -71.0676, 1500, 380], // Dorchester
  [42.3152, -71.0914, 1000, 250], // Roxbury
  [42.3097, -71.1151, 900, 200], // Jamaica Plain
  [42.375, -71.039, 700, 180], // East Boston
  [42.3782, -71.0602, 600, 150], // Charlestown
  [42.3736, -71.1097, 1500, 450], // Cambridge
  [42.3876, -71.0995, 1100, 330], // Somerville
  [42.3318, -71.1212, 1000, 250], // Brookline
  [42.3918, -71.0328, 600, 170], // Chelsea
  [42.4084, -71.0537, 700, 170], // Everett
  [42.4084, -71.012, 900, 200], // Revere
  [42.3751, -70.9828, 500, 100], // Winthrop
  [42.4251, -71.0662, 900, 220], // Malden
  [42.4184, -71.1062, 1000, 220], // Medford
  [42.2529, -71.0023, 1500, 330], // Quincy
  [42.337, -71.2092, 2000, 330], // Newton
  [42.3709, -71.1828, 800, 170], // Watertown
  [42.3765, -71.2356, 1200, 240], // Waltham
  [42.4154, -71.1565, 1000, 180], // Arlington
  [42.4473, -71.2245, 1300, 150], // Lexington
  [42.4906, -71.276, 900, 80], // Bedford
  [42.5048, -71.1956, 1100, 140], // Burlington
  [42.4793, -71.1523, 1100, 180], // Woburn
  [42.4523, -71.137, 800, 110], // Winchester
  [42.4584, -71.0662, 700, 120], // Melrose
  [42.4801, -71.0995, 700, 100], // Stoneham
  [42.4648, -71.0101, 900, 120], // Saugus
  [42.4668, -70.9495, 1300, 300], // Lynn
  [42.4709, -70.9176, 600, 80], // Swampscott
  [42.5195, -70.8967, 1100, 200], // Salem
  [42.5279, -70.9287, 1300, 200], // Peabody
  [42.5584, -70.88, 1300, 180], // Beverly
  [42.5001, -70.8578, 700, 90], // Marblehead
  [42.5751, -70.9301, 1000, 110], // Danvers
  [42.5387, -71.0479, 800, 60], // Lynnfield
  [42.5065, -71.0723, 900, 120], // Wakefield
  [42.5257, -71.0953, 900, 110], // Reading
  [42.5465, -71.1737, 1000, 90], // Wilmington
  [42.5584, -71.2689, 1300, 120], // Billerica
  [42.6107, -71.2342, 1100, 110], // Tewksbury
  [42.6583, -71.1368, 1300, 140], // Andover
  [42.6987, -71.1351, 1100, 110], // North Andover
  [42.707, -71.1631, 1100, 260], // Lawrence
  [42.7262, -71.1909, 1200, 160], // Methuen
  [42.7762, -71.0773, 1400, 200], // Haverhill
  [42.6334, -71.3162, 1500, 330], // Lowell
  [42.6704, -71.302, 1100, 110], // Dracut
  [42.5998, -71.3673, 1200, 130], // Chelmsford
  [42.6765, -71.4245, 900, 60], // Tyngsborough
  [42.7654, -71.4676, 1500, 250], // Nashua
  [42.5793, -71.4378, 1100, 80], // Westford
  [42.4604, -71.3489, 1100, 80], // Concord
  [42.4851, -71.4328, 1100, 80], // Acton
  [42.4259, -71.304, 900, 40], // Lincoln
  [42.3834, -71.4162, 1100, 70], // Sudbury
  [42.3626, -71.3614, 1000, 70], // Wayland
  [42.3667, -71.3031, 1100, 50], // Weston
  [42.2968, -71.2924, 1100, 120], // Wellesley
  [42.2809, -71.2378, 1100, 120], // Needham
  [42.2418, -71.1662, 1000, 110], // Dedham
  [42.2495, -71.0662, 1100, 100], // Milton
  [42.2079, -71.004, 1200, 120], // Braintree
  [42.2181, -70.941, 1300, 140], // Weymouth
  [42.302, -70.9078, 500, 60], // Hull
  [42.2793, -71.4162, 1500, 220], // Framingham
  [42.2834, -71.3495, 1100, 130], // Natick
];

/** Major highways as [lat, lon] polylines, simplified: I-93, Route 128/I-95, the Pike, Route 1, I-495, Route 3, Route 2. */
const HIGHWAYS: readonly (readonly (readonly [number, number])[])[] = [
  [[42.22, -71.02], [42.255, -71.03], [42.29, -71.045], [42.32, -71.056], [42.348, -71.06], [42.37, -71.064], [42.393, -71.08], [42.415, -71.1], [42.45, -71.105], [42.49, -71.112], [42.53, -71.13], [42.58, -71.16], [42.64, -71.18], [42.7, -71.195]],
  [[42.22, -71.03], [42.23, -71.16], [42.29, -71.23], [42.34, -71.26], [42.39, -71.26], [42.44, -71.25], [42.49, -71.2], [42.51, -71.15], [42.51, -71.07], [42.53, -71.03], [42.55, -70.96]],
  [[42.348, -71.06], [42.35, -71.1], [42.355, -71.15], [42.35, -71.2], [42.33, -71.25], [42.31, -71.32], [42.3, -71.4]],
  [[42.39, -71.035], [42.42, -71.015], [42.47, -71.01], [42.53, -70.99], [42.58, -70.96]],
  [[42.5, -71.5], [42.57, -71.43], [42.62, -71.33], [42.66, -71.18], [42.72, -71.13], [42.77, -71.08]],
  [[42.49, -71.2], [42.54, -71.26], [42.59, -71.33], [42.67, -71.43]],
  [[42.395, -71.14], [42.415, -71.17], [42.435, -71.26], [42.46, -71.35], [42.47, -71.43]],
];
