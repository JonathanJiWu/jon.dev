import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  LineSegments,
  Matrix4,
  Mesh,
  type PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { browserInflate } from '../world/dem';
import { greatCircle, type LatLon } from '../world/geo';
import { OUTPUT } from './shaders';

/**
 * The long flights between regions, drawn on a night globe: coastlines, large lakes and
 * borders in the map's green, a graticule, the destinations, and the great-circle route in
 * amber, the flown part bright. The Earth is drawn at a tenth of its size and the aircraft
 * 40 km above it, so the curve of the horizon and the coastlines read from the cockpit, as
 * on a map rather than to scale.
 *
 * The aircraft stays at the origin, level, nose to −z; the globe turns under it. Every
 * line tests the horizon in its shader, so nothing needs the depth buffer across a
 * thousand kilometres.
 */

const DEG = Math.PI / 180;
/**
 * The drawn Earth's radius, and the aircraft's height above it [m]: high from outside, so
 * the globe's curve shows; low from the flight deck, so the horizon sits in the windshield
 * (about 5° down) instead of under the glareshield.
 */
export const GLOBE_RADIUS = 637_000;
export const GLOBE_HEIGHT = { outside: 40_000, cockpit: 3_500 };

/** Unit vector for a latitude and longitude: x, y up through the North Pole, z. */
function unit(lat: number, lon: number, out = new Vector3()): Vector3 {
  const p = lat * DEG;
  const l = lon * DEG;
  return out.set(Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l));
}

export interface WorldLines {
  /** Unit-sphere segment pairs for each kind. */
  coast: Float32Array;
  lakes: Float32Array;
  borders: Float32Array;
}

/** Fetch and unpack world.bin (see scripts/build-world.py). */
export async function loadWorldLines(url: string): Promise<WorldLines> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`world lines ${res.status}`);
  const bytes = await browserInflate(new Uint8Array(await res.arrayBuffer()));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== 'WLD1') throw new Error('Not a WLD1 file');
  const out: number[][] = [[], [], []];
  const v = new Vector3();
  let at = 4;
  while (at < bytes.length) {
    const kind = view.getUint8(at);
    const n = view.getUint16(at + 1, true);
    at += 3;
    const target = out[kind] ?? out[0]!;
    let px = 0;
    let py = 0;
    let pz = 0;
    for (let i = 0; i < n; i++) {
      const lat = (view.getInt16(at, true) * 90) / 32767;
      const lon = (view.getInt16(at + 2, true) * 180) / 32767;
      at += 4;
      unit(lat, lon, v);
      if (i > 0) target.push(px, py, pz, v.x, v.y, v.z);
      px = v.x;
      py = v.y;
      pz = v.z;
    }
  }
  return { coast: new Float32Array(out[0]!), lakes: new Float32Array(out[1]!), borders: new Float32Array(out[2]!) };
}

// Lines and points on the globe: hidden past the horizon, faded toward it.
const HORIZON = /* glsl */ `
  uniform vec3 uCenter;
  uniform float uRadius;
  // 0 past the horizon, 1 well inside the visible cap (measured as a fraction of it, so
  // the fade looks the same from any height).
  float horizonVis(vec3 wp) {
    vec3 c = cameraPosition - uCenter;
    float dc = length(c);
    vec3 n = normalize(wp - uCenter);
    float cosH = uRadius / dc;
    float t = (dot(n, c / dc) - cosH) / max(1.0 - cosH, 1e-6);
    return smoothstep(-0.01, 0.12, t);
  }
`;

const LINE_VERT = /* glsl */ `
  ${HORIZON}
  attribute float t;
  varying float vVis;
  varying float vT;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vVis = horizonVis(wp.xyz);
    vT = t;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const LINE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uColorDone;
  uniform float uProgress;
  varying float vVis;
  varying float vT;
  void main() {
    if (vVis <= 0.002) discard;
    vec3 c = vT <= uProgress ? uColorDone : uColor;
    gl_FragColor = vec4(c * vVis, 1.0);
    ${OUTPUT}
  }
`;

