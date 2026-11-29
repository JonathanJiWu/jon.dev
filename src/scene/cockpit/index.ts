import {
  AmbientLight,
  BackSide,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Quaternion,
  Raycaster,
  RepeatWrapping,
  Scene,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  type WebGLRenderer,
  AdditiveBlending,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { FlightData } from '../../sim/flightData';
import type { FlightSimulation } from '../../sim/simulation';
import { fuselageGeometry } from '../aircraftModel';
import { WINDOWS, Z0, Z1 } from '../airframe';
import type { FocusTarget } from '../cameraRig';
import { type Display, FONT } from './displays';
import {
  breakerPanelTexture,
  chartTexture,
  consoleAftTexture,
  consoleForwardTexture,
  FlapTrimIndicator,
  GearPanel,
  hydraulicTexture,
  ModeAnnunciator,
  overheadTexture,
  placardTexture,
  RefSetPanel,
  sideConsoleTexture,
  StandbyAltAsi,
  StandbyAttitude,
  type Toggles,
} from './panels';
import { C130Pfd } from './pfd';
import {
  AboutDisplay,
  ContactDisplay,
  type DestinationLine,
  DestinationsDisplay,
  EducationDisplay,
  ExperienceDisplay,
  HudDisplay,
  InterestsDisplay,
  PageDisplay,
  type PortfolioProject,
  ProjectsDisplay,
  SkillsDisplay,
  StrengthsDisplay,
} from './portfolio';

export type ClickResult =
  | { action: 'focus'; id: string; target: FocusTarget }
  | { action: 'press'; id: string }
  | { action: 'page' }
  | { action: 'unfocus' };

/** What each display is, for the hover tag, the keyboard hotspots and screen readers. */
export const DISPLAY_LABELS: Record<string, string> = {
  about: 'Navigation display · About',
  experience: 'Log · Experience',
  projects: 'Tactical radar · Projects',
  pfd: 'Primary flight display · Live flight',
  contact: 'AMU 1 · Contact',
  skills: 'AMU 2 · Skills',
  strengths: 'AMU 3 · Strengths',
  interests: 'AMU 4 · Interests',
  destinations: 'CNI-MU · Destinations',
  education: 'CNI-MU · Education',
  intro: 'Head-up display · Who I am',
  'refset-pilot': 'Ref Set panel · Site settings',
  'refset-copilot': 'Ref Set panel · Flight',
};

/**
 * Surfaces that open (lean in) when clicked. The Ref Set panels too: a click on one of
 * their switches flips it straight away, but from the keyboard the panel opens first, so
 * its switches are big enough to see and to aim at.
 */
export const FOCUSABLE = ['about', 'experience', 'projects', 'pfd', 'contact', 'skills', 'strengths', 'interests', 'destinations', 'education', 'intro', 'refset-pilot', 'refset-copilot'];

const DEG = Math.PI / 180;

/** The window openings: an alpha mask in the fuselage's texture space (see airframe.ts). */
function windowMask(): CanvasTexture {
  const W = 2048;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, H);
  const X = (z: number) => ((z - Z0) / (Z1 - Z0)) * W;
  const Y = (t: number) => (1 - t / 2) * H;
  g.fillStyle = '#000';
  for (const w of WINDOWS) {
    g.beginPath();
    g.roundRect(X(w.z0), Y(w.t1), X(w.z1) - X(w.z0), Y(w.t0) - Y(w.t1), w.radius);
    g.fill();
  }
  return new CanvasTexture(c);
}

/** Fine grain for matte, worn paint: a faint bump, so black still reads as a surface. */
function grainTexture(): CanvasTexture {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = n;
  c.height = n;
  const g = c.getContext('2d')!;
  const img = g.createImageData(n, n);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n * n; i++) {
    const v = 150 + rnd() * 70 + (rnd() < 0.004 ? 60 : 0);
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(5, 5);
  return t;
}

interface Surface {
  display: Display;
  mesh: Mesh;
  material: MeshBasicMaterial;
  /** Where it is and which way it faces, in the aircraft frame, for leaning in to it. */
  target: FocusTarget;
  width: number;
  height: number;
}

export interface CockpitOptions {
  projects: PortfolioProject[];
  toggles: Toggles;
}

/** A spot on the page over something clickable, for keyboard focus (CSS pixels). */
export interface Hotspot {
  id: string;
  label: string;
  kind: 'display' | 'key' | 'link';
  href?: string;
  /** For an on/off switch: whether it is on. */
  pressed?: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The flight deck, rendered in the aircraft's own frame in a second pass (so the
 * millimetre-scale interior and the 100 km world each get the depth precision they need).
 *
 * The layout is the C-130J's, after the flight manual (Figure 1-2, main instrument panel,
 * drawn to scale from its four 6 × 8 in head-down displays; 1-3, center console; 1-4,
 * overhead; 2-40, control wheels), here with the portfolio on the displays. Matte black
 * everywhere; no flood lights. The only light comes from the screens, the lit legends and
 * the switch markings, plus a little spill from the screens onto what is near them.
 */
