import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  type Quaternion,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  type Texture,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { RenderState } from '../sim/simulation';
import { CABIN_WINDOWS, ringPoint, type Station, stationAt, uvOf, WINDOWS, Z0, Z1 } from './airframe';

/*
 * A Lockheed Martin KC-130J Super Hercules, modelled in code (no asset to load) after the
 * flight manual's three-view: a lofted fuselage with the wing fairing, main gear sponsons and
 * the upswept ramp, and a painted livery; a high, cambered wing with real airfoil sections;
 * four AE2100D3 nacelles with six-blade scimitar propellers; external tanks and refuelling
 * pods; flaps, ailerons, elevators and rudder that move with the simulation; gear that
 * retracts; and working lights.
 *
 * Full scale, in metres: span 40.41, length 29.79, height 11.94 to the fin tip on the
 * wheels, tailplane span 16.05, 2.5° dihedral, propellers 4.11 across.
 *
 * Local axes: forward −Z, up +Y, right +X; the origin is the centre of gravity, 3.2 m
 * above the wheels' contact point with the gear down (the flight model's gear height).
 */

// ---------------------------------------------------------------------------
// Fuselage: superellipse cross-sections lofted along the body (shape in airframe.ts)

export function fuselageGeometry(z0 = Z0, z1 = Z1, rings = 72, around = 40, inset = 0): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const p = new Vector3();
  const full = z0 === Z0 && z1 === Z1;
  for (let i = 0; i <= rings; i++) {
    // Denser rings at the nose and tail, where the shape changes fastest.
    const s = i / rings;
    const k = full ? 0.5 - 0.5 * Math.cos(Math.PI * s) : s;
    const z = z0 + (z1 - z0) * (full ? 0.35 * s + 0.65 * k : s);
    const st = stationAt(z);
    st.w = Math.max(st.w - 2 * inset, 0.01);
    st.h = Math.max(st.h - 2 * inset, 0.01);
    for (let j = 0; j <= around; j++) {
      const t = (j / around) * Math.PI * 2;
      ringPoint(st, t, p);
      pos.push(p.x, p.y, p.z);
      const q = uvOf(z, t);
      uv.push(q.u, q.v);
    }
  }
  const index: number[] = [];
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * (around + 1) + j;
      const b = a + around + 1;
      // Outward-facing: rings run nose → tail, angle belly → right → top.
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  // The ring's first and last points are the same place on the belly: give them one normal,
  // so no seam shows along it. The rings at the very tips point straight ahead and astern.
  const normals = g.getAttribute('normal') as BufferAttribute;
  const n = new Vector3();
  const m = new Vector3();
  for (let i = 0; i <= rings; i++) {
    const a = i * (around + 1);
    const b = a + around;
    n.fromBufferAttribute(normals, a).add(m.fromBufferAttribute(normals, b)).normalize();
    if (full && i === 0) n.set(0, 0, -1);
    if (full && i === rings) n.set(0, 0, 1);
    for (let j = 0; j <= around; j++) {
      if (j === 0 || j === around || (full && (i === 0 || i === rings))) normals.setXYZ(a + j, n.x, n.y, n.z);
    }
  }
  return g;
}

/** The airframe's paint: one grey for the fuselage, wings, tail and nacelles. */
const PAINT = '#86908b';

/** The livery, painted on a canvas: u runs nose → tail, v around from the belly. */
function liveryTextures(): { map: Texture; rough: Texture } {
  const W = 2048;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const r = document.createElement('canvas');
  r.width = W;
  r.height = H;
  const rg = r.getContext('2d')!;
  const X = (z: number) => ((z - Z0) / (Z1 - Z0)) * W;
  // v = t/2π from the belly; flipY puts v = 0 at the canvas bottom.
  const Y = (t: number) => (1 - t / (Math.PI * 2)) * H;
  const T = Math.PI;

  // Base: the airframe's grey all over, as on a C-130J.
  g.fillStyle = PAINT;
  g.fillRect(0, 0, W, H);
  rg.fillStyle = '#7f7f7f';
  rg.fillRect(0, 0, W, H);

  // Anti-glare panel: a matte dark band across the nose just under the windshield, its
  // forward edge curving in toward the centreline.
  for (const [ctx, color] of [[g, '#3a413e'], [rg, '#d8d8d8']] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(X(-14.06), Y(0.63 * T));
    ctx.lineTo(X(-14.06), Y(1.37 * T));
    ctx.quadraticCurveTo(X(-14.3), Y(1.34 * T), X(-14.4), Y(1.18 * T));
    ctx.quadraticCurveTo(X(-14.46), Y(T), X(-14.4), Y(0.82 * T));
    ctx.quadraticCurveTo(X(-14.3), Y(0.66 * T), X(-14.06), Y(0.63 * T));
    ctx.fill();
  }

  // Windows: dark, glossy glass (low roughness), from the shared layout.
  for (const w of [...WINDOWS, ...CABIN_WINDOWS]) {
    for (const [ctx, color] of [[g, '#0b1016'], [rg, '#101010']] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(X(w.z0), Y(w.t1 * T), X(w.z1) - X(w.z0), Y(w.t0 * T) - Y(w.t1 * T), w.radius);
      ctx.fill();
    }
  }

  // Panel lines: the crew door (left, forward), the paratroop doors behind the sponsons,
  // the ramp and the cargo door above it under the tail, and a few access panels.
  g.strokeStyle = 'rgba(40, 46, 56, 0.55)';
  g.lineWidth = 2;
  const panel = (z0: number, z1: number, t0: number, t1: number) => g.strokeRect(X(z0), Y(t1 * T), X(z1) - X(z0), Y(t0 * T) - Y(t1 * T));
  panel(-10.25, -9.3, 1.45, 1.68);
  panel(2.15, 3.1, 0.19, 0.47);
  panel(2.15, 3.1, 1.53, 1.81);
  for (const [z0, z1] of [[3.05, 6.7], [6.8, 11.4]] as const) {
    // Across the belly, where t wraps from 2π back to 0.
    panel(z0, z1, 0, 0.19);
    panel(z0, z1, 1.81, 2);
  }
  for (const z of [-7.9, -6.6, 4.4]) {
    g.beginPath();
    g.moveTo(X(z), Y(0.2 * T));
    g.lineTo(X(z), Y(0.33 * T));
    g.stroke();
  }

  // A fictional registration on the tail cone, in a darker grey.
  g.fillStyle = '#4a524e';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  // Seen from outside, the right side runs tail → nose left to right (mirror the text),
  // and the left side runs top → bottom down the canvas (flip it).
  const title = (text: string, z: number, t: number, side: 'right' | 'left') => {
    g.save();
    g.translate(X(z), Y(t * T));
    if (side === 'right') g.scale(-1, 1);
    else g.scale(1, -1);
    g.fillText(text, 0, 0);
    g.restore();
  };
  g.font = '700 22px "B612 Mono", monospace';
  title('JW-001', 6.4, 0.6, 'right');
  title('JW-001', 6.4, 1.4, 'left');

  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const rough = new CanvasTexture(r);
  return { map, rough };
}