const POINT_VERT = /* glsl */ `
  ${HORIZON}
  attribute float size;
  attribute vec3 color;
  varying float vVis;
  varying vec3 vColor;
  uniform float uPixelRatio;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vVis = horizonVis(wp.xyz);
    vColor = color;
    gl_PointSize = size * uPixelRatio;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const POINT_FRAG = /* glsl */ `
  varying float vVis;
  varying vec3 vColor;
  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float a = smoothstep(0.5, 0.15, length(d)) * vVis;
    if (a <= 0.01) discard;
    gl_FragColor = vec4(vColor * a, 1.0);
    ${OUTPUT}
  }
`;

const STAR_VERT = /* glsl */ `
  attribute float size;
  uniform float uPixelRatio;
  varying float vB;
  void main() {
    vB = size;
    gl_PointSize = size * uPixelRatio;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }
`;

const STAR_FRAG = /* glsl */ `
  varying float vB;
  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float a = smoothstep(0.5, 0.0, length(d));
    gl_FragColor = vec4(vec3(0.42, 0.62, 0.48) * a * (0.35 + vB * 0.2), 1.0);
    ${OUTPUT}
  }
`;

const PLANET_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PLANET_FRAG = /* glsl */ `
  varying vec3 vN;
  varying vec3 vW;
  uniform float uRim;
  void main() {
    vec3 v = normalize(cameraPosition - vW);
    float f = 1.0 - max(dot(normalize(vN), v), 0.0);
    vec3 base = vec3(0.004, 0.009, 0.007);
    vec3 col = base + vec3(0.02, 0.09, 0.05) * pow(f, 4.0) * uRim;
    gl_FragColor = vec4(col, 1.0);
    ${OUTPUT}
  }
`;

const HALO_FRAG = /* glsl */ `
  varying vec3 vN;
  varying vec3 vW;
  uniform float uFmax;
  void main() {
    vec3 v = normalize(cameraPosition - vW);
    // Back faces: brightest just outside the planet's limb (where f reaches uFmax), gone
    // at the halo's edge.
    float f = max(dot(-normalize(vN), v), 0.0);
    float a = pow(smoothstep(0.0, uFmax, f), 2.0);
    gl_FragColor = vec4(vec3(0.035, 0.2, 0.11) * a, 1.0);
    ${OUTPUT}
  }