export function createCockpit(renderer: WebGLRenderer, options: CockpitOptions) {
  const scene = new Scene();
  const camera = new PerspectiveCamera(64, 1, 0.02, 40);
  const root = new Group();
  scene.add(root);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);

  // ---- Light: a trace of night from the windows, and the screens' spill.
  scene.add(new AmbientLight(0x1c2a22, 0.55));
  for (const [x, y, z] of [
    [-0.3, 0.46, -12.25],
    [0.3, 0.46, -12.25],
    [0, 0.02, -12.0],
  ] as const) {
    const spill = new PointLight(0x2bd968, 0.09, 0.9, 2);
    spill.position.set(x, y, z);
    scene.add(spill);
  }

  // ---- Materials: matte black with grain. Nothing here is glossy.
  const grain = track(grainTexture());
  const matte = (hex: string) => track(new MeshStandardMaterial({ color: new Color(hex), roughness: 1, metalness: 0, bumpMap: grain, bumpScale: 0.35 }));
  const interior = matte('#141715');
  const panelMat = matte('#0c0e0d');
  const consoleMat = matte('#0a0c0b');
  const seatMat = matte('#111412');
  const fabric = matte('#0e100f');
  const darkMetal = matte('#1a1e1c');
  const knobMat = matte('#090a0a');
  const mask = track(windowMask());
  const shellMat = track(new MeshStandardMaterial({ color: new Color('#151916'), roughness: 1, metalness: 0, side: BackSide, alphaMap: mask, alphaTest: 0.5 }));

  // ---- Shell: the inside of the nose, with the windows cut out of the same layout the
  // livery paints on the outside.
  root.add(new Mesh(track(fuselageGeometry(-14.6, -10.2, 44, 64, 0.05)), shellMat));

  const rbox = (w: number, h: number, d: number, r: number, mat: MeshStandardMaterial, parent: Object3D, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const m = new Mesh(track(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2))), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };
  /** A flat face showing a texture: unlit, so only its lit legends show. */
  const face = (w: number, h: number, map: CanvasTexture, parent: Object3D, x: number, y: number, z: number, rx = 0, ry = 0) => {
    const mat = track(new MeshBasicMaterial({ map: track(map), toneMapped: false }));
    const m = new Mesh(track(new PlaneGeometry(w, h)), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    parent.add(m);
    return m;
  };

  // Floor, the bulkhead behind the seats
  rbox(3.4, 0.06, 3.9, 0.02, interior, root, 0, -0.64, -11.9);
  rbox(3.8, 2.6, 0.06, 0.02, interior, root, 0, 0.5, -10.25);

  // ---- Main instrument panel (Fig. 1-2). Local frame: u right, v up from the HDD row's
  // centre, w toward the crew. 1 px of the figure = 1.786 mm.
  const PANEL = { y: 0.46, z: -12.42, tilt: -12 * DEG };
  const panel = new Group();
  panel.position.set(0, PANEL.y, PANEL.z);
  panel.rotation.x = PANEL.tilt;
  root.add(panel);

  // The panel's outline: the wide upper part, the raised AMU housing in the middle, and
  // the lower centre section with its rounded outboard corners.
  const outline = new Shape();
  outline.moveTo(-0.707, 0.2125);
  outline.lineTo(-0.418, 0.2125);
  outline.quadraticCurveTo(-0.41, 0.278, -0.385, 0.282);
  outline.lineTo(0.385, 0.282);
  outline.quadraticCurveTo(0.41, 0.278, 0.418, 0.2125);
  outline.lineTo(0.707, 0.2125);
  outline.lineTo(0.707, -0.13);
  outline.quadraticCurveTo(0.707, -0.145, 0.69, -0.145);
  outline.quadraticCurveTo(0.625, -0.15, 0.616, -0.22);
  outline.lineTo(0.614, -0.29);
  outline.quadraticCurveTo(0.612, -0.305, 0.597, -0.305);
  outline.lineTo(-0.597, -0.305);
  outline.quadraticCurveTo(-0.612, -0.305, -0.614, -0.29);
  outline.lineTo(-0.616, -0.22);
  outline.quadraticCurveTo(-0.625, -0.15, -0.69, -0.145);
  outline.quadraticCurveTo(-0.707, -0.145, -0.707, -0.13);
  outline.closePath();
  const body = new Mesh(track(new ExtrudeGeometry(outline, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 10 })), panelMat);
  body.position.z = -0.056;
  panel.add(body);

  // Glareshield: a deep matte shelf over the outboard panels, a raised hood over the AMUs.
  rbox(0.32, 0.034, 0.15, 0.012, consoleMat, panel, -0.565, 0.232, 0.06);
  rbox(0.32, 0.034, 0.15, 0.012, consoleMat, panel, 0.565, 0.232, 0.06);
  rbox(0.86, 0.036, 0.1, 0.014, consoleMat, panel, 0, 0.3, 0.035);

  // ---- Displays
  const toggles = options.toggles;
  /** An on/off switch's state (undefined for a push button). */
  const switchState = (key: string): boolean | undefined => {
    const on: Record<string, boolean> = { clicks: toggles.clicks, engines: toggles.engines, music: toggles.music, pause: toggles.paused, engineering: toggles.engineering, hold: toggles.hold };
    return on[key];
  };
  const about = new AboutDisplay();
  const experience = new ExperienceDisplay();
  const projects = new ProjectsDisplay(options.projects);
  const pfd = new C130Pfd();
  const contact = new ContactDisplay();
  const skills = new SkillsDisplay();
  const strengths = new StrengthsDisplay();
  const interests = new InterestsDisplay();
  const destinations = new DestinationsDisplay();
  const education = new EducationDisplay();
  const hud = new HudDisplay();
  const refPilot = new RefSetPanel('pilot', toggles);
  const refCopilot = new RefSetPanel('copilot', toggles);
  const annPilot = new ModeAnnunciator('pilot', toggles);
  const annCopilot = new ModeAnnunciator('copilot', toggles);
  const stbyAtt = new StandbyAttitude();
  const stbyAlt = new StandbyAltAsi();
  const flapTrim = new FlapTrimIndicator();
  const gearPanel = new GearPanel();
  const displays: Display[] = [about, experience, projects, pfd, contact, skills, strengths, interests, destinations, education, hud, refPilot, refCopilot, annPilot, annCopilot, stbyAtt, stbyAlt, flapTrim, gearPanel];
  const surfaces: Surface[] = [];

  const addSurface = (display: Display, w: number, h: number, parent: Object3D, x: number, y: number, z: number, opt: { rx?: number; ry?: number; id?: string; glass?: boolean; round?: boolean; pick?: boolean } = {}) => {
    const id = opt.id ?? display.id;
    const material = track(
      opt.glass
        ? new MeshBasicMaterial({ map: display.texture, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false })
        : new MeshBasicMaterial({ map: display.texture, toneMapped: false }),
    );
    const geo = opt.round ? new CircleGeometry(w / 2, 48) : new PlaneGeometry(w, h);
    const mesh = new Mesh(track(geo), material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(opt.rx ?? 0, opt.ry ?? 0, 0);
    mesh.name = id;
    parent.add(mesh);
    if (opt.pick === false) return mesh;
    root.updateMatrixWorld(true);
    const center = new Vector3();
    mesh.getWorldPosition(center);
    const normal = new Vector3(0, 0, 1).transformDirection(mesh.matrixWorld);
    const up = new Vector3(0, 1, 0).transformDirection(mesh.matrixWorld);
    surfaces.push({ display, mesh, material, target: { center, normal, up, width: w, height: h }, width: w, height: h });
    return mesh;
  };

  /** A display unit: a rounded bezel, the screen, and line keys down each side. */
  const unit = (display: Display, sw: number, sh: number, bw: number, bh: number, parent: Object3D, x: number, y: number, keys = 5, screenDy = 0) => {
    rbox(bw, bh, 0.028, 0.007, darkMetal, parent, x, y, 0.014);
    for (let i = 0; i < keys; i++) {
      for (const sx of [-1, 1]) {
        rbox(0.012, 0.016, 0.006, 0.002, knobMat, parent, x + sx * (sw / 2 + (bw - sw) / 4), y + screenDy + sh * 0.38 - (i * sh * 0.76) / Math.max(keys - 1, 1), 0.03);
      }
    }
    return addSurface(display, sw, sh, parent, x, y + screenDy, 0.0285);
  };

  // Four head-down displays (6 × 8 in, portrait): about me in front of the captain, then
  // experience and projects in the middle, the live flight on the first officer's.
  const HDD = { sw: 0.155, sh: 0.207, bw: 0.2, bh: 0.282 };
  unit(about, HDD.sw, HDD.sh, HDD.bw, HDD.bh, panel, -0.511, 0, 5, 0.012);
  unit(experience, HDD.sw, HDD.sh, HDD.bw, HDD.bh, panel, -0.1, 0, 5, 0.012);
  unit(projects, HDD.sw, HDD.sh, HDD.bw, HDD.bh, panel, 0.111, 0, 5, 0.012);
  unit(pfd, HDD.sw, HDD.sh, HDD.bw, HDD.bh, panel, 0.511, 0, 5, 0.012);
  // Inclinometers on top of the outboard bezels
  for (const x of [-0.511, 0.511]) {
    rbox(0.034, 0.012, 0.01, 0.003, knobMat, panel, x, 0.136, 0.032);
    const bubble = new Mesh(track(new SphereGeometry(0.0035, 10, 8)), track(new MeshBasicMaterial({ color: new Color('#2bd968'), toneMapped: false })));
    bubble.position.set(x, 0.136, 0.038);
    panel.add(bubble);
  }

  // Avionics management units across the raised housing, the breaker panel between them.
  const AMU = { sw: 0.112, sh: 0.0885, bw: 0.13, bh: 0.104 };
  unit(contact, AMU.sw, AMU.sh, AMU.bw, AMU.bh, panel, -0.32, 0.209, 0);
  unit(skills, AMU.sw, AMU.sh, AMU.bw, AMU.bh, panel, -0.18, 0.209, 0);
  unit(strengths, AMU.sw, AMU.sh, AMU.bw, AMU.bh, panel, 0.18, 0.209, 0);
  unit(interests, AMU.sw, AMU.sh, AMU.bw, AMU.bh, panel, 0.316, 0.209, 0);
  face(0.204, 0.093, breakerPanelTexture(), panel, 0.002, 0.209, 0.004);

  // Reference set / mode select panels: the site's switches (captain), the flight's (first officer)
  addSurface(refPilot, 0.296, 0.057, panel, -0.559, 0.18, 0.004);
  addSurface(refCopilot, 0.296, 0.057, panel, 0.559, 0.18, 0.004);
  // Mode annunciator panels down the outboard edges
  addSurface(annPilot, 0.078, 0.286, panel, -0.668, -0.002, 0.004, { pick: false });
  addSurface(annCopilot, 0.078, 0.286, panel, 0.668, -0.002, 0.004, { pick: false });

  // Standby instruments between the captain's displays, and the chart holders
  rbox(0.193, 0.104, 0.02, 0.006, darkMetal, panel, -0.3035, 0.086, 0.008);
  for (const [d, x] of [
    [stbyAtt, -0.346],
    [stbyAlt, -0.259],
  ] as const) {
    const ring = new Mesh(track(new TorusGeometry(0.041, 0.005, 8, 40)), knobMat);
    ring.position.set(x, 0.0875, 0.02);
    panel.add(ring);
    addSurface(d, 0.082, 0.082, panel, x, 0.0875, 0.0185, { round: true, pick: false });
  }
  rbox(0.165, 0.215, 0.012, 0.005, darkMetal, panel, -0.31, -0.07, 0.006);
  face(0.155, 0.205, chartTexture(['FLAPS · 50%', 'TRIM · SET', 'LDG LTS · ON', 'XPDR · ALT', 'TCAS · TA/RA', 'HUD · STOWED'], 'BEFORE TAKEOFF'), panel, -0.31, -0.07, 0.0125);
  rbox(0.165, 0.215, 0.012, 0.005, darkMetal, panel, 0.3015, 0.024, 0.006);
  face(0.155, 0.205, chartTexture(['CLICK A DISPLAY', '  TO OPEN IT', 'ESC · BACK OUT', 'C · CHANGE VIEW', 'REF SET PANEL', '  · SETTINGS', 'FLY | READ ·', '  TOP RIGHT'], 'JON.DEV'), panel, 0.3015, 0.024, 0.0125);

  // Lower centre: flap and trim indicators, the gear panel with its handle, hydraulics
  addSurface(flapTrim, 0.196, 0.154, panel, -0.098, -0.225, 0.004, { pick: false });
  addSurface(gearPanel, 0.2, 0.154, panel, 0.111, -0.225, 0.004, { pick: false });
  face(0.207, 0.154, hydraulicTexture(), panel, 0.3215, -0.225, 0.004);
  const gearHandle = new Group();
  gearHandle.position.set(0.049, -0.18, 0.004);
  panel.add(gearHandle);
  const stem = new Mesh(track(new CylinderGeometry(0.004, 0.004, 0.05, 10)), darkMetal);
  stem.rotation.x = Math.PI / 2;
  stem.position.z = 0.025;
  gearHandle.add(stem);
  const wheel = new Mesh(track(new CylinderGeometry(0.015, 0.015, 0.011, 20)), track(new MeshStandardMaterial({ color: new Color('#262b28'), roughness: 1, metalness: 0, emissive: new Color('#103a20'), emissiveIntensity: 0.6 })));
  wheel.rotation.x = Math.PI / 2;
  wheel.position.z = 0.05;
  gearHandle.add(wheel);
  // Air diverter handles and their placards at the lower corners
  for (const s of [-1, 1]) {
    face(0.07, 0.018, placardTexture(['AIR', 'DIVERTER'], 256, 66, 20), panel, s * 0.49, -0.235, 0.004);
    const handle = rbox(0.085, 0.014, 0.016, 0.006, darkMetal, panel, s * 0.56, -0.28, 0.02, 0, 0, s * -0.55);
    void handle;
  }
  face(0.42, 0.016, placardTexture(['SIMULATED · NOT FOR NAVIGATION'], 840, 32, 18), panel, -0.3, -0.29, 0.004);

  // Head-up display combiners above the glareshield
  for (const x of [-0.55, 0.55]) {
    const frame = new Group();
    frame.position.set(x, 0.85, -12.24);
    frame.rotation.x = -8 * DEG;
    root.add(frame);
    rbox(0.21, 0.01, 0.012, 0.004, knobMat, frame, 0, 0.078, 0);
    rbox(0.01, 0.16, 0.012, 0.004, knobMat, frame, -0.1, 0, 0);
    rbox(0.01, 0.16, 0.012, 0.004, knobMat, frame, 0.1, 0, 0);
    rbox(0.045, 0.16, 0.045, 0.012, consoleMat, frame, 0, 0.16, -0.02);
    addSurface(hud, 0.19, 0.1425, frame, 0, 0, 0, { glass: true, id: x < 0 ? 'intro' : 'intro-fo' });
  }

  // ---- Center console (Fig. 1-3): a sloped forward section with the keypad units and the
  // power levers, then the flat aft section with the flap lever, between the seats.
  const profile = new Shape();
  profile.moveTo(-12.36, 0.15);
  profile.lineTo(-11.98, -0.1);
  profile.lineTo(-11.32, -0.1);
  profile.lineTo(-11.32, -0.64);
  profile.lineTo(-12.38, -0.64);
  profile.closePath();
  const consoleGeo = track(new ExtrudeGeometry(profile, { depth: 0.46, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }));
  const pedestal = new Mesh(consoleGeo, consoleMat);
  // The profile is drawn in (z, y); extrude along x, centred.
  pedestal.rotation.y = -Math.PI / 2;
  pedestal.position.x = 0.23;
  root.add(pedestal);
  const SLOPE = Math.atan2(0.25, 0.38);
  const fwd = new Group();
  fwd.position.set(0, 0.025 + 0.011, -12.17 + 0.006);
  fwd.rotation.x = -(Math.PI / 2 - SLOPE);
  root.add(fwd);
  face(0.48, 0.455, consoleForwardTexture(), fwd, 0, 0, 0.002);
  const aft = new Group();
  aft.position.set(0, -0.089, -11.65);
  aft.rotation.x = -Math.PI / 2;
  root.add(aft);
  face(0.48, 0.64, consoleAftTexture(), aft, 0, 0, 0.002);
  // CNI-MUs: destinations on the captain's, education on the first officer's
  const CNI = { sw: 0.11, sh: 0.075, bw: 0.132, bh: 0.19 };
  for (const [d, x] of [
    [destinations, -0.17],
    [education, 0.17],
  ] as const) {
    rbox(CNI.bw, CNI.bh, 0.02, 0.006, darkMetal, fwd, x, -0.075, 0.01);
    face(CNI.bw - 0.01, 0.085, cniKeypad(), fwd, x, -0.12, 0.0205);
    addSurface(d, CNI.sw, CNI.sh, fwd, x, -0.02, 0.0205);
  }
  // Power levers: four, with rounded knobs, standing out of the throttle quadrant (each
  // group's +y is the console's normal; they swing fore and aft about their pivots).
  const levers: Group[] = [];
  const leverGeo = track(new RoundedBoxGeometry(0.012, 0.17, 0.012, 2, 0.004));
  const leverKnob = track(new SphereGeometry(0.018, 14, 10));
  for (let i = 0; i < 4; i++) {
    const lg = new Group();
    lg.position.set(-0.066 + i * 0.044, -0.13, 0.01);
    lg.rotation.x = Math.PI / 2;
    const lever = new Mesh(leverGeo, darkMetal);
    lever.position.y = 0.085;
    lg.add(lever);
    const k = new Mesh(leverKnob, knobMat);
    k.scale.set(1.4, 0.8, 1);
    k.position.y = 0.17;
    lg.add(k);
    fwd.add(lg);
    levers.push(lg);
  }
  // Flap lever (Fig. 2-40 G)
  const flapLever = new Group();
  flapLever.position.set(0, 0.0, 0.1);
  const fl = new Mesh(track(new RoundedBoxGeometry(0.012, 0.11, 0.012, 2, 0.004)), darkMetal);
  fl.position.y = 0.055;
  flapLever.add(fl);
  const flk = rbox(0.05, 0.03, 0.036, 0.01, knobMat, flapLever, 0, 0.11, 0);
  void flk;
  aft.add(flapLever);
  flapLever.rotation.x = Math.PI / 2;

  // ---- Overhead (Fig. 1-4)
  const overhead = new Group();
  overhead.position.set(0, 1.6, -11.6);
  overhead.rotation.x = Math.PI / 2 - 25 * DEG;
  root.add(overhead);
  rbox(0.9, 0.8, 0.04, 0.012, consoleMat, overhead, 0, 0, -0.022);
  face(0.86, 0.76, overheadTexture(), overhead, 0, 0, 0.001);

  // ---- Side consoles, with their circuit-breaker panels
  for (const s of [-1, 1]) {
    rbox(0.32, 0.5, 1.4, 0.03, consoleMat, root, s * 1.16, -0.38, -11.55);
    const top = new Group();
    top.position.set(s * 1.16, -0.128, -11.55);
    top.rotation.x = -Math.PI / 2;
    root.add(top);
    face(0.3, 0.66, sideConsoleTexture(s < 0 ? 'pilot' : 'copilot'), top, 0, 0, 0.002, 0, 0);
  }

  // ---- Seats: rounded cushions, backs, headrests and armrests on a pedestal
  for (const x of [-0.55, 0.55]) {
    rbox(0.5, 0.1, 0.5, 0.04, seatMat, root, x, -0.17, -11.42);
    rbox(0.48, 0.74, 0.11, 0.045, seatMat, root, x, 0.27, -11.14, -10 * DEG);
    rbox(0.28, 0.17, 0.1, 0.04, fabric, root, x, 0.72, -11.06, -10 * DEG);
    for (const s of [-1, 1]) rbox(0.06, 0.05, 0.36, 0.022, fabric, root, x + s * 0.27, 0.02, -11.38);
    const post = new Mesh(track(new CylinderGeometry(0.06, 0.09, 0.42, 16)), darkMetal);
    post.position.set(x, -0.43, -11.42);
    root.add(post);
  }

  // ---- Control columns with accordion boots, and the C-130J's ram's-horn wheels (Fig. 2-40 C, D)
  const yokes: Group[] = [];
  const horn = new Shape();
  horn.moveTo(-0.165, 0.075);
  horn.quadraticCurveTo(-0.19, 0.0, -0.15, -0.045);
  horn.quadraticCurveTo(-0.08, -0.095, 0, -0.095);
  horn.quadraticCurveTo(0.08, -0.095, 0.15, -0.045);
  horn.quadraticCurveTo(0.19, 0.0, 0.165, 0.075);
  horn.quadraticCurveTo(0.15, 0.09, 0.133, 0.07);
  horn.quadraticCurveTo(0.14, 0.0, 0.1, -0.035);
  horn.quadraticCurveTo(0.05, -0.06, 0, -0.06);
  horn.quadraticCurveTo(-0.05, -0.06, -0.1, -0.035);
  horn.quadraticCurveTo(-0.14, 0.0, -0.133, 0.07);
  horn.quadraticCurveTo(-0.15, 0.09, -0.165, 0.075);
  const hornGeo = track(new ExtrudeGeometry(horn, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 12 }));
  const columnGeo = track(new CylinderGeometry(0.024, 0.03, 0.72, 14));
  const bootGeo = track(new TorusGeometry(0.045, 0.012, 8, 20));
  const YOKE_Z = -12.16;
  for (const x of [-0.55, 0.55]) {
    const column = new Group();
    column.position.set(x, -0.64, YOKE_Z);
    const shaft = new Mesh(columnGeo, darkMetal);
    shaft.position.y = 0.36;
    column.add(shaft);
    for (let i = 0; i < 6; i++) {
      const ring = new Mesh(bootGeo, fabric);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.03 + i * 0.022;
      ring.scale.setScalar(1 - i * 0.07);
      column.add(ring);
    }
    const yoke = new Group();
    yoke.position.y = 0.78;
    yoke.rotation.x = -12 * DEG;
    const wheelMesh = new Mesh(hornGeo, knobMat);
    wheelMesh.position.z = -0.013;
    yoke.add(wheelMesh);
    const hub = new Mesh(track(new CylinderGeometry(0.032, 0.032, 0.05, 16)), darkMetal);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, -0.07, -0.01);
    yoke.add(hub);
    // Trim switch and buttons on the left horn, lit faintly
    const trim = new Mesh(track(new CylinderGeometry(0.009, 0.009, 0.006, 12)), track(new MeshStandardMaterial({ color: new Color('#1b211d'), roughness: 1, emissive: new Color('#1d5a33'), emissiveIntensity: 0.7 })));
    trim.rotation.x = Math.PI / 2;
    trim.position.set(-0.14, 0.04, 0.022);
    yoke.add(trim);
    column.add(yoke);
    root.add(column);
    yokes.push(column);
    // Rudder pedals
    for (const s of [-1, 1]) rbox(0.09, 0.16, 0.025, 0.01, darkMetal, root, x + s * 0.12, -0.52, -12.5, -0.5);
  }

  // Fonts: the displays draw in B612 and B612 Mono. Redraw once they have loaded.
  void Promise.all([document.fonts?.load(`20px ${FONT}`), document.fonts?.load('700 20px "B612"')]).then(() => displays.forEach((d) => d.invalidate()));

  const ray = new Raycaster();
  const ndc = new Vector2();
  const inv = new Quaternion();
  const pickable = surfaces.map((s) => s.mesh);
  let hovered: Surface | null = null;
  let focusedId: string | null = null;
  const v = new Vector3();

  const pick = (x: number, y: number) => {
    ndc.set(x, y);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickable, false)[0];
    if (!hit || !hit.uv) return null;
    return { s: surfaces.find((q) => q.mesh === hit.object)!, uv: hit.uv };
  };
  const canonical = (id: string) => (id === 'intro-fo' ? 'intro' : id);
  const byId = (id: string) => surfaces.find((q) => q.mesh.name === id) ?? null;

  /** A rectangle in a display's drawing units, in CSS pixels on the page (or null if behind). */
  const screenRect = (s: Surface, x: number, y: number, w: number, h: number, cw: number, ch: number) => {
    const d = s.display;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [px, py] of [
      [x, y],
      [x + w, y],
      [x, y + h],
      [x + w, y + h],
    ] as const) {
      v.set((px / d.width - 0.5) * s.width, (0.5 - py / d.height) * s.height, 0).applyMatrix4(s.mesh.matrixWorld).project(camera);
      if (v.z > 1) return null;
      const sx = (v.x * 0.5 + 0.5) * cw;
      const sy = (-v.y * 0.5 + 0.5) * ch;
      minX = Math.min(minX, sx);
      minY = Math.min(minY, sy);
      maxX = Math.max(maxX, sx);
      maxY = Math.max(maxY, sy);
    }
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  };

  return {
    scene,
    camera,
    resize(w: number, h: number) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    /** Pose the cockpit camera like the world camera, in the aircraft's frame; animate; redraw. */
    update(d: FlightData, sim: FlightSimulation, worldCamera: PerspectiveCamera, aircraftPos: Vector3, body: Quaternion, dt: number, now: number) {
      inv.copy(body).invert();
      camera.position.copy(worldCamera.position).sub(aircraftPos).applyQuaternion(inv);
      camera.quaternion.copy(inv).multiply(worldCamera.quaternion);
      if (camera.fov !== worldCamera.fov) {
        camera.fov = worldCamera.fov;
        camera.updateProjectionMatrix();
      }
      // Levers follow the engines' power, the flap lever the flap command, the gear handle
      // the gear command, the wheels the autopilot's roll and pitch activity.
      const lever = d.powerSetting >= 0 ? -30 + 60 * d.powerSetting : -30 + 30 * d.powerSetting;
      for (const l of levers) l.rotation.x = Math.PI / 2 - lever * DEG;
      flapLever.rotation.x = Math.PI / 2 - (10 + 50 * d.flapsCmd) * DEG;
      gearHandle.position.y += ((d.gearCmd > 0.5 ? -0.27 : -0.18) - gearHandle.position.y) * Math.min(1, dt * 4);
      const roll = Math.max(-1, Math.min(1, (d.fdBank - d.bank) / 15));
      for (const y of yokes) {
        y.rotation.z = -roll * 0.35;
        y.position.z = YOKE_Z - Math.max(-0.05, Math.min(0.05, (d.fdPitch - d.pitch) * 0.01));
      }
      // Hover: the content brightens a quarter; nothing else changes.
      for (const s of surfaces) {
        const target = s === hovered && canonical(s.mesh.name) !== focusedId ? 1.25 : 1;
        s.material.color.setScalar(s.material.color.r + (target - s.material.color.r) * Math.min(1, dt * 12));
      }
      for (const disp of displays) disp.update(d, sim, now);
    },
    /** What's under the pointer (normalized device coordinates), for the hover tag. */
    hover(x: number, y: number): { id: string; label: string } | null {
      const hit = pick(x, y);
      hovered = hit ? hit.s : null;
      if (!hit) return null;
      const id = canonical(hit.s.mesh.name);
      return { id, label: DISPLAY_LABELS[id] ?? id };
    },
    clearHover() {
      hovered = null;
    },
    /** A click at normalized device coordinates: press a key, turn a page, open a display, or back out. */
    click(x: number, y: number, focused: string | null): ClickResult | null {
      const hit = pick(x, y);
      if (!hit) return focused ? { action: 'unfocus' } : null;
      const s = hit.s;
      const disp = s.display;
      const id = canonical(s.mesh.name);
      const key = disp.press(hit.uv.x * disp.width, (1 - hit.uv.y) * disp.height);
      if (key) return this.key(id, key);
      if (!FOCUSABLE.includes(id)) return null;
      if (focused === id) return null;
      return { action: 'focus', id, target: s.target };
    },
    /** Press a key on a display by id (from a click, or a keyboard hotspot). */
    key(id: string, key: string): ClickResult | null {
      const disp = byId(id)?.display;
      if (key === 'prev' || key === 'next') {
        if (disp instanceof PageDisplay) disp.turn(key === 'next' ? 1 : -1);
        return { action: 'page' };
      }
      if (key === 'back') return { action: 'unfocus' };
      return { action: 'press', id: key };
    },
    /** Turn the focused display's page (mouse wheel). */
    turnPage(by: number): boolean {
      const d = focusedId ? byId(focusedId)?.display : null;
      return d instanceof PageDisplay ? d.turn(by) : false;
    },
    /** Where a display is, for leaning in to it from the keyboard. */
    surface(id: string): FocusTarget | null {
      return byId(id)?.target ?? null;
    },
    /** The display the camera leans in to switches to its detail pages (or back). */
    setFocused(id: string | null) {
      focusedId = id;
      for (const s of surfaces) if (s.display instanceof PageDisplay) s.display.setDetail(canonical(s.mesh.name) === id);
    },
    /** The CNI-MU's destination list. */
    setDestinations(list: DestinationLine[], here: string) {
      destinations.set(list, here);
    },
    /** The switches changed: redraw the panels that show them. */
    refreshToggles() {
      for (const dsp of [refPilot, refCopilot, annPilot, annCopilot]) dsp.invalidate();
    },
    /**
     * Keyboard targets in CSS pixels: every display that opens, the switches, and, on the
     * open display, its softkeys and links. The page puts focusable elements over them.
     */
    hotspots(cw: number, ch: number): Hotspot[] {
      const out: Hotspot[] = [];
      for (const s of surfaces) {
        const id = canonical(s.mesh.name);
        if (s.mesh.name === 'intro-fo') continue;
        const d = s.display;
        const open = id === focusedId;
        if (FOCUSABLE.includes(id) && !open) {
          const r = screenRect(s, 0, 0, d.width, d.height, cw, ch);
          // One out of view (the console's, below the seated view) still gets a keyboard
          // target, along the nearest edge; opening it brings the camera round to it.
          if (r) out.push({ id, label: DISPLAY_LABELS[id] ?? id, kind: 'display', ...intoView(r, cw, ch) });
        }
        if (open) {
          for (const k of d.keys) {
            const r = screenRect(s, k.x, k.y, k.w, k.h, cw, ch);
            if (!r) continue;
            const href = k.id.startsWith('link:') ? k.id.slice(5) : undefined;
            const pressed = id.startsWith('refset') ? switchState(k.id) : undefined;
            out.push({ id: `${id}|${k.id}`, label: keyLabel(k.id), kind: href ? 'link' : 'key', href, pressed, ...r });
          }
        }
      }
      return out;
    },
    dispose() {
      for (const d of displays) d.dispose();
      for (const d of disposables) d.dispose();
      void renderer;
    },
  };
}