// ---------------------------------------------------------------------------
// Lifting surfaces: airfoil sections lofted along the span

/** NACA 4-digit camber line and thickness at chord fraction x. */
function naca(x: number, thickness: number, camber: number, camberPos = 0.4): { yc: number; yt: number; theta: number } {
  const yt = 5 * thickness * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const p = camberPos;
  const yc = x < p ? (camber / (p * p)) * (2 * p * x - x * x) : (camber / ((1 - p) * (1 - p))) * (1 - 2 * p + 2 * p * x - x * x);
  const dyc = x < p ? ((2 * camber) / (p * p)) * (p - x) : ((2 * camber) / ((1 - p) * (1 - p))) * (p - x);
  return { yc, yt, theta: Math.atan(dyc) };
}

interface Section {
  /** Leading edge position [m]. */
  le: Vector3;
  chord: number;
  /** Thickness ratio and camber (fractions of chord); twist [rad, + nose up]. */
  thickness: number;
  camber: number;
  twist: number;
}

/**
 * A closed loft of the airfoil between chord fractions [x0, x1] (0 = LE, 1 = TE), so the
 * same sections can make a wing box and the control surfaces behind it. `vertical`
 * builds a fin (span along +y, thickness along x).
 */
function loft(sections: Section[], x0: number, x1: number, vertical = false, samples = 14, boots = 0): BufferGeometry {
  const xs: number[] = [];
  for (let i = 0; i <= samples; i++) {
    const s = i / samples;
    // Cosine spacing: dense at the leading edge.
    xs.push(x0 + (x1 - x0) * (x0 === 0 ? 0.5 - 0.5 * Math.cos(Math.PI * s) : s));
  }
  // Loop: upper surface TE→LE, then lower surface LE→TE.
  const loop: { x: number; upper: boolean }[] = [...xs.slice().reverse().map((x) => ({ x, upper: true })), ...xs.slice(x0 === 0 ? 1 : 0).map((x) => ({ x, upper: false }))];
  const m = loop.length;
  const pos: number[] = [];
  const col: number[] = [];
  const p = new Vector3();
  for (const s of sections) {
    const ct = Math.cos(s.twist);
    const stw = Math.sin(s.twist);
    for (const pt of loop) {
      const { yc, yt, theta } = naca(Math.max(pt.x, 1e-4), s.thickness, s.camber);
      const sign = pt.upper ? 1 : -1;
      const xc = pt.x - sign * yt * Math.sin(theta);
      const yv = yc + sign * yt * Math.cos(theta);
      // Chord along +z (aft), thickness along +y (or +x for a fin); twist about the span.
      const along = xc * s.chord;
      const across = yv * s.chord;
      const za = along * ct + across * stw;
      const ya = -along * stw + across * ct;
      if (vertical) p.set(s.le.x + ya, s.le.y, s.le.z + za);
      else p.set(s.le.x, s.le.y + ya, s.le.z + za);
      pos.push(p.x, p.y, p.z);
      // Leading edges: a darker band along the first few percent of the chord.
      const dark = boots > 0 && pt.x < boots;
      col.push(dark ? 0.22 : 1, dark ? 0.23 : 1, dark ? 0.26 : 1);
    }
  }
  const index: number[] = [];
  const n = sections.length;
  for (let k = 0; k + 1 < n; k++) {
    for (let j = 0; j + 1 < m; j++) {
      const a = k * m + j;
      const b = a + m;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  // Close the trailing (or hinge) face and both ends with fans, flat-shaded.
  const g0 = new BufferGeometry();
  g0.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g0.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g0.setIndex(index);
  g0.computeVertexNormals();
  const caps: BufferGeometry[] = [g0.toNonIndexed()];
  const capTris: number[] = [];
  const at = (k: number, j: number) => [pos[(k * m + j) * 3]!, pos[(k * m + j) * 3 + 1]!, pos[(k * m + j) * 3 + 2]!];
  for (const k of [0, n - 1]) {
    for (let j = 1; j + 1 < m; j++) capTris.push(...at(k, 0), ...at(k, j), ...at(k, j + 1));
  }
  for (let k = 0; k + 1 < n; k++) capTris.push(...at(k, m - 1), ...at(k + 1, m - 1), ...at(k, 0), ...at(k, 0), ...at(k + 1, m - 1), ...at(k + 1, 0));
  const cap = new BufferGeometry();
  cap.setAttribute('position', new BufferAttribute(new Float32Array(capTris), 3));
  cap.setAttribute('color', new BufferAttribute(new Float32Array(capTris.length).fill(1), 3));
  cap.computeVertexNormals();
  caps.push(cap);
  const out = mergeGeometries(caps)!;
  for (const c of caps) c.dispose();
  g0.dispose();
  return out;
}

/** Mirror a geometry across the YZ plane (left ↔ right), keeping faces outward. */
function mirrored(g: BufferGeometry): BufferGeometry {
  const m = g.clone();
  m.scale(-1, 1, 1);
  const idx = m.getIndex();
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      const b = idx.getX(i + 1);
      idx.setX(i + 1, idx.getX(i + 2));
      idx.setX(i + 2, b);
    }
  } else {
    for (const name of Object.keys(m.attributes)) {
      const a = m.getAttribute(name) as BufferAttribute;
      for (let i = 0; i < a.count; i += 3) {
        for (let c = 0; c < a.itemSize; c++) {
          const t = a.getComponent(i + 1, c);
          a.setComponent(i + 1, c, a.getComponent(i + 2, c));
          a.setComponent(i + 2, c, t);
        }
      }
    }
  }
  m.computeVertexNormals();
  return m;
}

