import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from 'three';
import { type RegionState, terrainHeight } from '../world/terrain';
import { type AirportScene, onRunway, type PhysicalRunway } from './airportLayout';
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
const SODIUM: RGB = [1.0, 0.55, 0.22];
/** Towns, houses and lit windows: greens, as on a night-vision map (no white). */
const TOWN: RGB = [0.28, 1.0, 0.42];
const TOWN_PALE: RGB = [0.5, 1.0, 0.5];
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
 * - the region's towns, highways (Boston's), and scattered houses across the land.
 *
 * The layout follows FAA practice in spirit (spacings, colours, PAPI angles) but is
 * simplified and not to any real airport's plan.
 */
export function createGroundLights(airports: AirportScene, r: RegionState) {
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

  for (const rw of airports.runways) runwayLights(rw, add, rand);

  for (const a of airports.layouts) {
    const y = a.elevation;
    // A light that would stand on other pavement (where taxiways join, or on a runway) is left out.
    const inside = (p: { x: number; z: number }, q: { x: number; z: number; heading: number; halfLength: number; halfWidth: number }) => {
      const dx = p.x - q.x;
      const dz = p.z - q.z;
      const u = dx * Math.sin(q.heading) - dz * Math.cos(q.heading);
      const v = dx * Math.cos(q.heading) + dz * Math.sin(q.heading);
      return Math.abs(u) < q.halfLength && Math.abs(v) < q.halfWidth;
    };
    const rects = [...a.taxiways, ...a.aprons, ...a.runways.map((rw) => ({ ...rw, halfLength: rw.length / 2, halfWidth: rw.width / 2 + 4 }))];
    for (const t of a.taxiways) {
      for (let u = -t.halfLength; u <= t.halfLength; u += 50) {
        for (const side of [-1, 1]) {
          const p = onRunway(t, u, side * (t.halfWidth + 1));
          if (rects.some((q) => q !== t && inside(p, q))) continue;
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
            add(p.x, y + h, p.z, rand() < 0.7 ? TOWN : TOWN_PALE, 1.4, rand(), OMNI, 1.6);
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
    airports.runways.every((rw) => Math.hypot(x - rw.x, z - rw.z) > rw.length / 2 + 500);
  const level = r.def.waterLevel;
  const onLand = (x: number, z: number) => terrainHeight(x, z) > level + 0.5;
  for (const [lat, lon, radius, n] of r.def.towns) {
    const t = r.projection.toLocal({ lat, lon });
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const d = radius * Math.sqrt(-2 * Math.log(1 - rand() * 0.95)) * 0.6;
      const x = t.x + Math.cos(a) * d;
      const z = t.z + Math.sin(a) * d;
      if (onLand(x, z) && clearOfRunways(x, z)) onGround(x, z, rand() < 0.8 ? TOWN : TOWN_PALE, 3 + rand() * 3, 2, 1.9);
    }
  }
  // The highways between them, with streetlights.
  for (const road of r.def.highways ?? []) {
    const pts = road.map(([lat, lon]) => r.projection.toLocal({ lat, lon }));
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
  const [cx] = r.def.mesh.x;
  const [cz] = r.def.mesh.z;
  for (let i = 0; i < 1600; i++) {
    const x = cx - 46_000 + rand() * 92_000;
    const z = cz - 40_000 + rand() * 80_000;
    if (onLand(x, z) && clearOfRunways(x, z)) onGround(x, z, TOWN, 3.5, 2, 1.7);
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