/** A screen rectangle moved and trimmed to lie inside the view (at least 64 × 28 px). */
function intoView(r: { x: number; y: number; w: number; h: number }, cw: number, ch: number) {
  const w = Math.max(64, Math.min(r.w, cw));
  const h = Math.max(28, Math.min(r.h, ch));
  const x = Math.min(Math.max(r.x, 0), cw - w);
  const y = Math.min(Math.max(r.y, 0), ch - h);
  // Trim what still hangs off an edge after the move (only a rect bigger than the view).
  return { x, y, w: Math.min(w, cw - x), h: Math.min(h, ch - y) };
}

/** A readable name for a key, for screen readers. */
function keyLabel(id: string): string {
  if (id.startsWith('link:')) {
    const href = id.slice(5);
    return href.startsWith('mailto:') ? `Email ${href.slice(7)}` : href.replace(/^https?:\/\//, '');
  }
  if (id.startsWith('dest:')) return `Fly to ${id.slice(5)}`;
  const names: Record<string, string> = {
    prev: 'Previous page',
    next: 'Next page',
    back: 'Back out of the display',
    clicks: 'Switch clicks on or off',
    engines: 'Engine sound on or off',
    music: 'Music on or off',
    view: 'Change the view',
    pause: 'Pause or resume the flight',
    engineering: 'Engineering view on or off',
    dest: 'Destinations',
    text: 'Text version',
    help: 'How to use the cockpit',
    hold: 'Hold or resume',
    rate: 'Simulation rate',
    skip: 'Skip ahead',
    home: 'Resume the flight plan',
    reset: 'Reset the view',
  };
  return names[id] ?? id;
}

/** The keypad under a CNI-MU's screen: function keys, then letters and numbers, lit green. */
function cniKeypad(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 244;
  c.height = 170;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0d100e';
  g.fillRect(0, 0, 244, 170);
  const key = (x: number, y: number, w: number, h: number, l: string) => {
    g.fillStyle = '#060707';
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#26302a';
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    g.fillStyle = '#3dff73';
    g.font = `700 ${Math.min(10, h * 0.55)}px "B612", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(l, x + w / 2, y + h / 2 + 0.5);
  };
  ['COMM', 'NAV', 'IFF', 'DATA', 'FPLN', 'PROG', 'DIR', 'INDX'].forEach((l, i) => key(6 + (i % 4) * 58, 6 + Math.floor(i / 4) * 24, 54, 20, l));
  'ABCDEFGHIJKLMNOPQRSTUVWX'.split('').forEach((l, i) => key(6 + (i % 6) * 26, 60 + Math.floor(i / 6) * 26, 22, 22, l));
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].forEach((l, i) => key(166 + (i % 3) * 25, 60 + Math.floor(i / 3) * 26, 22, 22, l));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