/** The section a fraction t of the way from a to b. */
function lerpSection(a: Section, b: Section, t: number): Section {
  return {
    le: a.le.clone().lerp(b.le, t),
    chord: a.chord + (b.chord - a.chord) * t,
    thickness: a.thickness + (b.thickness - a.thickness) * t,
    camber: a.camber + (b.camber - a.camber) * t,
    twist: a.twist + (b.twist - a.twist) * t,
  };
}

/** Sections of a straight-tapered panel between root and tip. */
function taper(root: Section, tip: Section, count: number): Section[] {
  return span(root, tip, 0, 1, count);
}

/** A sub-span of a panel's sections, from span fraction s0 to s1. */
function span(root: Section, tip: Section, s0: number, s1: number, count = 3): Section[] {
  return Array.from({ length: count }, (_, i) => lerpSection(root, tip, s0 + ((s1 - s0) * i) / (count - 1)));
}

/** A control surface: the panel's chord from `hinge` back, pivoting on its hinge line. */
function surface(root: Section, tip: Section, s0: number, s1: number, hinge: number, vertical = false) {
  const secs = span(root, tip, s0, s1, 3);
  const geo = loft(secs, hinge, 1, vertical, 6);
  // Hinge axis through the hinge points at both ends of the surface.
  const hp = (s: Section) => {
    const { yc } = naca(hinge, s.thickness, s.camber);
    const along = hinge * s.chord;
    const across = yc * s.chord;
    const z = along * Math.cos(s.twist) + across * Math.sin(s.twist);
    const y = -along * Math.sin(s.twist) + across * Math.cos(s.twist);
    return vertical ? new Vector3(s.le.x + y, s.le.y, s.le.z + z) : new Vector3(s.le.x, s.le.y + y, s.le.z + z);
  };
  const a = hp(secs[0]!);
  const b = hp(secs[secs.length - 1]!);
  geo.translate(-a.x, -a.y, -a.z);
  return { geo, pivot: a, axis: b.sub(a).normalize() };
}

// ---------------------------------------------------------------------------
// Bodies: nacelles, sponsons, tanks and pods

/** Monotone cubic through (xs, ys): smooth, without overshooting between the keys. */
function pchip(xs: readonly number[], ys: readonly number[]): (x: number) => number {
  const n = xs.length;
  const d = xs.slice(0, -1).map((x, i) => (ys[i + 1]! - ys[i]!) / (xs[i + 1]! - x));
  const m = xs.map((x, i) => {
    if (i === 0) return d[0]!;
    if (i === n - 1) return d[n - 2]!;
    const d0 = d[i - 1]!;
    const d1 = d[i]!;
    if (d0 * d1 <= 0) return 0;
    const h0 = x - xs[i - 1]!;
    const h1 = xs[i + 1]! - x;
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
  });
  return (x) => {
    let i = 0;
    while (i < n - 2 && xs[i + 1]! < x) i++;
    const h = xs[i + 1]! - xs[i]!;
    const t = Math.min(Math.max((x - xs[i]!) / h, 0), 1);
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i]! + (t3 - 2 * t2 + t) * h * m[i]! + (3 * t2 - 2 * t3) * ys[i + 1]! + (t3 - t2) * h * m[i + 1]!;
  };
}

/** A superellipse cross-section of a body, from its top and bottom lines. */
interface Ring {
  z: number;
  w: number;
  top: number;
  bottom: number;
  n: number;
}

/** Rings through key sections, blended smoothly, with `between` more in each gap. */
function smoothRings(keys: readonly Ring[], between: number): Ring[] {
  const zs = keys.map((k) => k.z);
  const [w, top, bottom, n] = (['w', 'top', 'bottom', 'n'] as const).map((c) => pchip(zs, keys.map((k) => k[c])));
  const out: Ring[] = [];
  for (let i = 0; i + 1 < keys.length; i++) {
    for (let j = 0; j <= between; j++) {
      const z = zs[i]! + ((zs[i + 1]! - zs[i]!) * j) / (between + 1);
      out.push({ z, w: w!(z), top: top!(z), bottom: bottom!(z), n: n!(z) });
    }
  }
  out.push(keys[keys.length - 1]!);
  return out;
}