`;

export interface GlobeMarker {
  ident: string;
  name: string;
  lat: number;
  lon: number;
}

interface Label {
  el: HTMLElement;
  unit: Vector3;
  ident: string;
}

export interface Globe {
  scene: Scene;
  camera: PerspectiveCamera;
  setRoute(from: LatLon, to: LatLon, toIdent: string): void;
  /** `inside`: 0 outside the aircraft … 1 on the flight deck (sets the height above the globe). */
  update(pos: LatLon, course: number, progress: number, view: PerspectiveCamera, width: number, height: number, pixelRatio: number, inside: number): void;
  setLabelsVisible(on: boolean): void;
  dispose(): void;
}

function lineMaterial(color: [number, number, number], order: number): ShaderMaterial {
  const m = new ShaderMaterial({
    vertexShader: LINE_VERT,
    fragmentShader: LINE_FRAG,
    uniforms: {
      uCenter: { value: new Vector3() },
      uRadius: { value: GLOBE_RADIUS },
      uColor: { value: new Color(...color) },
      uColorDone: { value: new Color(...color) },
      uProgress: { value: -1 },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  m.name = `globe-line-${order}`;
  return m;
}

function segments(positions: Float32Array, material: ShaderMaterial, order: number, t?: Float32Array): LineSegments {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(positions, 3));
  g.setAttribute('t', new BufferAttribute(t ?? new Float32Array(positions.length / 3), 1));
  const l = new LineSegments(g, material);
  l.renderOrder = order;
  l.frustumCulled = false;
  return l;
}

/** The globe scene, with labels for the destinations written into `labelRoot`. */
export function createGlobe(lines: WorldLines, markers: readonly GlobeMarker[], labelRoot: HTMLElement, camera: PerspectiveCamera): Globe {
  const scene = new Scene();
  scene.background = new Color(0x020403);
  const globeCamera = camera.clone();
  const group = new Group();
  group.matrixAutoUpdate = false;
  scene.add(group);

  // Stars, turning with the globe.
  const starCount = 3600;
  const starPos = new Float32Array(starCount * 3);
  const starSize = new Float32Array(starCount);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const v = new Vector3();
  for (let i = 0; i < starCount; i++) {
    v.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize().multiplyScalar(3);
    starPos.set([v.x, v.y, v.z], i * 3);
    starSize[i] = 0.7 + rand() * rand() * rand() * 3.2;
  }
  const starGeo = new BufferGeometry();
  starGeo.setAttribute('position', new BufferAttribute(starPos, 3));
  starGeo.setAttribute('size', new BufferAttribute(starSize, 1));
  const starMat = new ShaderMaterial({ vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, uniforms: { uPixelRatio: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true, blending: AdditiveBlending });
  const stars = new Points(starGeo, starMat);
  stars.renderOrder = 0;
  stars.frustumCulled = false;
  group.add(stars);

  // A thin halo beyond the limb, then the planet over it: near-black with a faint green
  // rim. (All of the globe is "transparent" so three.js keeps this drawing order.)
  // Its thickness follows the height (always below the camera: from inside, a halo would
  // light the whole sky).
  const haloGeo = new SphereGeometry(1, 96, 48);
  const haloMat = new ShaderMaterial({ vertexShader: PLANET_VERT, fragmentShader: HALO_FRAG, uniforms: { uFmax: { value: 0.25 } }, side: BackSide, depthTest: false, depthWrite: false, transparent: true, blending: AdditiveBlending });
  const halo = new Mesh(haloGeo, haloMat);
  halo.renderOrder = 1;
  halo.frustumCulled = false;
  group.add(halo);
  const planetGeo = new SphereGeometry(1, 128, 64);
  const planetMat = new ShaderMaterial({ vertexShader: PLANET_VERT, fragmentShader: PLANET_FRAG, uniforms: { uRim: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true });
  const planet = new Mesh(planetGeo, planetMat);
  planet.renderOrder = 2;
  planet.frustumCulled = false;
  group.add(planet);

  // Graticule every 15°.
  const grat: number[] = [];
  const a = new Vector3();
  const b = new Vector3();
  for (let lat = -75; lat <= 75; lat += 15) {
    for (let lon = -180; lon < 180; lon += 2) {
      unit(lat, lon, a);
      unit(lat, lon + 2, b);
      grat.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  for (let lon = -180; lon < 180; lon += 15) {
    for (let lat = -80; lat < 80; lat += 2) {
      unit(lat, lon, a);
      unit(lat + 2, lon, b);
      grat.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  const lineMats = [
    lineMaterial([0.025, 0.11, 0.06], 3),
    lineMaterial([0.06, 0.3, 0.15], 4),
    lineMaterial([0.13, 0.6, 0.3], 5),
    lineMaterial([0.13, 0.6, 0.3], 5),
  ];
  const lineObjs = [
    segments(new Float32Array(grat), lineMats[0]!, 3),
    segments(lines.borders, lineMats[1]!, 4),
    segments(lines.coast, lineMats[2]!, 5),
    segments(lines.lakes, lineMats[3]!, 5),
  ];
  for (const l of lineObjs) group.add(l);

  // The route: a great circle a little above the surface; flown part bright amber.
  const ROUTE_N = 160;
  const routeMat = lineMaterial([0.28, 0.17, 0.03], 6);
  routeMat.uniforms.uColorDone!.value = new Color(1.0, 0.62, 0.12);
  const routePos = new Float32Array(ROUTE_N * 6);
  const routeT = new Float32Array(ROUTE_N * 2);
  const route = segments(routePos, routeMat, 6, routeT);
  group.add(route);

  // Destination markers.
  const mPos = new Float32Array(markers.length * 3);
  const mSize = new Float32Array(markers.length);
  const mCol = new Float32Array(markers.length * 3);
  markers.forEach((m, i) => {
    unit(m.lat, m.lon, v).multiplyScalar(1.001);
    mPos.set([v.x, v.y, v.z], i * 3);
    mSize[i] = 7;
    mCol.set([0.5, 0.42, 0.12], i * 3);
  });
  const mGeo = new BufferGeometry();
  mGeo.setAttribute('position', new BufferAttribute(mPos, 3));
  mGeo.setAttribute('size', new BufferAttribute(mSize, 1));
  mGeo.setAttribute('color', new BufferAttribute(mCol, 3));
  const mMat = new ShaderMaterial({
    vertexShader: POINT_VERT,
    fragmentShader: POINT_FRAG,
    uniforms: { uCenter: { value: new Vector3() }, uRadius: { value: GLOBE_RADIUS }, uPixelRatio: { value: 1 } },
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: AdditiveBlending,
  });
  const markerPoints = new Points(mGeo, mMat);
  markerPoints.renderOrder = 7;
  markerPoints.frustumCulled = false;
  group.add(markerPoints);

  // Names of the destinations, as HTML (the same styling as the map's labels).
  const labels: Label[] = markers.map((m) => {
    const el = document.createElement('div');
    el.className = 'fix-label airport globe-label';
    const sym = document.createElement('span');
    sym.className = 'fix-sym';
    sym.textContent = '✈';
    const name = document.createElement('span');
    name.className = 'fix-name';
    name.textContent = m.name;
    const sub = document.createElement('span');
    sub.className = 'fix-sub';
    sub.textContent = m.ident;
    el.append(sym, name, sub);
    el.style.opacity = '0';
    labelRoot.append(el);
    return { el, unit: unit(m.lat, m.lon), ident: m.ident };
  });
  let labelsOn = true;
  let destIdent = '';

  const center = new Vector3(0, -(GLOBE_RADIUS + GLOBE_HEIGHT.outside), 0);
  const m4 = new Matrix4();
  const scale = new Matrix4().makeScale(GLOBE_RADIUS, GLOBE_RADIUS, GLOBE_RADIUS);
  const move = new Matrix4();
  const up = new Vector3();
  const east = new Vector3();
  const north = new Vector3();
  const fwd = new Vector3();
  const right = new Vector3();
  const w = new Vector3();
  const camRel = new Vector3();

  for (const mat of [...lineMats, routeMat, mMat]) mat.uniforms.uCenter!.value = center;

  return {
    scene,
    camera: globeCamera,
    setRoute(from, to, toIdent) {
      const p = new Vector3();
      const q = new Vector3();
      for (let i = 0; i < ROUTE_N; i++) {
        const f0 = i / ROUTE_N;
        const f1 = (i + 1) / ROUTE_N;
        const g0 = greatCircle(from, to, f0);
        const g1 = greatCircle(from, to, f1);
        unit(g0.lat, g0.lon, p).multiplyScalar(1.002);
        unit(g1.lat, g1.lon, q).multiplyScalar(1.002);
        routePos.set([p.x, p.y, p.z, q.x, q.y, q.z], i * 6);
        routeT[i * 2] = f0;
        routeT[i * 2 + 1] = f1;
      }
      route.geometry.attributes.position!.needsUpdate = true;
      route.geometry.attributes.t!.needsUpdate = true;
      destIdent = toIdent;
      markers.forEach((m, i) => {
        const dest = m.ident === toIdent;
        mSize[i] = dest ? 11 : 7;
        mCol.set(dest ? [1.0, 0.7, 0.18] : [0.5, 0.42, 0.12], i * 3);
      });
      mGeo.attributes.size!.needsUpdate = true;
      mGeo.attributes.color!.needsUpdate = true;
      for (const l of labels) l.el.classList.toggle('active', l.ident === toIdent);
    },
    update(pos, course, progress, view, width, height, pixelRatio, inside) {
      const k = Math.min(1, Math.max(0, inside));
      const h = GLOBE_HEIGHT.outside * Math.pow(GLOBE_HEIGHT.cockpit / GLOBE_HEIGHT.outside, k * k * (3 - 2 * k));
      center.set(0, -(GLOBE_RADIUS + h), 0);
      move.makeTranslation(center.x, center.y, center.z);
      const rh = 1 + (0.6 * h) / GLOBE_RADIUS;
      halo.scale.setScalar(rh);
      haloMat.uniforms.uFmax!.value = Math.sqrt(1 - 1 / (rh * rh));
      // The frame at the aircraft: up, east, north; forward along the course.
      unit(pos.lat, pos.lon, up);
      east.set(Math.cos(pos.lon * DEG), 0, -Math.sin(pos.lon * DEG));
      north.crossVectors(up, east);
      fwd.copy(north).multiplyScalar(Math.cos(course)).addScaledVector(east, Math.sin(course));
      right.copy(east).multiplyScalar(Math.cos(course)).addScaledVector(north, -Math.sin(course));
      // Rows: right → +x, up → +y, forward → −z.
      m4.set(right.x, right.y, right.z, 0, up.x, up.y, up.z, 0, -fwd.x, -fwd.y, -fwd.z, 0, 0, 0, 0, 1);
      group.matrix.copy(move).multiply(m4).multiply(scale);
      group.matrixWorldNeedsUpdate = true;
      routeMat.uniforms.uProgress!.value = progress;
      starMat.uniforms.uPixelRatio!.value = pixelRatio;
      mMat.uniforms.uPixelRatio!.value = pixelRatio;

      // The globe's own camera: the view's, with a near and far plane for planet scale.
      globeCamera.copy(view);
      globeCamera.near = 500;
      globeCamera.far = 4_000_000;
      globeCamera.updateProjectionMatrix();

      // Labels: projected, hidden past the horizon.
      camRel.copy(view.position).sub(center);
      const dc = camRel.length();
      const cosH = GLOBE_RADIUS / dc;
      for (const l of labels) {
        w.copy(l.unit).applyMatrix4(m4);
        const vis = labelsOn ? Math.min(1, Math.max(0, (w.dot(camRel) / dc - cosH) / (0.12 * (1 - cosH)))) : 0;
        if (vis <= 0) {
          if (l.el.style.opacity !== '0') l.el.style.opacity = '0';
          continue;
        }
        w.multiplyScalar(GLOBE_RADIUS * 1.001).add(center).project(view);
        if (w.z > 1 || Math.abs(w.x) > 1.2 || Math.abs(w.y) > 1.2) {
          l.el.style.opacity = '0';
          continue;
        }
        const x = (w.x * 0.5 + 0.5) * width;
        const y = (-w.y * 0.5 + 0.5) * height;
        l.el.style.opacity = (l.ident === destIdent ? vis : vis * 0.75).toFixed(2);
        l.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    },
    setLabelsVisible(on) {
      labelsOn = on;
      if (!on) for (const l of labels) l.el.style.opacity = '0';
    },
    dispose() {
      for (const l of labels) l.el.remove();
      for (const o of [...lineObjs, route]) o.geometry.dispose();
      for (const mat of [...lineMats, routeMat, mMat, starMat, planetMat, haloMat]) mat.dispose();
      for (const g of [starGeo, planetGeo, haloGeo, mGeo]) g.dispose();
    },
  };
}