/** A closed body lofted through superellipse rings around x = 0, like the fuselage. */
function body(rings: readonly Ring[], around: number): BufferGeometry {
  const pos: number[] = [];
  const p = new Vector3();
  for (const r of rings) {
    const st: Station = { z: r.z, w: r.w, h: r.top - r.bottom, cy: (r.top + r.bottom) / 2, n: r.n };
    for (let j = 0; j < around; j++) {
      ringPoint(st, (j / around) * Math.PI * 2, p);
      pos.push(p.x, p.y, p.z);
    }
  }
  const first = rings[0]!;
  const last = rings[rings.length - 1]!;
  const nose = rings.length * around;
  pos.push(0, (first.top + first.bottom) / 2, first.z, 0, (last.top + last.bottom) / 2, last.z);
  const index: number[] = [];
  const o = (rings.length - 1) * around;
  for (let j = 0; j < around; j++) {
    const j1 = (j + 1) % around;
    for (let i = 0; i + 1 < rings.length; i++) {
      const a = i * around;
      index.push(a + j, a + j1, a + around + j, a + j1, a + around + j1, a + around + j);
    }
    index.push(nose, j1, j, nose + 1, o + j, o + j1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A body of revolution about the z axis, from (radius, z) pairs listed nose first. */
function lathe(profile: readonly (readonly [number, number])[], segments: number): BufferGeometry {
  const g = new LatheGeometry(
    profile.map(([r, z]) => new Vector2(r, z)),
    segments,
  );
  g.rotateX(Math.PI / 2);
  return g;
}

// ---------------------------------------------------------------------------
// Propellers

/** Propeller diameter: Dowty R391, 13 ft 6 in [m]. */
const PROP_R = 4.11 / 2;

/**
 * A Dowty R391: six composite blades with a scimitar planform (broad at mid-span, the tip
 * swept back against the rotation), twisted from about 58° at the root to 28° at the tip.
 * Built at the hub around +z, the thrust axis; it turns clockwise seen from behind.
 */
function propellerGeometry(): BufferGeometry {
  const r0 = 0.36;
  const stations = 12;
  // How far the tip trails; its trailing edge (0.06 m further back) still sits on the
  // 4.11 m circle.
  const tipSweep = 0.34;
  const tipR = Math.sqrt(PROP_R * PROP_R - (tipSweep + 0.06) ** 2);
  // Around a thin lens: leading edge, front face, trailing edge, back face.
  const around: [number, number][] = [
    [0, 0],
    [0.32, 1],
    [1, 0],
    [0.32, -1],
  ];
  const pos: number[] = [];
  for (let i = 0; i <= stations; i++) {
    const s = i / stations;
    const r = r0 + (tipR - r0) * s;
    const chord = 0.2 + 0.62 * s - 0.72 * s * s;
    const beta = (58 - 30 * s) * (Math.PI / 180);
    // The pitch axis at 40% chord trails the rotation more and more toward the tip.
    const sweep = -tipSweep * s ** 2.2;
    const thick = (0.1 - 0.06 * s) * chord;
    for (const [f, side] of around) {
      // Chord runs from the leading edge (+x, forward) to the trailing edge (−x, aft).
      const u = (0.4 - f) * chord;
      const v = side * 2 * f * (1 - f) * thick;
      pos.push(sweep + u * Math.cos(beta) - v * Math.sin(beta), r, -u * Math.sin(beta) - v * Math.cos(beta));
    }
  }
  const index: number[] = [];
  for (let i = 0; i < stations; i++) {
    for (let j = 0; j < 4; j++) {
      const a = i * 4 + j;
      const a1 = i * 4 + ((j + 1) % 4);
      index.push(a, a1, a + 4, a1, a1 + 4, a + 4);
    }
  }
  const tip = stations * 4;
  index.push(tip, tip + 1, tip + 2, tip, tip + 2, tip + 3);
  const blade = new BufferGeometry();
  blade.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  blade.setIndex(index);
  blade.computeVertexNormals();
  const blades = Array.from({ length: 6 }, (_, k) => blade.clone().rotateZ((k * Math.PI) / 3));
  const out = mergeGeometries(blades)!;
  for (const b of blades) b.dispose();
  blade.dispose();
  return out;
}

/** A faint disc where the blades sweep: the blur of a propeller at speed. */
function propTexture(): Texture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  const halo = ctx.createRadialGradient(s / 2, s / 2, s * 0.1, s / 2, s / 2, s / 2);
  halo.addColorStop(0, 'rgba(210,220,235,0)');
  halo.addColorStop(0.35, 'rgba(210,220,235,0.02)');
  halo.addColorStop(0.85, 'rgba(210,220,235,0.03)');
  halo.addColorStop(0.96, 'rgba(255,240,210,0.05)');
  halo.addColorStop(1, 'rgba(210,220,235,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, s, s);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function glowTexture(): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.18, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------------------
// The airframe's layout

const DEG = Math.PI / 180;
/** The ground below the origin with the gear down [m]. */
const GROUND = -3.2;
const WING_ROOT_Y = 2.1;
const DIHEDRAL = Math.tan(2.5 * DEG);
const wingY = (x: number) => WING_ROOT_Y + Math.abs(x) * DIHEDRAL;
const wingSection = (x: number, le: number, chord: number, thickness: number, camber: number, twist: number): Section => ({
  le: new Vector3(x, wingY(x), le),
  chord,
  thickness,
  camber,
  twist: twist * DEG,
});
/**
 * The wing: constant chord over the centre section out past the inboard engines, then
 * tapering in the trailing edge to a rounded tip. NACA 64A318 at the root, 64A412 at the
 * tip (approximated by 4-digit sections). Span 40.41 m.
 */
const W_ROOT = wingSection(0, -3.95, 4.88, 0.18, 0.02, 2.5);
const W_KINK = wingSection(5.9, -3.95, 4.88, 0.165, 0.021, 1.8);
const W_TIP = wingSection(19.95, -3.62, 2.55, 0.12, 0.024, -0.5);
const W_CAP = [W_TIP, wingSection(20.1, -3.5, 2.3, 0.095, 0.02, -0.5), wingSection(20.205, -3.28, 1.72, 0.05, 0.01, -0.5)];
/** Span stations [m]: the flaps' inboard end, flaps to ailerons, ailerons' outboard end. */
const FLAP_ROOT = 2.15;
const AILERON = 14.2;
const AILERON_TIP = 19.45;
const FLAP_HINGE = 0.72;

/** The wing's section at span station x (either side). */
function wingAt(x: number): Section {
  const ax = Math.abs(x);
  if (ax <= W_KINK.le.x) return lerpSection(W_ROOT, W_KINK, ax / W_KINK.le.x);
  return lerpSection(W_KINK, W_TIP, Math.min((ax - W_KINK.le.x) / (W_TIP.le.x - W_KINK.le.x), 1));
}

/** Height of the wing's lower (or upper) surface at span x and chord fraction f. */
function wingSurfaceY(x: number, f: number, upper = false): number {
  const s = wingAt(x);
  const { yc, yt } = naca(f, s.thickness, s.camber);
  return s.le.y - f * s.chord * Math.sin(s.twist) + (yc + (upper ? yt : -yt)) * s.chord * Math.cos(s.twist);
}

/** The tailplane's chord plane: at the base of the fin, just above the tail cone. */
const TAILPLANE_Y = 2.2;

/** Engines: inboard and outboard, each side [m from the centreline]. */
const ENGINE_X = [-9.6, -4.7, 4.7, 9.6];
/**
 * Propeller plane ahead of the wing's leading edge, and the thrust line below it [m]: the
 * tips clear the ground by 7 ft 5 in inboard and 8 ft 1 in outboard on the wheels.
 */
const PROP_AHEAD = 2.3;
const PROP_DROP = 1.2;

/**
 * An AE2100D3 nacelle around its thrust line (y = 0) from the propeller plane (z = 0) aft:
 * the deep chin under the spinner, the top rising into the wing and running on over it to
 * the exhaust, the underside fairing up into the wing ahead of the flaps.
 */
function nacelleGeometry(chord: number): BufferGeometry {
  // The wing's leading edge, above and behind the propeller hub.
  const wing = PROP_DROP;
  const le = PROP_AHEAD;
  const keys: Ring[] = (
    [
      [0.16, 1.0, 0.5, -0.5, 2],
      [0.45, 1.06, 0.58, -0.92, 2.4],
      [1.0, 1.1, 0.76, -1.12, 2.7],
      [1.7, 1.12, wing - 0.08, -1.16, 2.8],
      [le, 1.12, wing + 0.24, -1.16, 2.8],
      [le + 0.14 * chord, 1.1, wing + 0.54, -1.13, 2.8],
      [le + 0.32 * chord, 1.04, wing + 0.64, -1.02, 2.7],
      [le + 0.46 * chord, 0.92, wing + 0.58, -0.78, 2.6],
      [le + 0.57 * chord, 0.74, wing + 0.42, wing - 1.4, 2.4],
      [le + 0.64 * chord, 0.46, wing + 0.2, wing - 0.65, 2.3],
      [le + 0.68 * chord, 0.16, wing, wing - 0.18, 2.2],
    ] as const
  ).map(([z, w, top, bottom, n]) => ({ z, w, top, bottom, n }));
  return body(smoothRings(keys, 1), 18);
}

// ---------------------------------------------------------------------------

interface NavLight {
  sprite: Sprite;
  /** null = steady; otherwise a flash pattern */
  pattern: 'beacon' | 'strobe' | 'landing' | null;
  base: number;
}

interface Hinged {
  obj: Object3D;
  axis: Vector3;
  /** Deflection at full command [rad]. */
  travel: number;
  kind: 'flap' | 'aileronL' | 'aileronR' | 'elevator' | 'rudder';
  /** Mirrored (left-side) copy: a reflection reverses the sense of its rotation. */
  mirror: boolean;
}

export function createAircraft() {
  const group = new Group();
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);

  const livery = liveryTextures();
  track(livery.map);
  track(livery.rough);
  const skin = track(new MeshStandardMaterial({ map: livery.map, roughnessMap: livery.rough, roughness: 1, metalness: 0.22, envMapIntensity: 0.9 }));
  // Double-sided: the procedural panels don't all wind the same way, and three.js flips
  // the normal for back faces, so the lighting is right either way.
  const paint = track(
    new MeshStandardMaterial({ color: new Color(PAINT), roughness: 0.62, metalness: 0.18, vertexColors: true, envMapIntensity: 0.9, side: DoubleSide }),
  );
  const dark = track(new MeshStandardMaterial({ color: new Color('#262c36'), roughness: 0.55, metalness: 0.35 }));
  const rubber = track(new MeshStandardMaterial({ color: new Color('#15171b'), roughness: 0.85, metalness: 0 }));
  const metal = track(new MeshStandardMaterial({ color: new Color('#6b737c'), roughness: 0.4, metalness: 0.7 }));

  group.add(new Mesh(track(fuselageGeometry(Z0, Z1, 128, 64)), skin));

  // Everything painted and fixed is merged into one draw call (vertex colours shade the
  // parts); the dark details (intakes, exhausts, the pods' turbines) into another.
  const painted: BufferGeometry[] = [];
  const darkParts: BufferGeometry[] = [];
  /** Queue a geometry for the painted mesh, tinted by `shade`; consumes it. */
  const addPaint = (g: BufferGeometry, shade = 1) => {
    const ng = g.index ? g.toNonIndexed() : g;
    if (ng !== g) g.dispose();
    if (!ng.getAttribute('color')) ng.setAttribute('color', new BufferAttribute(new Float32Array(ng.getAttribute('position').count * 3).fill(shade), 3));
    if (ng.getAttribute('uv')) ng.deleteAttribute('uv');
    painted.push(ng);
  };
  const addDark = (g: BufferGeometry) => {
    const ng = g.index ? g.toNonIndexed() : g;
    if (ng !== g) g.dispose();
    for (const name of Object.keys(ng.attributes)) if (name !== 'position' && name !== 'normal') ng.deleteAttribute(name);
    darkParts.push(ng);
  };
  /** Both sides: the geometry as built on the right, and its mirror image on the left. */
  const addPaintPair = (g: BufferGeometry, shade = 1) => {
    addPaint(mirrored(g), shade);
    addPaint(g, shade);
  };

  // ---- Wing: centre section, outer panels and rounded tips, with the fixed trailing edge
  // at the root and tip; flaps and ailerons are hinged below.
  const wingBox = loft([...taper(W_ROOT, W_KINK, 3), ...taper(W_KINK, W_TIP, 8).slice(1)], 0, FLAP_HINGE, false, 14, 0.06);
  addPaintPair(wingBox);
  addPaintPair(loft(W_CAP, 0, 1, false, 14, 0.06));
  addPaintPair(loft(span(W_ROOT, W_KINK, 0, FLAP_ROOT / W_KINK.le.x, 2), FLAP_HINGE, 1, false, 4));
  const outer = (x: number) => (x - W_KINK.le.x) / (W_TIP.le.x - W_KINK.le.x);
  addPaintPair(loft(span(W_KINK, W_TIP, outer(AILERON_TIP), 1, 2), FLAP_HINGE, 1, false, 4));

  // ---- Tail: the tailplane at the base of the fin, a little above the top of the tail
  // cone (span 16.05 m); the tall fin swept 32° at the leading edge, with a dorsal fillet.
  const tpRoot: Section = { le: new Vector3(0, TAILPLANE_Y, 8.68), chord: 4.02, thickness: 0.12, camber: 0, twist: 0 };
  const tpTip: Section = { le: new Vector3(7.85, TAILPLANE_Y, 10.47), chord: 1.68, thickness: 0.1, camber: 0, twist: 0 };
  const tpCap: Section[] = [tpTip, { ...tpTip, le: new Vector3(7.97, TAILPLANE_Y, 10.58), chord: 1.48, thickness: 0.08 }, { ...tpTip, le: new Vector3(8.025, TAILPLANE_Y, 10.82), chord: 1.02, thickness: 0.05 }];
  const ELEV_HINGE = 0.66;
  const ELEV_ROOT = 0.07;
  addPaintPair(loft(taper(tpRoot, tpTip, 5), 0, ELEV_HINGE, false, 12, 0.07));
  addPaintPair(loft(tpCap, 0, 1, false, 12, 0.07));
  addPaintPair(loft(span(tpRoot, tpTip, 0, ELEV_ROOT, 2), ELEV_HINGE, 1, false, 4));

  const finRoot: Section = { le: new Vector3(0, 1.75, 7.24), chord: 6.94, thickness: 0.1, camber: 0, twist: 0 };
  const finTip: Section = { le: new Vector3(0, 8.5, 11.45), chord: 1.6, thickness: 0.09, camber: 0, twist: 0 };
  // Rounded off at 11.94 m above the ground.
  const finCap: Section[] = [finTip, { ...finTip, le: new Vector3(0, 8.66, 11.6), chord: 1.32, thickness: 0.075 }, { ...finTip, le: new Vector3(0, 8.74, 11.92), chord: 0.76, thickness: 0.05 }];
  const RUDDER_HINGE = 0.66;
  const RUDDER = [0.08, 0.97] as const;
  addPaint(loft(taper(finRoot, finTip, 6), 0, RUDDER_HINGE, true, 12, 0.07));
  addPaint(loft(finCap, 0, 1, true, 12, 0.07));
  addPaint(loft(span(finRoot, finTip, 0, RUDDER[0], 2), RUDDER_HINGE, 1, true, 4));
  addPaint(loft(span(finRoot, finTip, RUDDER[1], 1, 2), RUDDER_HINGE, 1, true, 4));
  const dorsal: Section[] = [
    { le: new Vector3(0, 2.1, 3.1), chord: 5.6, thickness: 0.07, camber: 0, twist: 0 },
    { le: new Vector3(0, 3.5, 8.36), chord: 1.1, thickness: 0.12, camber: 0, twist: 0 },
  ];
  addPaint(loft(dorsal, 0, 1, true, 10));

  // ---- Sponsons: the long fairings low on the fuselage sides that take the main gear,
  // flat underneath, in the fuselage's colour.
  const sponson = body(
    smoothRings(
      (
        [
          [-5.75, 0.3, -1.1, -1.95, 2],
          [-5.5, 0.95, -0.78, -2.24, 2.4],
          [-5.0, 1.3, -0.62, -2.34, 2.8],
          [-4.2, 1.42, -0.56, -2.36, 3],
          [-1.0, 1.44, -0.55, -2.36, 3],
          [0.8, 1.4, -0.6, -2.34, 3],
          [1.8, 1.15, -0.76, -2.25, 2.7],
          [2.5, 0.65, -1.0, -2.05, 2.4],
          [2.85, 0.14, -1.32, -1.74, 2],
        ] as const
      ).map(([z, w, top, bottom, n]) => ({ z, w, top, bottom, n })),
      1,
    ),
    18,
  );
  for (const side of [-1, 1]) addPaint(sponson.clone().translate(side * 2.05, 0, 0));
  sponson.dispose();

  // ---- Nacelles, spinners, intakes and exhausts; the propellers themselves turn (below).
  const hubs = ENGINE_X.map((x) => {
    const w = wingAt(x);
    return new Vector3(x, w.le.y - PROP_DROP, w.le.z - PROP_AHEAD);
  });
  const spinner = lathe(
    [
      [0, -1.02],
      [0.11, -0.97],
      [0.21, -0.87],
      [0.3, -0.71],
      [0.38, -0.51],
      [0.44, -0.3],
      [0.48, -0.1],
      [0.5, 0.05],
      [0.51, 0.2],
    ],
    16,
  );
  const intake = new CylinderGeometry(1, 1, 0.34, 16);
  intake.rotateX(Math.PI / 2);
  intake.scale(0.4, 0.25, 1);
  intake.translate(0, -0.62, 0.47);
  for (const hub of hubs) {
    const w = wingAt(hub.x);
    const nacelle = nacelleGeometry(w.chord);
    nacelle.translate(hub.x, hub.y, hub.z);
    addPaint(nacelle);
    addPaint(spinner.clone().translate(hub.x, hub.y, hub.z), 0.55);
    addDark(intake.clone().translate(hub.x, hub.y, hub.z));
    // The exhaust, on top of the nacelle over the wing, blowing aft over the flaps.
    const exhaust = new CylinderGeometry(0.19, 0.22, 0.7, 12);
    exhaust.rotateX(Math.PI / 2 - 6 * DEG);
    exhaust.translate(hub.x, hub.y + PROP_DROP + 0.52, hub.z + PROP_AHEAD + 0.42 * w.chord);
    addDark(exhaust);
  }
  spinner.dispose();
  intake.dispose();

  // ---- External tanks between the engines, and the KC-130J's refuelling pods outboard,
  // each on a pylon under the wing.
  /** A store under the wing at span x, hung 0.42 m below it on a pylon swept back into the wing. */
  const store = (x: number, radius: number, nose: number, profile: readonly (readonly [number, number])[], pylon: { le: number; chord: number; sweep: number }) => {
    const top = wingSurfaceY(x, 0.3) - 0.42;
    const cy = top - radius;
    const g = lathe(
      profile.map(([z, r]) => [r * radius, nose + z] as const),
      18,
    );
    g.translate(x, cy, 0);
    const py = loft(
      [
        { le: new Vector3(x, cy + radius * 0.6, pylon.le), chord: pylon.chord, thickness: 0.06, camber: 0, twist: 0 },
        { le: new Vector3(x, top + 0.6, pylon.le + pylon.sweep), chord: pylon.chord - pylon.sweep, thickness: 0.06, camber: 0, twist: 0 },
      ],
      0,
      1,
      true,
      8,
    );
    return { g, py, cy };
  };
  // 1,360 US gal: 7.6 m long, 1.15 m across, widest a little ahead of the middle.
  const tankProfile = [
    [0, 0],
    [0.12, 0.34],
    [0.42, 0.58],
    [0.9, 0.78],
    [1.6, 0.93],
    [2.5, 0.995],
    [3.2, 1],
    [4.1, 0.96],
    [5.0, 0.84],
    [5.8, 0.66],
    [6.5, 0.44],
    [7.1, 0.22],
    [7.6, 0.02],
  ] as const;
  // Refuelling pod: ogive nose, a straight body, and the drogue's open housing at the back.
  const podProfile = [
    [0, 0.02],
    [0.08, 0.24],
    [0.22, 0.46],
    [0.45, 0.7],
    [0.75, 0.88],
    [1.1, 0.98],
    [1.5, 1],
    [3.7, 1],
    [4.2, 0.97],
    [4.75, 0.93],
    [5.05, 0.98],
    [5.1, 0.98],
    [5.1, 0.8],
    [4.85, 0.8],
    [4.85, 0.02],
  ] as const;
  const ratBlades = [0, 1].map((k) =>
    new BoxGeometry(0.075, 0.62, 0.016)
      .rotateY(0.5)
      .rotateZ((k * Math.PI) / 2 + Math.PI / 4)
      .toNonIndexed(),
  );
  const rat = mergeGeometries(ratBlades)!;
  for (const b of ratBlades) b.dispose();
  for (const side of [-1, 1]) {
    const tank = store(side * 7.15, 0.575, -5.7, tankProfile, { le: -4.1, chord: 3.1, sweep: 0.5 });
    addPaint(tank.g);
    addPaint(tank.py);
    const pod = store(side * 13.5, 0.43, -5.55, podProfile, { le: -4.45, chord: 2.6, sweep: 0.85 });
    // The drogue housing's inside, dark.
    const col = new Float32Array(pod.g.getAttribute('position').count * 3);
    for (let i = 0; i < col.length / 3; i++) col.fill(i % podProfile.length >= podProfile.length - 3 ? 0.16 : 1, i * 3, i * 3 + 3);
    pod.g.setAttribute('color', new BufferAttribute(col, 3));
    addPaint(pod.g);
    addPaint(pod.py);
    // The ram-air turbine on its nose that drives the pod's hose reel.
    addDark(rat.clone().translate(side * 13.5, pod.cy, -5.6));
  }
  rat.dispose();

  // Merge the painted airframe and the dark details into one draw call each.
  const airframeGeo = track(mergeGeometries(painted)!);
  for (const p of painted) p.dispose();
  group.add(new Mesh(airframeGeo, paint));
  const darkGeo = track(mergeGeometries(darkParts)!);
  for (const p of darkParts) p.dispose();
  group.add(new Mesh(darkGeo, dark));

  // ---- Moving surfaces
  const hinged: Hinged[] = [];
  const hingedMesh = (s: ReturnType<typeof surface>, mirror: boolean, travel: number, kind: Hinged['kind']) => {
    const geo = track(mirror ? mirrored(s.geo) : s.geo);
    if (mirror) s.geo.dispose();
    const pivot = new Group();
    pivot.position.set(mirror ? -s.pivot.x : s.pivot.x, s.pivot.y, s.pivot.z);
    const axis = s.axis.clone();
    if (mirror) axis.x = -axis.x;
    const mesh = new Mesh(geo, paint);
    pivot.add(mesh);
    group.add(pivot);
    hinged.push({ obj: pivot, axis, travel, kind, mirror });
  };
  // Flaps from the fuselage to the ailerons (on the centre section and the outer panel),
  // then the ailerons out toward the tip.
  for (const mirror of [false, true]) {
    hingedMesh(surface(W_ROOT, W_KINK, FLAP_ROOT / W_KINK.le.x, 1, FLAP_HINGE), mirror, 34 * DEG, 'flap');
    hingedMesh(surface(W_KINK, W_TIP, 0, outer(AILERON), FLAP_HINGE), mirror, 34 * DEG, 'flap');
    hingedMesh(surface(W_KINK, W_TIP, outer(AILERON), outer(AILERON_TIP), FLAP_HINGE), mirror, 18 * DEG, mirror ? 'aileronL' : 'aileronR');
    hingedMesh(surface(tpRoot, tpTip, ELEV_ROOT, 1, ELEV_HINGE), mirror, 14 * DEG, 'elevator');
  }
  hingedMesh(surface(finRoot, finTip, RUDDER[0], RUDDER[1], RUDDER_HINGE, true), false, 20 * DEG, 'rudder');

  // ---- Propellers: the six-blade R391s, all four in one instanced draw, and a faint disc
  // where the blades sweep.
  const blades = new InstancedMesh(track(propellerGeometry()), dark, hubs.length);
  // They only ever turn about their own hubs: skip the per-frame bounds.
  blades.frustumCulled = false;
  group.add(blades);
  const disc = new CircleGeometry(PROP_R, 48);
  const discs = track(mergeGeometries(hubs.map((h) => disc.clone().translate(h.x, h.y, h.z + 0.02)))!);
  disc.dispose();
  const discMesh = new Mesh(discs, track(new MeshBasicMaterial({ map: track(propTexture()), transparent: true, depthWrite: false, side: DoubleSide })));
  discMesh.renderOrder = 2;
  group.add(discMesh);
  const spin = new Matrix4();

  // ---- Landing gear: tandem main wheels each side (track 4.34 m) that rise straight up into
  // the sponsons; twin nose wheels that fold forward under the flight deck.
  const MAIN_R = 0.71;
  const NOSE_R = 0.495;
  const wheel = (radius: number, width: number, x: number, z: number, segments = 20) => new CylinderGeometry(radius, radius, width, segments).rotateZ(Math.PI / 2).translate(x, 0, z);
  const strut = (x: number, z: number, height: number, radius = 0.09) => new CylinderGeometry(radius, radius, height, 8).translate(x, height / 2, z);
  /** Merge a gear leg's parts into one mesh per material (tyres; hubs and struts). */
  const gearLeg = (tyres: BufferGeometry[], metalParts: BufferGeometry[]) => {
    const leg = new Group();
    leg.add(new Mesh(track(mergeGeometries(tyres)!), rubber), new Mesh(track(mergeGeometries(metalParts)!), metal));
    for (const g of [...tyres, ...metalParts]) g.dispose();
    group.add(leg);
    return leg;
  };
  const mainTyres: BufferGeometry[] = [];
  const mainMetal: BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    for (const z of [-1.98, -0.48]) {
      mainTyres.push(wheel(MAIN_R, 0.48, side * 2.17, z));
      mainMetal.push(wheel(0.28, 0.52, side * 2.17, z, 12), strut(side * 1.85, z, 1.3));
    }
  }
  const mainGear = gearLeg(mainTyres, mainMetal);
  const noseGear = gearLeg(
    [-0.3, 0.3].map((x) => wheel(NOSE_R, 0.33, x, 0)),
    [-0.3, 0.3].map((x) => wheel(0.19, 0.36, x, 0, 12)).concat(strut(0, 0, 1.25, 0.125)),
  );
  // Down: wheels on the ground. Up: inside the sponsons and the nose.
  const MAIN_DOWN = GROUND + MAIN_R;
  const MAIN_UP = -1.42;
  const NOSE_DOWN = GROUND + NOSE_R;
  const NOSE_UP = -1.55;

  // ---- Lights: navigation, anti-collision beacons, wingtip strobes, landing lights.
  const glow = track(glowTexture());
  const nav: NavLight[] = [];
  const light = (pos: Vector3, color: string, scale: number, pattern: NavLight['pattern']) => {
    const m = track(new SpriteMaterial({ map: glow, color, blending: AdditiveBlending, depthWrite: false, transparent: true }));
    const s = new Sprite(m);
    s.position.copy(pos);
    s.scale.setScalar(scale);
    group.add(s);
    nav.push({ sprite: s, pattern, base: scale });
  };
  const tipX = W_CAP[W_CAP.length - 1]!.le.x;
  const tipY = wingY(tipX);
  light(new Vector3(-tipX, tipY, -3.1), '#ff3b30', 2.2, null); // port: red
  light(new Vector3(tipX, tipY, -3.1), '#34ff6a', 2.2, null); // starboard: green
  light(new Vector3(0, 1.74, Z1 + 0.08), '#ffffff', 1.6, null); // tail: white
  light(new Vector3(0, 8.84, 12.2), '#ff2a1a', 2.6, 'beacon');
  light(new Vector3(0, -2.42, -2.6), '#ff2a1a', 2.6, 'beacon');
  light(new Vector3(-tipX, tipY, -2.6), '#f4f7ff', 3.2, 'strobe');
  light(new Vector3(tipX, tipY, -2.6), '#f4f7ff', 3.2, 'strobe');
  light(new Vector3(-3.4, wingY(3.4) - 0.06, W_ROOT.le.z - 0.08), '#fff4dc', 2.2, 'landing');
  light(new Vector3(3.4, wingY(3.4) - 0.06, W_ROOT.le.z - 0.08), '#fff4dc', 2.2, 'landing');

  let propAngle = 0;

  return {
    group,
    /** Pose and animate the model from the (interpolated) simulation state. */
    update(pose: RenderState, body: Quaternion, time: number, dt: number) {
      group.position.set(pose.x, pose.y, pose.z);
      group.quaternion.copy(body);

      // Moving surfaces follow the simulation's flap position and control activity.
      // d = trailing edge down; rolling right raises the right aileron, pitching up the elevators.
      for (const h of hinged) {
        let d = 0;
        if (h.kind === 'flap') d = pose.flaps * h.travel;
        else if (h.kind === 'aileronR') d = -pose.aileron * h.travel;
        else if (h.kind === 'aileronL') d = pose.aileron * h.travel;
        else if (h.kind === 'elevator') d = -pose.elevator * h.travel;
        h.obj.quaternion.setFromAxisAngle(h.axis, h.mirror ? -d : d);
      }

      // Gear: a little faster than linear at the ends, like a hydraulic cycle.
      const g = pose.gear * pose.gear * (3 - 2 * pose.gear);
      mainGear.position.y = MAIN_UP + (MAIN_DOWN - MAIN_UP) * g;
      mainGear.visible = pose.gear > 0.02;
      noseGear.position.set(0, NOSE_UP + (NOSE_DOWN - NOSE_UP) * g, -11.0 - (1 - g) * 0.6);
      noseGear.rotation.x = (1 - g) * -1.2;
      noseGear.visible = pose.gear > 0.02;

      // Props: all four turn the same way (clockwise from behind), slower with less power,
      // a little out of step with each other.
      propAngle += dt * (12 + 10 * Math.abs(pose.thrust));
      for (let i = 0; i < hubs.length; i++) {
        const h = hubs[i]!;
        blades.setMatrixAt(i, spin.makeRotationZ(-(propAngle + i * 0.37)).setPosition(h.x, h.y, h.z));
      }
      blades.instanceMatrix.needsUpdate = true;

      for (const l of nav) {
        if (!l.pattern) continue;
        if (l.pattern === 'landing') {
          l.sprite.visible = pose.landingLights;
          continue;
        }
        let on: boolean;
        if (l.pattern === 'beacon') {
          on = (time * 1.1) % 1 < 0.12;
        } else {
          // Double flash every 1.3 s.
          const ph = time % 1.3;
          on = ph < 0.05 || (ph > 0.16 && ph < 0.21);
        }
        l.sprite.visible = on;
        l.sprite.scale.setScalar(l.base * (l.pattern === 'strobe' ? 2.4 : 1.4));
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
      blades.dispose();
    },
  };
}
